import type { CSSProperties } from 'react'
import type { EffectDefinition, EffectState } from './types'

export const EFFECT_CATALOG: EffectDefinition[] = [
  { id: 'original', name: '原片', category: '滤镜', description: '保留原始色彩', color: '#59616e', cssFilter: 'none' },
  { id: 'clear', name: '清晰', category: '滤镜', description: '提升清晰度与对比度', color: '#6b9ac8', cssFilter: 'contrast(1.16) saturate(1.08)' },
  { id: 'cinema', name: '电影', category: '滤镜', description: '冷暖平衡的电影质感', color: '#596c80', cssFilter: 'contrast(1.2) saturate(.82) sepia(.08)' },
  { id: 'warm', name: '暖阳', category: '滤镜', description: '柔和的暖色光线', color: '#db9b55', cssFilter: 'saturate(1.12) sepia(.16) contrast(1.04)' },
  { id: 'cool', name: '冷调', category: '滤镜', description: '清冷蓝色调', color: '#537f9f', cssFilter: 'saturate(.9) hue-rotate(8deg) contrast(1.08)' },
  { id: 'mono', name: '黑白', category: '滤镜', description: '经典黑白影像', color: '#89909a', cssFilter: 'grayscale(1) contrast(1.15)' },
  { id: 'vintage', name: '胶片', category: '复古', description: '复古胶片颗粒色彩', color: '#a56e58', cssFilter: 'sepia(.34) saturate(.84) contrast(1.12)' },
  { id: 'sunset', name: '落日', category: '复古', description: '橙红色落日氛围', color: '#c85d51', cssFilter: 'sepia(.18) saturate(1.42) hue-rotate(-10deg)' },
  { id: 'dream', name: '梦幻', category: '氛围', description: '柔焦高光与粉紫色', color: '#b282b9', cssFilter: 'brightness(1.08) saturate(1.18) blur(.15px)' },
  { id: 'glow', name: '霓虹', category: '光效', description: '高亮霓虹边缘', color: '#7b63d4', cssFilter: 'contrast(1.15) saturate(1.55) brightness(1.05)' },
  { id: 'portrait', name: '人像', category: '人像', description: '肤色柔化与高光', color: '#d49c86', cssFilter: 'brightness(1.04) contrast(.96) saturate(1.08)' },
  { id: 'night', name: '夜景', category: '氛围', description: '压低高光保留夜色', color: '#354475', cssFilter: 'brightness(.78) contrast(1.18) saturate(.92)' },
]

export const getEffect = (id: string | null | undefined) => EFFECT_CATALOG.find(effect => effect.id === id) ?? null

export function effectToCss(state: EffectState | undefined): CSSProperties {
  if (!state?.enabled || !state.effectId || state.effectId === 'original') return {}
  const effect = getEffect(state.effectId)
  if (!effect) return {}
  const amount = Math.max(0, Math.min(100, state.intensity)) / 100
  const filter = effect.cssFilter.replace(/\(([^)]+)\)/g, (match, raw: string) => {
    const number = Number.parseFloat(raw)
    if (!Number.isFinite(number) || number === 0) return match
    if (/^grayscale|sepia|blur/.test(match)) return match
    const blended = 1 + (number - 1) * amount
    return `(${blended}${raw.includes('%') ? '%' : ''})`
  })
  return { filter }
}
