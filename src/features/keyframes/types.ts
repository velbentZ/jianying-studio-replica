export type KeyframeProperty = 'x' | 'y' | 'scale' | 'rotation' | 'opacity'
export type KeyframeEasing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'

export interface Keyframe {
  id: string
  time: number
  value: number
  easing?: KeyframeEasing
}

export interface KeyframeTrack {
  property: KeyframeProperty
  label: string
  unit?: string
  min?: number
  max?: number
  keyframes: Keyframe[]
}

export interface KeyframeEditorProps {
  duration: number
  currentTime: number
  tracks: KeyframeTrack[]
  selectedProperty?: KeyframeProperty
  onChange?: (tracks: KeyframeTrack[]) => void
  onCurrentTimeChange?: (time: number) => void
  className?: string
}
