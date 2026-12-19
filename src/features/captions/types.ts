export interface CaptionCue {
  id: string
  start: number
  end: number
  text: string
  style?: {
    color?: string
    fontSize?: number
    bold?: boolean
    position?: 'top' | 'center' | 'bottom'
  }
}

export interface CaptionEditorProps {
  cues: CaptionCue[]
  currentTime?: number
  duration?: number
  language?: string
  onChange?: (cues: CaptionCue[]) => void
  onSeek?: (time: number) => void
  className?: string
}
