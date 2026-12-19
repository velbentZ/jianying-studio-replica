import { useMemo, useState } from 'react'
import type { Keyframe, KeyframeEasing, KeyframeEditorProps, KeyframeProperty, KeyframeTrack } from './types'
import { clamp, evaluateKeyframes, sortKeyframes } from './interpolation'
import './keyframes.css'

const DEFAULT_TRACKS: KeyframeTrack[] = [
  { property: 'x', label: '位置 X', unit: 'px', keyframes: [] },
  { property: 'y', label: '位置 Y', unit: 'px', keyframes: [] },
  { property: 'scale', label: '缩放', unit: '%', min: 1, max: 800, keyframes: [] },
  { property: 'rotation', label: '旋转', unit: '°', min: -180, max: 180, keyframes: [] },
  { property: 'opacity', label: '不透明度', unit: '%', min: 0, max: 100, keyframes: [] },
]

const makeId = () => `kf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
const formatTime = (value: number) => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(Math.floor(value % 60)).padStart(2, '0')}`

export function KeyframeEditor({ duration, currentTime, tracks, selectedProperty, onChange, onCurrentTimeChange, className = '' }: KeyframeEditorProps) {
  const rows = tracks.length ? tracks : DEFAULT_TRACKS
  const [selected, setSelected] = useState<KeyframeProperty>(selectedProperty || rows[0].property)
  const selectedTrack = rows.find((track) => track.property === selected) || rows[0]
  const selectedKeyframe = selectedTrack.keyframes.find((item) => Math.abs(item.time - currentTime) < 0.05)
  const [easing, setEasing] = useState<KeyframeEasing>(selectedKeyframe?.easing || 'linear')
  const position = duration ? clamp(currentTime / duration, 0, 1) * 100 : 0
  const defaultValueFor = (property: KeyframeProperty) => property === 'scale' || property === 'opacity' ? 100 : 0
  const currentValue = useMemo(() => evaluateKeyframes(selectedTrack.keyframes, currentTime, defaultValueFor(selectedTrack.property)), [selectedTrack, currentTime])

  const emit = (nextTracks: KeyframeTrack[]) => onChange?.(nextTracks.map((track) => ({ ...track, keyframes: sortKeyframes(track.keyframes) })))
  const updateTrack = (property: KeyframeProperty, updater: (track: KeyframeTrack) => KeyframeTrack) => emit(rows.map((track) => track.property === property ? updater(track) : track))
  const addOrUpdate = () => {
    const value = Number.isFinite(currentValue) ? currentValue : 0
    updateTrack(selectedTrack.property, (track) => {
      const index = track.keyframes.findIndex((item) => Math.abs(item.time - currentTime) < 0.05)
      const next: Keyframe = { id: index >= 0 ? track.keyframes[index].id : makeId(), time: clamp(currentTime, 0, duration), value, easing }
      return { ...track, keyframes: index >= 0 ? track.keyframes.map((item, i) => i === index ? next : item) : [...track.keyframes, next] }
    })
  }
  const removeSelected = () => {
    if (!selectedKeyframe) return
    updateTrack(selectedTrack.property, (track) => ({ ...track, keyframes: track.keyframes.filter((item) => item.id !== selectedKeyframe.id) }))
  }
  const updateValue = (value: number) => {
    if (!Number.isFinite(value)) return
    updateTrack(selectedTrack.property, (track) => {
      const index = track.keyframes.findIndex((item) => Math.abs(item.time - currentTime) < 0.05)
      if (index < 0) {
        return { ...track, keyframes: [...track.keyframes, { id: makeId(), time: clamp(currentTime, 0, duration), value, easing }] }
      }
      return { ...track, keyframes: track.keyframes.map((item, i) => i === index ? { ...item, value } : item) }
    })
  }
  const clickTrack = (event: React.MouseEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    onCurrentTimeChange?.(clamp((event.clientX - bounds.left) / bounds.width, 0, 1) * duration)
  }

  return <section className={`keyframe-editor ${className}`} aria-label="关键帧编辑器">
    <header className="keyframe-editor__header"><div><span className="keyframe-editor__eyebrow">动画</span><h2>关键帧</h2></div><div className="keyframe-editor__time">{formatTime(currentTime)} / {formatTime(duration)}</div></header>
    <div className="keyframe-editor__toolbar"><button type="button" className="keyframe-add" onClick={addOrUpdate}>＋ 添加关键帧</button><button type="button" className="keyframe-delete" onClick={removeSelected} disabled={!selectedKeyframe}>删除</button><label>缓动<select value={easing} onChange={(event) => { const next = event.target.value as KeyframeEasing; setEasing(next); if (selectedKeyframe) updateTrack(selectedTrack.property, track => ({ ...track, keyframes: track.keyframes.map(item => item.id === selectedKeyframe.id ? { ...item, easing: next } : item) })) }}><option value="linear">线性</option><option value="ease-in">缓入</option><option value="ease-out">缓出</option><option value="ease-in-out">缓入缓出</option></select></label></div>
    <div className="keyframe-editor__ruler"><span>00:00</span><span>{formatTime(duration / 2)}</span><span>{formatTime(duration)}</span></div>
    <div className="keyframe-editor__rows">{rows.map((track) => { const value = evaluateKeyframes(track.keyframes, currentTime, defaultValueFor(track.property)); return <div className={`keyframe-row ${selected === track.property ? 'is-selected' : ''}`} key={track.property}>
      <button type="button" className="keyframe-row__label" onClick={() => setSelected(track.property)}><span>{track.label}</span><b>{Math.round(value * 100) / 100}{track.unit || ''}</b></button>
      <div className="keyframe-row__track" onClick={clickTrack}>{track.keyframes.map((item) => <button type="button" key={item.id} className={`keyframe-dot ${Math.abs(item.time - currentTime) < 0.05 ? 'is-current' : ''}`} style={{ left: `${duration ? item.time / duration * 100 : 0}%` }} aria-label={`${track.label} ${formatTime(item.time)}`} onClick={(event) => { event.stopPropagation(); setSelected(track.property); onCurrentTimeChange?.(item.time); setEasing(item.easing || 'linear') }} />)}</div>
    </div> })}<div className="keyframe-playhead" style={{ left: `calc(108px + ${position}% * (100% - 108px) / 100)` }} /></div>
    <div className="keyframe-editor__value"><label>{selectedTrack.label}<input type="number" value={Math.round(currentValue * 100) / 100} min={selectedTrack.min} max={selectedTrack.max} onChange={(event) => updateValue(Number(event.target.value))} />{selectedTrack.unit}</label><button type="button" onClick={addOrUpdate}>{selectedKeyframe ? '更新当前关键帧' : '在当前时间添加'}</button></div>
  </section>
}

export { evaluateAt, evaluateKeyframes } from './interpolation'
export type { Keyframe, KeyframeEasing, KeyframeEditorProps, KeyframeProperty, KeyframeTrack } from './types'
export default KeyframeEditor
