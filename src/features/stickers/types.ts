import type { CSSProperties } from 'react'

export type StickerCategory = '全部' | '表情' | '装饰' | '箭头' | '形状' | '自定义'
export type StickerKind = 'emoji' | 'svg' | 'image'
export interface StickerDefinition { id: string; name: string; category: Exclude<StickerCategory, '全部'>; kind: StickerKind; content: string; color?: string; tags?: string[] }
export interface StickerState { stickerId: string | null; x: number; y: number; scale: number; rotation: number; opacity: number; enabled: boolean; flipX?: boolean; customSticker?: Pick<StickerDefinition, 'id' | 'name' | 'kind' | 'content'> }
export interface StickerLibraryProps { value?: StickerState; onChange?: (state: StickerState, sticker: StickerDefinition | null) => void; className?: string; compact?: boolean }
export function stickerToCss(state?: StickerState): CSSProperties {
  if (!state?.enabled || !state.stickerId) return {}
  return { transform: `translate(${state.x}px, ${state.y}px) rotate(${state.rotation}deg) scale(${(state.flipX ? -1 : 1) * state.scale / 100}, ${state.scale / 100})`, opacity: state.opacity / 100 }
}
