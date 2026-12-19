import { useMemo, useState } from 'react'
import { EFFECT_CATALOG, getEffect } from './effectCatalog'
import type { EffectBrowserProps, EffectCategory, EffectState } from './types'
import './effects.css'

const categories: Array<'全部' | EffectCategory> = ['全部', '滤镜', '光效', '复古', '氛围', '人像']
const defaultState: EffectState = { effectId: null, intensity: 80, enabled: true }

export function EffectBrowser({ value, onChange, className = '', compact = false }: EffectBrowserProps) {
  const [category, setCategory] = useState<typeof categories[number]>('全部')
  const [query, setQuery] = useState('')
  const [favorites, setFavorites] = useState<string[]>([])
  const state = value ?? defaultState
  const effects = useMemo(() => EFFECT_CATALOG.filter(effect => (category === '全部' || effect.category === category) && (!query.trim() || `${effect.name}${effect.description}`.includes(query.trim()))), [category, query])
  const select = (effectId: string) => {
    const next: EffectState = { effectId, intensity: effectId === 'original' ? 0 : state.intensity || 80, enabled: effectId !== 'original' }
    onChange?.(next, getEffect(effectId))
  }
  const setIntensity = (intensity: number) => onChange?.({ ...state, intensity }, getEffect(state.effectId))
  const toggle = () => onChange?.({ ...state, enabled: !state.enabled }, getEffect(state.effectId))

  return <section className={`effect-browser ${compact ? 'effect-browser--compact' : ''} ${className}`} aria-label="特效库">
    <header className="effect-browser__header"><div><span className="effect-browser__eyebrow">效果</span><h2>特效</h2></div><button type="button" className={`effect-browser__toggle ${state.enabled ? 'is-on' : ''}`} onClick={toggle} aria-pressed={state.enabled}>{state.enabled ? '已应用' : '已关闭'}</button></header>
    <div className="effect-browser__search"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索特效" aria-label="搜索特效" /></div>
    <div className="effect-browser__categories" role="tablist">{categories.map(item => <button key={item} type="button" className={category === item ? 'is-active' : ''} onClick={() => setCategory(item)} role="tab" aria-selected={category === item}>{item}</button>)}</div>
    <div className="effect-browser__grid">{effects.map(effect => <article className={`effect-card ${state.effectId === effect.id ? 'is-selected' : ''}`} key={effect.id}>
      <button type="button" className="effect-card__select" onClick={() => select(effect.id)}><span className="effect-card__preview" style={{ background: `linear-gradient(135deg, ${effect.color}, #202228)`, filter: effect.cssFilter }}><span>✦</span></span><strong>{effect.name}</strong><small>{effect.category}</small></button>
      <button type="button" className={`effect-card__favorite ${favorites.includes(effect.id) ? 'is-favorite' : ''}`} onClick={() => setFavorites(items => items.includes(effect.id) ? items.filter(id => id !== effect.id) : [...items, effect.id])} aria-label={`${effect.name} 收藏`}>{favorites.includes(effect.id) ? '★' : '☆'}</button>
    </article>)}</div>
    {state.effectId && state.effectId !== 'original' && <div className="effect-browser__controls"><div className="effect-browser__current"><span className="effect-dot" style={{ background: getEffect(state.effectId)?.color }} /><div><strong>{getEffect(state.effectId)?.name}</strong><small>{getEffect(state.effectId)?.description}</small></div><button type="button" onClick={() => select('original')}>移除</button></div><label><span>强度</span><output>{Math.round(state.intensity)}%</output><input type="range" min="0" max="100" value={state.intensity} onChange={event => setIntensity(Number(event.target.value))} /></label></div>}
  </section>
}

export { EFFECT_CATALOG, effectToCss, getEffect } from './effectCatalog'
export type { EffectBrowserProps, EffectDefinition, EffectState } from './types'
export default EffectBrowser
