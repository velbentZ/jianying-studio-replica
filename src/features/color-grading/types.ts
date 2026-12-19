import type { CSSProperties } from 'react'

export interface ColorGradeState {
  preset: string
  exposure: number
  brightness: number
  contrast: number
  highlights: number
  shadows: number
  temperature: number
  tint: number
  saturation: number
  sharpness: number
  enabled: boolean
}

export interface ColorPreset {
  id: string
  name: string
  description: string
  values: Partial<ColorGradeState>
  color: string
}

export interface ColorGradingPanelProps {
  value?: Partial<ColorGradeState>
  onChange?: (state: ColorGradeState) => void
  className?: string
  compact?: boolean
}

export const defaultColorGrade: ColorGradeState = {
  preset: 'original', exposure: 0, brightness: 0, contrast: 0,
  highlights: 0, shadows: 0, temperature: 0, tint: 0,
  saturation: 0, sharpness: 0, enabled: true,
}

export function mergeColorGrade(value?: Partial<ColorGradeState>): ColorGradeState {
  return { ...defaultColorGrade, ...value }
}

/** Converts the grade into a CSS filter for live video/image preview. */
export function colorGradeToCss(value?: Partial<ColorGradeState>): CSSProperties {
  const grade = mergeColorGrade(value)
  if (!grade.enabled) return {}
  const exposure = Math.pow(2, grade.exposure / 100)
  const brightness = Math.max(0, 1 + grade.brightness / 100)
  const contrast = Math.max(0, 1 + grade.contrast / 100)
  const saturation = Math.max(0, 1 + grade.saturation / 100)
  const sepia = Math.max(0, Math.min(1, Math.abs(grade.temperature) / 240))
  const hue = grade.tint * 0.32
  const shadows = grade.shadows / 700
  const highlights = grade.highlights / 700
  const blur = Math.max(0, grade.sharpness / 500)
  const filter = [
    `brightness(${(exposure * brightness + shadows + highlights).toFixed(3)})`,
    `contrast(${contrast.toFixed(3)})`,
    `saturate(${saturation.toFixed(3)})`,
    `hue-rotate(${hue.toFixed(1)}deg)`,
    grade.temperature > 0 ? `sepia(${sepia.toFixed(3)})` : '',
    blur ? `contrast(${(1 + blur).toFixed(3)})` : '',
  ].filter(Boolean).join(' ')
  return { filter }
}

