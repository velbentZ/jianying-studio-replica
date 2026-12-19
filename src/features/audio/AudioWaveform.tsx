import { useEffect, useMemo, useRef, useState } from 'react'
import type { AudioMixState, AudioWaveformProps } from './types'
import './audio.css'

const defaults: AudioMixState = { volume: 100, muted: false, speed: 1, fadeIn: 0, fadeOut: 0 }
const clamp = (value: number, min: number, max: number) => {
  const safe = Number.isFinite(value) ? value : min
  return Math.max(min, Math.min(max, safe))
}

function drawWaveform(canvas: HTMLCanvasElement, samples: Float32Array | null, progress: number) {
  const ratio = window.devicePixelRatio || 1
  const width = Math.max(1, canvas.clientWidth)
  const height = Math.max(1, canvas.clientHeight)
  canvas.width = width * ratio; canvas.height = height * ratio
  const context = canvas.getContext('2d'); if (!context) return
  context.scale(ratio, ratio); context.clearRect(0, 0, width, height)
  context.fillStyle = '#242731'; context.fillRect(0, 0, width, height)
  const bars = Math.max(80, Math.floor(width / 3)); const step = samples?.length ? samples.length / bars : 1
  for (let index = 0; index < bars; index += 1) {
    const start = Math.floor(index * step); const end = Math.max(start + 1, Math.floor((index + 1) * step)); let peak = 0
    if (samples) for (let i = start; i < Math.min(end, samples.length); i += 1) peak = Math.max(peak, Math.abs(samples[i]))
    if (!peak) peak = 0.16 + ((index * 17) % 13) / 100
    const barHeight = Math.max(2, peak * height * .86); const x = index / bars * width
    context.fillStyle = index / bars <= progress ? '#bb83ff' : '#667080'; context.fillRect(x, (height - barHeight) / 2, Math.max(1, width / bars - 1), barHeight)
  }
  context.strokeStyle = '#ff4e78'; context.lineWidth = 1; context.beginPath(); context.moveTo(progress * width, 0); context.lineTo(progress * width, height); context.stroke()
}

export function AudioWaveform({ src, duration = 0, currentTime = 0, value, onChange, onSeek, isPlaying: controlledPlaying, onPlayingChange, className = '' }: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null); const audioRef = useRef<HTMLAudioElement>(null)
  const [samples, setSamples] = useState<Float32Array | null>(null); const [internalDuration, setInternalDuration] = useState(duration)
  const [internalPlaying, setInternalPlaying] = useState(false)
  const externallyControlled = typeof onPlayingChange === 'function'
  const playing = controlledPlaying ?? internalPlaying
  const state = useMemo(() => ({ ...defaults, ...value }), [value]); const progress = internalDuration > 0 ? clamp(currentTime / internalDuration, 0, 1) : 0
  useEffect(() => { setSamples(null); setInternalDuration(duration); setInternalPlaying(false); const element = audioRef.current; if (element) { element.pause(); element.currentTime = 0 }; if (!src) return; const audio = new Audio(); audio.preload = 'metadata'; audio.src = src; audio.onloadedmetadata = () => setInternalDuration(audio.duration || duration); let cancelled = false
    void fetch(src).then(response => response.arrayBuffer()).then(buffer => new AudioContext().decodeAudioData(buffer)).then(decoded => { if (cancelled) return; const channel = decoded.getChannelData(0); const bins = 1800; const step = Math.max(1, Math.floor(channel.length / bins)); const next = new Float32Array(bins); for (let i = 0; i < bins; i += 1) { let peak = 0; for (let j = i * step; j < Math.min(channel.length, (i + 1) * step); j += 1) peak = Math.max(peak, Math.abs(channel[j])); next[i] = peak } setSamples(next) }).catch(() => undefined); return () => { cancelled = true; audio.src = '' } }, [src, duration])
  useEffect(() => { const canvas = canvasRef.current; if (!canvas) return; drawWaveform(canvas, samples, progress); const observer = new ResizeObserver(() => drawWaveform(canvas, samples, progress)); observer.observe(canvas); return () => observer.disconnect() }, [samples, progress])
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || externallyControlled) return
    audio.volume = state.muted ? 0 : clamp(Number(state.volume) / 100, 0, 1)
    audio.playbackRate = clamp(Number(state.speed), 0.1, 4)
  }, [externallyControlled, state.muted, state.speed, state.volume])
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || externallyControlled) return
    const onTimeUpdate = () => onSeek?.(audio.currentTime)
    const onEnded = () => setInternalPlaying(false)
    audio.addEventListener('timeupdate', onTimeUpdate)
    audio.addEventListener('ended', onEnded)
    return () => { audio.removeEventListener('timeupdate', onTimeUpdate); audio.removeEventListener('ended', onEnded) }
  }, [externallyControlled, onSeek])
  const patch = (next: Partial<AudioMixState>) => onChange?.({ ...state, ...next })
  const seekCanvas = (event: React.PointerEvent<HTMLCanvasElement>) => { const bounds = event.currentTarget.getBoundingClientRect(); const next = clamp((event.clientX - bounds.left) / bounds.width, 0, 1) * internalDuration; if (!externallyControlled && audioRef.current) audioRef.current.currentTime = next; onSeek?.(next) }
  const togglePlayback = () => {
    if (!src) return
    if (externallyControlled) { onPlayingChange?.(!playing); return }
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = clamp(currentTime, 0, internalDuration || Number.MAX_SAFE_INTEGER)
    if (audio.paused) { void audio.play().then(() => setInternalPlaying(true)).catch(() => setInternalPlaying(false)) }
    else { audio.pause(); setInternalPlaying(false) }
  }
  return <section className={`audio-waveform ${className}`} aria-label="音频波形与混音">
    <div className="audio-waveform__header"><strong>波形</strong><span>{Math.round(state.volume)}% 音量</span><button type="button" onClick={togglePlayback} disabled={!src}>{playing ? '暂停' : '播放'}</button><button type="button" onClick={() => patch({ muted: !state.muted })}>{state.muted ? '取消静音' : '静音'}</button></div>
    <canvas ref={canvasRef} className="audio-waveform__canvas" onPointerDown={seekCanvas} />
    {!externallyControlled && <audio ref={audioRef} src={src || undefined} hidden />}
    <div className="audio-waveform__controls"><label>音量 <input type="range" min="0" max="200" value={state.volume} onChange={event => patch({ volume: Number(event.target.value) })} /></label><label>速度 <select value={state.speed} onChange={event => patch({ speed: Number(event.target.value) })}><option value="0.5">0.5x</option><option value="0.75">0.75x</option><option value="1">1x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option><option value="2">2x</option></select></label><label>淡入 <input type="number" min="0" max={internalDuration} step="0.1" value={state.fadeIn} onChange={event => patch({ fadeIn: Number(event.target.value) })} />s</label><label>淡出 <input type="number" min="0" max={internalDuration} step="0.1" value={state.fadeOut} onChange={event => patch({ fadeOut: Number(event.target.value) })} />s</label></div>
  </section>
}

export default AudioWaveform
