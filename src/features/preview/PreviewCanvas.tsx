import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PreviewCanvasProps, PreviewFit } from './types'
import './preview.css'

const clamp = (value: number, min: number, max: number) => {
  const safe = Number.isFinite(value) ? value : min
  return Math.max(min, Math.min(max, safe))
}
const finitePositive = (value: number | undefined | null) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined)
const formatTime = (value: number) => { const seconds = Math.max(0, Number.isFinite(value) ? value : 0); return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(Math.floor(seconds % 60)).padStart(2, '0')}:${String(Math.floor((seconds % 1) * 30)).padStart(2, '0')}` }

export function PreviewCanvas({ media, currentTime, onTimeChange, onDurationChange, className = '', autoPlay = false, isPlaying: controlledPlaying, onPlayingChange, muted: controlledMuted, onMutedChange, volume = 100, playbackRate = 1, visible = true, effectStyle }: PreviewCanvasProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [internalPlaying, setInternalPlaying] = useState(autoPlay)
  const [internalTime, setInternalTime] = useState(0)
  const [duration, setDuration] = useState(finitePositive(media?.duration) ?? (media ? 5 : 0))
  const [fit, setFit] = useState<PreviewFit>('fit')
  const [zoom, setZoom] = useState(100)
  const [internalMuted, setInternalMuted] = useState(false)
  const [showSafeArea, setShowSafeArea] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isPlaying = controlledPlaying ?? internalPlaying
  const setPlayingState = useCallback((next: boolean) => {
    if (controlledPlaying === undefined) setInternalPlaying(next)
    onPlayingChange?.(next)
  }, [controlledPlaying, onPlayingChange])
  const muted = controlledMuted ?? internalMuted
  const time = currentTime ?? internalTime
  const isVideo = media?.type === 'video' || (media?.type === undefined && !!media?.src && !/\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(media.src))
  const mediaStyle = useMemo(() => ({ transform: `scale(${zoom / 100})`, objectFit: fit === 'fill' ? 'fill' : fit === 'one-to-one' ? 'none' : 'contain' } as React.CSSProperties), [fit, zoom])

  useEffect(() => { setInternalTime(0); setDuration(finitePositive(media?.duration) ?? (media ? 5 : 0)); setError(null); if (controlledPlaying === undefined) setInternalPlaying(autoPlay) }, [media?.src, media?.duration, autoPlay, controlledPlaying])
  useEffect(() => { const video = videoRef.current; if (!video || !isVideo) return; if (Math.abs(video.currentTime - time) > 0.08) video.currentTime = time }, [time, isVideo])
  useEffect(() => {
    const video = videoRef.current
    if (!video || !isVideo) return
    video.muted = muted
    // Safari throws a DOMException when volume/rate receives NaN or an out-of-range value.
    video.volume = clamp(Number(volume) / 100, 0, 1)
    video.playbackRate = clamp(Number(playbackRate), 0.1, 4)
    if (!visible || !isPlaying) {
      video.pause()
      return
    }
    video.play().catch(() => { setPlayingState(false) })
  }, [isPlaying, muted, volume, playbackRate, isVideo, visible, setPlayingState])

  const updateTime = useCallback((next: number) => { const safe = clamp(next, 0, duration || Number.MAX_SAFE_INTEGER); setInternalTime(safe); onTimeChange?.(safe) }, [duration, onTimeChange])
  useEffect(() => {
    if (!media || isVideo || !isPlaying || duration <= 0) return
    let frame = 0; let last = performance.now()
    const tick = (now: number) => { const next = time + ((now - last) / 1000) * clamp(playbackRate, 0.1, 4); last = now; if (next >= duration) { updateTime(0); setPlayingState(false); return } updateTime(next); frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame)
  }, [media, isVideo, isPlaying, duration, playbackRate, time, updateTime, setPlayingState])
  const togglePlay = useCallback(() => { if (!media && !onPlayingChange) return; if (duration > 0 && time >= duration - 0.02) updateTime(0); setPlayingState(!isPlaying) }, [duration, isPlaying, media, onPlayingChange, setPlayingState, time, updateTime])
  const onLoadedMetadata = () => { const next = finitePositive(videoRef.current?.duration) ?? finitePositive(media?.duration) ?? (media ? 5 : 0); setDuration(next); onDurationChange?.(next) }
  const onVideoTimeUpdate = () => { const next = videoRef.current?.currentTime ?? 0; setInternalTime(next); onTimeChange?.(next) }
  const exportFrame = useCallback(() => { const video = videoRef.current; if (!video || !video.videoWidth) return; const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight; canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height); const link = document.createElement('a'); link.download = `frame-${formatTime(time).replaceAll(':', '-')}.png`; link.href = canvas.toDataURL('image/png'); link.click() }, [time])
  const seekBy = (amount: number) => updateTime(time + amount)

  return <section className={`preview-panel ${className}`} aria-label="视频预览" style={{ opacity: visible ? 1 : 0, pointerEvents: visible ? 'auto' : 'none' }}>
    <div className="preview-toolbar"><div className="preview-toolbar-group"><span className="preview-label">预览</span><button className={`preview-tool-button ${showSafeArea ? 'active' : ''}`} onClick={() => setShowSafeArea(value => !value)} title="安全区">▣</button></div><div className="preview-toolbar-group"><button className="preview-tool-button" onClick={() => setZoom(value => clamp(value - 10, 25, 200))} aria-label="缩小">−</button><span className="preview-zoom">{zoom}%</span><button className="preview-tool-button" onClick={() => setZoom(value => clamp(value + 10, 25, 200))} aria-label="放大">＋</button><select className="preview-fit-select" value={fit} onChange={event => setFit(event.target.value as PreviewFit)} aria-label="画布适配"><option value="fit">适合</option><option value="fill">填充</option><option value="one-to-one">100%</option></select><button className="preview-tool-button" onClick={exportFrame} disabled={!isVideo} title="导出当前帧">↥</button></div></div>
    <div className="preview-stage"><div className="preview-checkerboard" />{media ? <div className={`preview-media-wrap ${fit}`}>{isVideo ? <video ref={videoRef} src={media.src} style={{ ...mediaStyle, ...effectStyle, ...(effectStyle?.transform ? { transform: `${mediaStyle.transform} ${effectStyle.transform}` } : {}) }} className="preview-media" playsInline preload="metadata" onLoadedMetadata={onLoadedMetadata} onTimeUpdate={onVideoTimeUpdate} onEnded={() => { setPlayingState(false) }} onError={() => setError('无法加载媒体文件')} /> : <img src={media.src} style={{ ...mediaStyle, ...effectStyle, ...(effectStyle?.transform ? { transform: `${mediaStyle.transform} ${effectStyle.transform}` } : {}) }} className="preview-media" alt={media.name || '预览素材'} onError={() => setError('无法加载图片')} />}</div> : <div className="preview-empty"><div className="preview-empty-icon">✦</div><p>将素材拖入时间线</p><span>或从左侧素材库选择一个文件</span></div>}{showSafeArea && <div className="preview-safe-area" aria-hidden="true"><span /><span /></div>}{error && <div className="preview-error">{error}</div>}</div>
    <div className="preview-transport"><button className="preview-transport-button" onClick={() => seekBy(-5)} aria-label="后退五秒">↶</button><button className="preview-play-button" onClick={togglePlay} aria-label={isPlaying ? '暂停' : '播放'}>{isPlaying ? 'Ⅱ' : '▶'}</button><button className="preview-transport-button" onClick={() => seekBy(5)} aria-label="前进五秒">↷</button><span className="preview-timecode">{formatTime(time)} <b>/</b> {formatTime(duration)}</span><div className="preview-scrubber"><input type="range" min="0" max={duration || 1} step="0.001" value={Math.min(time, duration || 1)} onChange={event => updateTime(Number(event.target.value))} aria-label="播放进度" /></div><button className={`preview-transport-button ${muted ? 'active' : ''}`} onClick={() => { if (controlledMuted === undefined) setInternalMuted(value => !value); else onMutedChange?.(!muted) }} aria-label={muted ? '取消静音' : '静音'}>{muted ? '🔇' : '🔊'}</button></div>
  </section>
}

export { formatTime }
export type { PreviewCanvasProps, PreviewMedia, PreviewFit } from './types'
export default PreviewCanvas
