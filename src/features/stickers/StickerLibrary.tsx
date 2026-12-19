import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { STICKER_CATALOG, getSticker } from './stickerCatalog'
import type { StickerCategory, StickerDefinition, StickerLibraryProps, StickerState } from './types'
import './stickers.css'

const categories: Array<'全部' | StickerDefinition['category']> = ['全部', '表情', '装饰', '箭头', '形状', '自定义']
const fallback: StickerState = { stickerId: null, x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, enabled: true }

function Preview({ sticker }: { sticker: StickerDefinition }) {
  if (sticker.kind === 'emoji') return <span className="sticker-card__emoji">{sticker.content}</span>
  return <img src={sticker.content} alt="" />
}

export function StickerLibrary({ value, onChange, className = '', compact = false }: StickerLibraryProps) {
  const state = value ?? fallback
  const [category, setCategory] = useState<'全部' | StickerDefinition['category']>('全部')
  const [query, setQuery] = useState('')
  const [favorites, setFavorites] = useState<string[]>([])
  const [custom, setCustom] = useState<StickerDefinition[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const persistedCustom = useMemo<StickerDefinition | null>(() => (
    state.customSticker ? { ...state.customSticker, category: '自定义', tags: ['导入'] } : null
  ), [state.customSticker])
  const allCustom = useMemo(() => (
    persistedCustom && !custom.some(item => item.id === persistedCustom.id) ? [...custom, persistedCustom] : custom
  ), [custom, persistedCustom])
  const findSticker = (id: string | null | undefined) => getSticker(id) || allCustom.find(item => item.id === id) || null
  const currentSticker = findSticker(state.stickerId)
  const items = useMemo(() => [...STICKER_CATALOG, ...allCustom].filter(item => (category === '全部' || item.category === category) && (!query.trim() || `${item.name}${item.tags?.join('') || ''}`.includes(query.trim()))), [category, allCustom, query])
  const select = (stickerId: string) => {
    const selected = findSticker(stickerId)
    onChange?.({ ...state, stickerId, enabled: true, customSticker: selected && selected.id.startsWith('custom-') ? { id: selected.id, name: selected.name, kind: selected.kind, content: selected.content } : undefined }, selected)
  }
  const update = (patch: Partial<StickerState>) => onChange?.({ ...state, ...patch }, findSticker(patch.stickerId !== undefined ? patch.stickerId : state.stickerId))
  const onUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const sticker: StickerDefinition = { id: `custom-${Date.now()}`, name: file.name, category: '自定义', kind: 'image', content: typeof reader.result === 'string' ? reader.result : '', tags: ['导入'] }
      setCustom(items => [...items, sticker])
      onChange?.({ ...state, stickerId: sticker.id, enabled: true, customSticker: { id: sticker.id, name: sticker.name, kind: sticker.kind, content: sticker.content } }, sticker)
    }
    reader.readAsDataURL(file)
    event.target.value = ''
  }
  return <section className={`sticker-library ${compact ? 'sticker-library--compact' : ''} ${className}`} aria-label="贴纸库">
    <header className="sticker-library__header"><div><span>贴纸</span><h2>贴纸库</h2></div><div className="sticker-header-actions"><button type="button" onClick={() => fileRef.current?.click()}>＋ 导入</button><button type="button" className={state.enabled ? 'is-on' : ''} onClick={() => update({ enabled: !state.enabled })}>{state.enabled ? '已应用' : '已关闭'}</button></div><input ref={fileRef} hidden type="file" accept="image/*,.svg" onChange={onUpload} /></header>
    <div className="sticker-library__search"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索贴纸" aria-label="搜索贴纸" /></div>
    <div className="sticker-library__categories" role="tablist">{categories.map(item => <button key={item} type="button" className={category === item ? 'is-active' : ''} onClick={() => setCategory(item)} role="tab" aria-selected={category === item}>{item}</button>)}</div>
    <div className="sticker-library__grid">{items.map(sticker => <article className={`sticker-card ${state.stickerId === sticker.id ? 'is-selected' : ''}`} key={sticker.id}><button type="button" className="sticker-card__select" onClick={() => select(sticker.id)}><span className="sticker-card__preview" style={{ background: sticker.color ? `${sticker.color}22` : '#282a32' }}><Preview sticker={sticker} /></span><strong>{sticker.name}</strong><small>{sticker.category}</small></button><button type="button" className={`sticker-card__favorite ${favorites.includes(sticker.id) ? 'is-favorite' : ''}`} aria-label={`${sticker.name} 收藏`} onClick={() => setFavorites(list => list.includes(sticker.id) ? list.filter(id => id !== sticker.id) : [...list, sticker.id])}>{favorites.includes(sticker.id) ? '★' : '☆'}</button></article>)}</div>
    {state.stickerId && <div className="sticker-library__controls"><div className="sticker-current"><span className="sticker-current__preview"><Preview sticker={currentSticker || { id:'x', name:'', category:'自定义', kind:'emoji', content:'✨' }} /></span><div><strong>{currentSticker?.name}</strong><small>位置、缩放与旋转</small></div><button type="button" onClick={() => update({ stickerId: null, customSticker: undefined })}>移除</button></div><label>缩放 <output>{Math.round(state.scale)}%</output><input type="range" min="10" max="400" value={state.scale} onChange={event => update({ scale: Number(event.target.value) })} /></label><label>旋转 <output>{Math.round(state.rotation)}°</output><input type="range" min="-180" max="180" value={state.rotation} onChange={event => update({ rotation: Number(event.target.value) })} /></label><label>不透明度 <output>{Math.round(state.opacity)}%</output><input type="range" min="0" max="100" value={state.opacity} onChange={event => update({ opacity: Number(event.target.value) })} /></label><div className="sticker-position"><label>X<input type="number" value={state.x} onChange={event => update({ x: Number(event.target.value) })} /></label><label>Y<input type="number" value={state.y} onChange={event => update({ y: Number(event.target.value) })} /></label><button type="button" onClick={() => update({ flipX: !state.flipX })}>{state.flipX ? '取消水平翻转' : '水平翻转'}</button></div></div>}
  </section>
}
export { STICKER_CATALOG, getSticker } from './stickerCatalog'
export { stickerToCss as stickerStyle } from './types'
export type { StickerCategory, StickerDefinition, StickerKind, StickerLibraryProps, StickerState } from './types'
export default StickerLibrary
