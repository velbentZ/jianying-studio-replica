export type EffectCategory = '滤镜' | '光效' | '复古' | '氛围' | '人像'

export interface EffectDefinition {
  id: string
  name: string
  category: EffectCategory
  description: string
  color: string
  cssFilter: string
  overlay?: string
}

export interface EffectState {
  effectId: string | null
  intensity: number
  enabled: boolean
}

export interface EffectBrowserProps {
  value?: EffectState
  onChange?: (state: EffectState, effect: EffectDefinition | null) => void
  className?: string
  compact?: boolean
}
