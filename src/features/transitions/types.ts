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
  const cx = 50 + mask.x
  const cy = 50 + mask.y
  const radius = Math.max(1, 50 + mask.expansion)
  const blurDef = feather > 0 ? `<defs><filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${(feather / 6).toFixed(2)}"/></filter></defs>` : ''
  const filterAttr = feather > 0 ? ' filter="url(#b)"' : ''
  const shapeFill = mask.invert ? 'black' : 'white'
  let shapeEl = ''
  if (mask.type === 'ellipse' || mask.type === 'radial') {
    shapeEl = `<ellipse cx="${cx}" cy="${cy}" rx="${radius}" ry="${radius}" fill="${shapeFill}"${filterAttr}/>`
  } else if (mask.type === 'linear') {
    const split = Math.max(0, Math.min(100, cy + mask.expansion / 2))
    shapeEl = `<rect x="-50" y="-50" width="200" height="${split + 50}" fill="${shapeFill}"${filterAttr}/>`
  } else {
    const size = Math.max(2, Math.min(100, 50 + mask.expansion) * 2)
    shapeEl = `<rect x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}" rx="${Math.min(20, feather / 2)}" fill="${shapeFill}"${filterAttr}/>`
  }
  const bg = mask.invert ? '<rect width="100" height="100" fill="white"/>' : ''
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">${blurDef}${bg}<g transform="rotate(${mask.rotation} ${cx} ${cy})">${shapeEl}</g></svg>`
  const maskUrl = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`
  return {
    maskImage: maskUrl,
    WebkitMaskImage: maskUrl,
    maskMode: 'luminance',
    maskSize: '100% 100%',
    WebkitMaskSize: '100% 100%',
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
  }
}

function easingValue(value: number, easing: TransitionState['easing']) {
  const t = Math.max(0, Math.min(1, value))
  if (easing === 'ease-in') return t * t
  if (easing === 'ease-out') return 1 - (1 - t) * (1 - t)
  if (easing === 'ease-in-out') return t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
  return t
}

export function transitionProgress(state: TransitionState | undefined, elapsed: number) {
  if (!state?.enabled || !state.transitionId) return 1
  return easingValue(elapsed / Math.max(.05, state.duration), state.easing)
}

export function transitionToCss(state: TransitionState | undefined, elapsed: number): CSSProperties {
  if (!state?.enabled || !state.transitionId) return {}
  const p = transitionProgress(state, elapsed)
  const id = state.transitionId
  if (id === 'fade' || id === 'cross-dissolve') return { opacity: p }
  if (id === 'push-left') return { opacity: p, transform: `translateX(${(1 - p) * 100}%)` }
  if (id === 'push-up') return { opacity: p, transform: `translateY(${(1 - p) * 100}%)` }
  if (id === 'zoom-in') return { opacity: p, transform: `scale(${.72 + p * .28})` }
  if (id === 'zoom-out') return { opacity: p, transform: `scale(${1.28 - p * .28})` }
  if (id === 'spin') return { opacity: p, transform: `rotate(${(1 - p) * 180}deg) scale(${.85 + p * .15})` }
  if (id === 'wipe') return { clipPath: `inset(0 ${100 - p * 100}% 0 0)` }
  if (id === 'radial-wipe') return { clipPath: `circle(${Math.max(1, p * 75)}% at 50% 50%)` }
  return {}
}
