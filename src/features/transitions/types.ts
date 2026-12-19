import type { CSSProperties } from 'react'

export type TransitionCategory = '基础' | '推移' | '缩放' | '擦除' | '动态'
export interface TransitionDefinition { id: string; name: string; category: TransitionCategory; description: string; color: string; css?: string }
export interface TransitionState { transitionId: string | null; duration: number; easing: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'; enabled: boolean }
export interface TransitionBrowserProps { value?: TransitionState; onChange?: (state: TransitionState, definition: TransitionDefinition | null) => void; className?: string; compact?: boolean }

export type MaskType = 'none' | 'rectangle' | 'ellipse' | 'linear' | 'radial'
export interface MaskState { type: MaskType; feather: number; expansion: number; x: number; y: number; rotation: number; invert: boolean }
export interface MaskEditorProps { value?: MaskState; onChange?: (state: MaskState) => void; className?: string }
export function defaultMaskState(): MaskState { return { type: 'none', feather: 0, expansion: 0, x: 0, y: 0, rotation: 0, invert: false } }
export function maskToCss(mask?: MaskState): CSSProperties {
  if (!mask || mask.type === 'none') return {}
  const feather = Math.max(0, Math.min(50, mask.feather))
  const x = 50 + mask.x; const y = 50 + mask.y
  const shape = mask.type === 'ellipse' || mask.type === 'radial' ? `ellipse(${Math.max(1, 50 + mask.expansion)}% ${Math.max(1, 50 + mask.expansion)}% at ${x}% ${y}%)` : `inset(${Math.max(0, 50 - mask.expansion)}% ${Math.max(0, 50 - mask.expansion)}% ${Math.max(0, 50 - mask.expansion)}% ${Math.max(0, 50 - mask.expansion)}% round ${feather}px)`
  return { clipPath: mask.invert ? `path('M0 0H100V100H0Z ${shape}')` : shape, transform: `rotate(${mask.rotation}deg)`, filter: feather ? `blur(${feather / 4}px)` : undefined }
}
