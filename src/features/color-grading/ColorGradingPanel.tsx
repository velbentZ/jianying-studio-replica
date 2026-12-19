import { useMemo, useState } from 'react'
import { COLOR_PRESETS } from './catalog'
import { colorGradeToCss, defaultColorGrade, mergeColorGrade } from './types'
import type { ColorGradeState, ColorGradingPanelProps } from './types'
import './color-grading.css'

type SliderKey = Exclude<keyof ColorGradeState, 'preset' | 'enabled'>
const controls: Array<{ key: SliderKey; label: string; min: number; max: number; unit: string }> = [
  { key: 'exposure', label: '曝光', min: -100, max: 100, unit: '' },
  { key: 'brightness', label: '亮度', min: -100, max: 100, unit: '' },
  { key: 'contrast', label: '对比度', min: -100, max: 100, unit: '' },
  { key: 'highlights', label: '高光', min: -100, max: 100, unit: '' },
  { key: 'shadows', label: '阴影', min: -100, max: 100, unit: '' },
  { key: 'temperature', label: '色温', min: -100, max: 100, unit: '' },
  { key: 'tint', label: '色调', min: -100, max: 100, unit: '' },
  { key: 'saturation', label: '饱和度', min: -100, max: 100, unit: '' },
  { key: 'sharpness', label: '锐化', min: 0, max: 100, unit: '' },
]

export function ColorGradingPanel({ value, onChange, className = '', compact = false }: ColorGradingPanelProps) {
  const state = mergeColorGrade(value)
  const [presetFilter, setPresetFilter] = useState('')
  const update = (patch: Partial<ColorGradeState>) => onChange?.({ ...state, ...patch })
  const presets = useMemo(() => COLOR_PRESETS.filter(item => !presetFilter || `${item.name}${item.description}`.includes(presetFilter)), [presetFilter])
  return <section className={`color-grading ${compact ? 'color-grading--compact' : ''} ${className}`} aria-label="调色面板">
    <header className="color-grading__header"><div><span>颜色</span><h2>调色</h2></div><button type="button" className={state.enabled ? 'is-on' : ''} onClick={() => update({ enabled: !state.enabled })}>{state.enabled ? '已启用' : '已关闭'}</button></header>
    <div className="color-grading__presets-head"><strong>预设</strong><input value={presetFilter} onChange={event => setPresetFilter(event.target.value)} placeholder="搜索预设" aria-label="搜索调色预设" /></div>
    <div className="color-grading__presets">{presets.map(preset => <button type="button" key={preset.id} className={state.preset === preset.id ? 'is-selected' : ''} onClick={() => update({ ...preset.values, preset: preset.id })}><span style={{ background: `linear-gradient(135deg, ${preset.color}, #23252d)` }} /><strong>{preset.name}</strong><small>{preset.description}</small></button>)}</div>
    <div className="color-grading__controls">{controls.map(control => <label key={control.key}><span>{control.label}</span><output>{Math.round(state[control.key])}{control.unit}</output><input type="range" min={control.min} max={control.max} value={state[control.key]} onChange={event => update({ [control.key]: Number(event.target.value), preset: 'custom' })} /></label>)}</div>
    <footer><button type="button" onClick={() => onChange?.({ ...defaultColorGrade })}>重置调色</button><code>{JSON.stringify(colorGradeToCss(state))}</code></footer>
  </section>
}

export { colorGradeToCss, mergeColorGrade, defaultColorGrade }
export type { ColorGradeState, ColorGradingPanelProps, ColorPreset } from './types'
export default ColorGradingPanel

