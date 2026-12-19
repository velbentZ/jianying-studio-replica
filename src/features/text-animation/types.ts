import type { CSSProperties } from 'react'

export type TextAnimationPreset = 'none' | 'fade-in' | 'typewriter' | 'bounce' | 'char-stagger' | 'zoom-in'
export type TextAnimationEasing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'

export interface TextAnimationState {
  preset: TextAnimationPreset
  duration: number
  delay: number
  intensity: number
  easing: TextAnimationEasing
  enabled: boolean
}

export interface TextAnimationDefinition {
  id: TextAnimationPreset
  name: string
  description: string
  color: string
}

export interface TextAnimationPanelProps {
  value?: TextAnimationState
  onChange?: (state: TextAnimationState, definition: TextAnimationDefinition | null) => void
  className?: string
}

export interface AnimatedTextProps {
  text: string
  state?: TextAnimationState
  elapsed?: number
  className?: string
  style?: CSSProperties
}
