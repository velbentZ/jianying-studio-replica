import { ChangeEvent, DragEvent, useCallback, useEffect, useRef, useState } from 'react';
import type { MediaItem, MediaKind, MediaLibraryProps } from './media.types';
import './media.css';

const ACCEPT = 'video/*,audio/*,image/*';

function kindFor(file: File): MediaKind {
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  if (file.type.startsWith('image/')) return 'image';
  return 'other';
}

function formatBytes(bytes: number) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
}

function formatDuration(seconds?: number) {
  if (seconds == null || !Number.isFinite(seconds)) return '';
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  return `${String(mins).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function getVideoThumbnail(file: File, url: string): Promise<{ thumbnailUrl?: string; duration?: number; width?: number; height?: number }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    video.onloadedmetadata = () => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      const duration = video.duration;
      video.currentTime = Math.min(0.1, Number.isFinite(duration) ? duration : 0.1);
      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          const ratio = Math.min(1, 320 / Math.max(1, width));
          canvas.width = Math.max(1, Math.round(width * ratio));
          canvas.height = Math.max(1, Math.round(height * ratio));
          canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
          resolve({ thumbnailUrl: canvas.toDataURL('image/jpeg', 0.82), duration, width, height });
        } catch {
          resolve({ duration, width, height });
        } finally {
          video.remove();
        }
      };
    };
    video.onerror = () => { video.remove(); resolve({}); };
  });
}

function inspectFile(file: File, url: string): Promise<Partial<MediaItem>> {
  const kind = kindFor(file);
  if (kind === 'video') return getVideoThumbnail(file, url);
  if (kind === 'image') {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve({ thumbnailUrl: url, width: image.naturalWidth, height: image.naturalHeight });
      image.onerror = () => resolve({ thumbnailUrl: url });
      image.src = url;
    });
  }
  if (kind === 'audio') {
    return new Promise((resolve) => {
      const audio = document.createElement('audio');
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => { resolve({ duration: audio.duration }); audio.remove(); };
      audio.onerror = () => { resolve({}); audio.remove(); };
      audio.src = url;
    });
  }
  return Promise.resolve({});
}

function nativeResultToFile(item: { name: string; type: string; size: number; data: string }): File {
  const binary = atob(item.data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new File([bytes], item.name, { type: item.type, lastModified: Date.now() });
}

export function MediaLibrary({ items: controlledItems, onItemsChange, onSelect, className = '', compact = false }: MediaLibraryProps) {
  const [internalItems, setInternalItems] = useState<MediaItem[]>(controlledItems ?? []);
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const internalItemsRef = useRef<MediaItem[]>(internalItems);
  const items = controlledItems ?? internalItems;

  useEffect(() => {
    if (controlledItems) setInternalItems(controlledItems);
  }, [controlledItems]);

  useEffect(() => {
    internalItemsRef.current = internalItems;
  }, [internalItems]);

  useEffect(() => () => {
    // URLs provided by a parent are its responsibility. Internal URLs are safe to revoke on unmount.
    // Keep this cleanup independent from `internalItems`: revoking on every state update would
    // invalidate URLs that are still displayed after importing a second batch.
    if (!controlledItems) internalItemsRef.current.forEach((item) => URL.revokeObjectURL(item.url));
  }, [controlledItems]);

  const addFiles = useCallback(async (files: FileList | File[]) => {
    const candidates = Array.from(files).filter((file) => {
      return file.type.startsWith('video/') || file.type.startsWith('audio/') || file.type.startsWith('image/');
    });
    if (!candidates.length) return;
    setImporting(true);
    const next = await Promise.all(candidates.map(async (file, index): Promise<MediaItem> => {
      const url = URL.createObjectURL(file);
      const metadata = await inspectFile(file, url);
      return {
        id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`,
        file, name: file.name, kind: kindFor(file), size: file.size, mimeType: file.type,
        url, createdAt: Date.now(), ...metadata,
      };
    }));
    const merged = [...items, ...next];
    if (!controlledItems) setInternalItems(merged);
    onItemsChange?.(merged);
    setImporting(false);
  }, [controlledItems, items, onItemsChange]);

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) void addFiles(event.target.files);
    event.target.value = '';
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files) void addFiles(event.dataTransfer.files);
  };

  const openNative = async () => {
    const desktop = window.jianyingDesktop;
    if (!desktop?.pickMedia || !desktop.readMediaFiles) {
      inputRef.current?.click();
      return;
    }
    setImporting(true);
    try {
      const paths = await desktop.pickMedia();
      if (!paths.length) return;
      const results = await desktop.readMediaFiles(paths);
      await addFiles(results.map(nativeResultToFile));
    } finally {
      setImporting(false);
    }
  };

  return (
    <section className={`media-library ${compact ? 'media-library--compact' : ''} ${className}`}>
      <div className="media-library__header">
        <div><span className="media-library__eyebrow">素材库</span><h2>我的素材</h2></div>
        <button className="media-library__add" type="button" onClick={() => void openNative()} disabled={importing}>
          <span aria-hidden="true">＋</span>{importing ? '导入中…' : '导入素材'}
        </button>
        <input ref={inputRef} hidden type="file" multiple accept={ACCEPT} onChange={onInput} />
      </div>
      <div
        className={`media-library__dropzone ${dragging ? 'is-dragging' : ''}`}
        onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => { if (event.currentTarget === event.target) setDragging(false); }}
        onDrop={onDrop}
      >
        {items.length === 0 ? (
          <button type="button" className="media-library__empty" onClick={() => void openNative()}>
            <span className="media-library__upload-icon" aria-hidden="true">↥</span>
            <strong>拖入视频、音频或图片</strong><span>或点击这里从电脑导入</span>
          </button>
        ) : (
          <div className="media-library__grid">
            {items.map((item) => (
              <button key={item.id} type="button" className="media-card" onClick={() => onSelect?.(item)} title={item.name}>
                <span className={`media-card__preview media-card__preview--${item.kind}`}>
                  {item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" /> : <span aria-hidden="true">{item.kind === 'audio' ? '♫' : '▧'}</span>}
                  {item.duration != null && <small>{formatDuration(item.duration)}</small>}
                </span>
                <span className="media-card__name">{item.name}</span>
                <span className="media-card__meta">{formatBytes(item.size)}{item.width ? ` · ${item.width}×${item.height}` : ''}</span>
              </button>
            ))}
            <button type="button" className="media-card media-card--add" onClick={() => void openNative()}>
              <span>＋</span><small>继续导入</small>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default MediaLibrary;
