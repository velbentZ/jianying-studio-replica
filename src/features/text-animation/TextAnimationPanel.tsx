import { useState } from 'react'
import { getTextAnimation, TEXT_ANIMATION_CATALOG } from './textAnimationCatalog'
import { defaultTextAnimation } from './textAnimation'
import type { TextAnimationPanelProps, TextAnimationState } from './types'
import './text-animation.css'

export function TextAnimationPanel({ value, onChange, className = '' }: TextAnimationPanelProps) {
  const [query, setQuery] = useState('')
  const state = value ?? defaultTextAnimation
  const items = TEXT_ANIMATION_CATALOG.filter(item => !query.trim() || `${item.name}${item.description}`.includes(query.trim()))
  const select = (preset: TextAnimationState['preset']) => onChange?.({ ...state, preset, enabled: preset !== 'none' }, getTextAnimation(preset))
  const update = (patch: Partial<TextAnimationState>) => onChange?.({ ...state, ...patch }, getTextAnimation(state.preset))
  return <section className={`text-animation-panel ${className}`} aria-label="文本动画">
    <header><div><span>文字</span><h2>文本动画</h2></div><button type="button" onClick={() => update({ enabled: !state.enabled })}>{state.enabled ? '已启用' : '已关闭'}</button></header>
    <div className="text-animation-search"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索动画" aria-label="搜索文本动画" /></div>
    <div className="text-animation-grid">{items.map(item => <button type="button" key={item.id} className={state.preset === item.id ? 'is-selected' : ''} onClick={() => select(item.id)}><span style={{ background: `linear-gradient(135deg,${item.color},#252731)` }}>Aa</span><strong>{item.name}</strong><small>{item.description}</small></button>)}</div>
    {state.preset !== 'none' && <div className="text-animation-controls"><label>时长 <output>{state.duration.toFixed(1)}s</output><input type="range" min="0.1" max="3" step="0.1" value={state.duration} onChange={event => update({ duration: Number(event.target.value) })} /></label><label>延迟 <output>{state.delay.toFixed(1)}s</output><input type="range" min="0" max="2" step="0.1" value={state.delay} onChange={event => update({ delay: Number(event.target.value) })} /></label><label>缓动<select value={state.easing} onChange={event => update({ easing: event.target.value as TextAnimationState['easing'] })}><option value="linear">线性</option><option value="ease-in">缓入</option><option value="ease-out">缓出</option><option value="ease-in-out">缓入缓出</option></select></label></div>}
  </section>
}

export default TextAnimationPanel
