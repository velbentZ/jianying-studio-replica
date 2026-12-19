import React, { useCallback, useMemo, useRef, useState } from 'react';
import type { TimelineClip, TimelineProps, TimelineTrack } from './types';
import './timeline.css';

const TRACK_HEIGHT = 54;
const LABEL_WIDTH = 156;
const MIN_ZOOM = 0.45;
const MAX_ZOOM = 3.4;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const formatTime = (seconds: number, showFrames = false) => {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const remainder = safe - minutes * 60;
  const sec = Math.floor(remainder);
  const frames = Math.floor((remainder - sec) * 30);
  return showFrames
    ? `${String(minutes).padStart(2, '0')}:${String(sec).padStart(2, '0')}:${String(frames).padStart(2, '0')}`
    : `${String(minutes).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

const iconForTrack = (kind: TimelineTrack['kind']) => {
  if (kind === 'video') return '▣';
  if (kind === 'audio') return '◖';
  if (kind === 'text') return 'T';
  if (kind === 'sticker') return '✦';
  return '✧';
};

export function Timeline({
  tracks,
  duration,
  currentTime,
  zoom: initialZoom = 1,
  selectedClipId,
  className = '',
  onCurrentTimeChange,
  onClipSelect,
  onClipChange,
  onTrackToggle,
}: TimelineProps) {
  const [zoom, setZoom] = useState(clamp(initialZoom, MIN_ZOOM, MAX_ZOOM));
  const [dragState, setDragState] = useState<{ clip: TimelineClip; track: TimelineTrack; originX: number; start: number; currentStart: number } | null>(null);
  const rulerRef = useRef<HTMLDivElement>(null);
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const pxPerSecond = 76 * zoom;
  const canvasWidth = Math.max(720, safeDuration * pxPerSecond);
  const playheadLeft = LABEL_WIDTH + currentTime * pxPerSecond;

  const ticks = useMemo(() => {
    const spacing = zoom < 0.7 ? 10 : zoom < 1.2 ? 5 : 2;
    const count = Math.min(2000, Math.ceil(safeDuration / spacing));
    return Array.from({ length: count + 1 }, (_, index) => ({
      time: Math.min(safeDuration, index * spacing),
      major: index % (zoom < 0.7 ? 2 : 1) === 0,
    }));
  }, [safeDuration, zoom]);

  const seekFromPointer = useCallback((clientX: number) => {
    const container = rulerRef.current;
    const bounds = container?.getBoundingClientRect();
    if (!container || !bounds) return;
    const time = clamp((clientX - bounds.left + container.scrollLeft - LABEL_WIDTH) / pxPerSecond, 0, safeDuration);
    onCurrentTimeChange?.(time);
  }, [safeDuration, onCurrentTimeChange, pxPerSecond]);

  const handlePointerMove = useCallback((event: React.PointerEvent) => {
    if (!dragState) return;
    const delta = (event.clientX - dragState.originX) / pxPerSecond;
    const nextStart = clamp(dragState.start + delta, 0, Math.max(0, safeDuration - dragState.clip.duration));
    // Keep the drag preview local. The parent receives one committed change on pointerup,
    // so a single drag creates one undo entry instead of one entry per pointer event.
    setDragState((current) => current ? { ...current, currentStart: nextStart } : current);
  }, [dragState, safeDuration, pxPerSecond]);

  const handlePointerUp = useCallback(() => {
    if (!dragState) return;
    if (Math.abs(dragState.currentStart - dragState.start) > 0.0001) {
      onClipChange?.({ ...dragState.clip, start: dragState.currentStart }, dragState.track);
    }
    setDragState(null);
  }, [dragState, onClipChange]);

  const handlePointerCancel = useCallback(() => setDragState(null), []);

  return (
    <section
      className={`timeline ${className}`}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <div className="timeline-toolbar">
        <div className="timeline-toolbar-title">时间线</div>
        <div className="timeline-toolbar-actions">
          <button type="button" aria-label="缩小时间线" onClick={() => setZoom((value) => clamp(value - 0.15, MIN_ZOOM, MAX_ZOOM))}>−</button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label="放大时间线" onClick={() => setZoom((value) => clamp(value + 0.15, MIN_ZOOM, MAX_ZOOM))}>＋</button>
          <span className="timeline-duration">{formatTime(currentTime, true)} / {formatTime(duration, true)}</span>
        </div>
      </div>

      <div className="timeline-scroll" ref={rulerRef} onPointerDown={(event) => seekFromPointer(event.clientX)}>
        <div className="timeline-canvas" style={{ width: canvasWidth + LABEL_WIDTH }}>
          <div className="timeline-ruler" style={{ width: canvasWidth + LABEL_WIDTH }}>
            <div className="timeline-ruler-label">00:00</div>
            {ticks.map(({ time, major }) => (
              <div key={time} className={`timeline-tick ${major ? 'major' : ''}`} style={{ left: LABEL_WIDTH + time * pxPerSecond }}>
                {major && <span>{formatTime(time)}</span>}
              </div>
            ))}
          </div>

          <div className="timeline-tracks">
            {tracks.map((track) => (
              <div className="timeline-track" key={track.id} style={{ height: TRACK_HEIGHT }}>
                <div className="timeline-track-label" onPointerDown={(event) => event.stopPropagation()}>
                  <span className={`timeline-kind timeline-kind-${track.kind}`}>{iconForTrack(track.kind)}</span>
                  <span className="timeline-track-name">{track.name}</span>
                  <button type="button" className={track.visible === false ? 'is-off' : ''} aria-label={`${track.name} 可见性`} onClick={() => onTrackToggle?.(track, 'visible')}>◉</button>
                  <button type="button" className={track.muted ? 'is-off' : ''} aria-label={`${track.name} 静音`} onClick={() => onTrackToggle?.(track, 'muted')}>♫</button>
                  <button type="button" className={track.locked ? 'is-on' : ''} aria-label={`${track.name} 锁定`} onClick={() => onTrackToggle?.(track, 'locked')}>⌑</button>
                </div>
                <div className="timeline-track-lane">
                  {track.clips.map((clip) => {
                    const isSelected = selectedClipId === clip.id;
                    const isDragging = dragState?.clip.id === clip.id && dragState.track.id === track.id;
                    const clipStart = isDragging ? dragState.currentStart : clip.start;
                    return (
                      <button
                        key={clip.id}
                        type="button"
                        className={`timeline-clip ${isSelected ? 'is-selected' : ''} ${clip.locked ? 'is-locked' : ''}`}
                        style={{
                          left: clipStart * pxPerSecond,
                          width: Math.max(22, clip.duration * pxPerSecond),
                          background: clip.color,
                        }}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          onClipSelect?.(clip, track);
                          if (!clip.locked && !track.locked) {
                            event.currentTarget.setPointerCapture?.(event.pointerId);
                            setDragState({ clip, track, originX: event.clientX, start: clip.start, currentStart: clip.start });
                          }
                        }}
                        onClick={(event) => event.stopPropagation()}
                        title={`${clip.name} · ${formatTime(clip.duration)}`}
                      >
                        {clip.thumbnail && <img src={clip.thumbnail} alt="" />}
                        <span>{clip.name}</span>
                        {clip.muted && <em>静音</em>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="timeline-playhead" style={{ left: playheadLeft }} aria-hidden="true">
            <span className="timeline-playhead-cap" />
            <span className="timeline-playhead-line" />
          </div>
        </div>
      </div>
    </section>
  );
}

export default Timeline;
