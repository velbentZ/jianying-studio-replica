import { useMemo, useState } from 'react'
import { TRANSITION_CATALOG, getTransition } from './catalog'
import type { TransitionBrowserProps, TransitionCategory, TransitionState } from './types'
import './transitions.css'
const categories: Array<'全部' | TransitionCategory> = ['全部', '基础', '推移', '缩放', '擦除', '动态']
const fallback: TransitionState = { transitionId: null, duration: 0.5, easing: 'ease-in-out', enabled: true }
export function TransitionBrowser({ value, onChange, className = '', compact = false }: TransitionBrowserProps) {
  const [category, setCategory] = useState<typeof categories[number]>('全部'); const [query, setQuery] = useState(''); const [favorites, setFavorites] = useState<string[]>([]); const state = value ?? fallback
  const items = useMemo(() => TRANSITION_CATALOG.filter(item => (category === '全部' || item.category === category) && (!query || `${item.name}${item.description}`.includes(query))), [category, query])
  const select = (transitionId: string | null) => onChange?.({ ...state, transitionId, enabled: Boolean(transitionId) }, getTransition(transitionId))
  return <section className={`transition-browser ${compact ? 'transition-browser--compact' : ''} ${className}`} aria-label="转场库">
    <header className="transition-browser__header"><div><span>转场</span><h2>转场效果</h2></div><button type="button" onClick={() => select(null)} disabled={!state.transitionId}>移除</button></header>
    <div className="transition-browser__search"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索转场" aria-label="搜索转场" /></div>
    <div className="transition-browser__categories" role="tablist">{categories.map(item => <button key={item} type="button" className={category === item ? 'is-active' : ''} onClick={() => setCategory(item)} role="tab" aria-selected={category === item}>{item}</button>)}</div>
    <div className="transition-browser__grid">{items.map(item => <article className={`transition-card ${state.transitionId === item.id ? 'is-selected' : ''}`} key={item.id}><button type="button" className="transition-card__select" onClick={() => select(item.id)}><span style={{ background: `linear-gradient(135deg,${item.color},#242630)` }}><i /></span><strong>{item.name}</strong><small>{item.category}</small></button><button type="button" className="transition-card__favorite" aria-label={`${item.name} 收藏`} onClick={() => setFavorites(list => list.includes(item.id) ? list.filter(id => id !== item.id) : [...list, item.id])}>{favorites.includes(item.id) ? '★' : '☆'}</button></article>)}</div>
    {state.transitionId && <div className="transition-browser__controls"><label>时长 <output>{state.duration.toFixed(1)}s</output><input type="range" min="0.1" max="3" step="0.1" value={state.duration} onChange={event => onChange?.({ ...state, duration: Number(event.target.value) }, getTransition(state.transitionId))} /></label><label>缓动<select value={state.easing} onChange={event => onChange?.({ ...state, easing: event.target.value as TransitionState['easing'] }, getTransition(state.transitionId))}><option value="linear">线性</option><option value="ease-in">缓入</option><option value="ease-out">缓出</option><option value="ease-in-out">缓入缓出</option></select></label></div>}
  </section>
}
export default TransitionBrowser
