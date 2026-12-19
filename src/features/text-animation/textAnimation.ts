import type { CSSProperties } from 'react'
import { getTextAnimation } from './textAnimationCatalog'
import type { TextAnimationState } from './types'

export const defaultTextAnimation: TextAnimationState = { preset: 'none', duration: 0.8, delay: 0, intensity: 100, easing: 'ease-out', enabled: true }

function ease(value: number, easing: TextAnimationState['easing']) {
  const t = Math.max(0, Math.min(1, value))
  if (easing === 'ease-in') return t * t
  if (easing === 'ease-out') return 1 - (1 - t) ** 2
  if (easing === 'ease-in-out') return t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
  return t
}

export function textAnimationProgress(state: TextAnimationState = defaultTextAnimation, elapsed = 0) {
  if (!state.enabled || state.preset === 'none') return 1
  return ease((elapsed - state.delay) / Math.max(.05, state.duration), state.easing)
}

export function textAnimationStyle(state: TextAnimationState = defaultTextAnimation, elapsed = 0): CSSProperties {
  const progress = textAnimationProgress(state, elapsed)
  const amount = Math.max(0, Math.min(100, state.intensity)) / 100
  if (!state.enabled || state.preset === 'none') return {}
  if (state.preset === 'char-stagger') return {}
  if (state.preset === 'fade-in') return { opacity: progress }
  if (state.preset === 'bounce') return { opacity: progress, transform: `translateY(${(1 - progress) * 48 * amount}px)` }
  if (state.preset === 'zoom-in') return { opacity: progress, transform: `scale(${Math.max(.01, .72 + progress * .28 * amount)})` }
  return { opacity: progress }
}

export function textAnimationText(text: string, state: TextAnimationState = defaultTextAnimation, elapsed = 0) {
  if (!state.enabled || state.preset === 'none') return { text, visibleCharacters: text.length, progress: 1 }
  const progress = textAnimationProgress(state, elapsed)
  if (state.preset === 'typewriter') return { text: text.slice(0, Math.ceil(text.length * progress)), visibleCharacters: Math.ceil(text.length * progress), progress }
  return { text, visibleCharacters: text.length, progress }
}

export function textAnimationCharacterStyle(state: TextAnimationState, elapsed: number, index: number, total: number): CSSProperties {
  const progress = textAnimationProgress(state, elapsed)
  if (state.preset !== 'char-stagger') return textAnimationStyle(state, elapsed)
  const stagger = total > 1 ? (index / (total - 1)) * .45 : 0
  const local = ease((progress - stagger) / .55, state.easing)
  return { display: 'inline-block', whiteSpace: 'pre', opacity: local, transform: `translateY(${(1 - local) * 30}px)`, transition: 'none' }
}
