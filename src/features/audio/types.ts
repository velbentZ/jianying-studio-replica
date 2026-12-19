export interface AudioMixState {
  volume: number
  muted: boolean
  speed: number
  fadeIn: number
  fadeOut: number
}

export interface AudioWaveformProps {
  src?: string | null
  duration?: number
  currentTime?: number
  value?: Partial<AudioMixState>
  onChange?: (state: AudioMixState) => void
  onSeek?: (time: number) => void
  isPlaying?: boolean
  onPlayingChange?: (playing: boolean) => void
  className?: string
}
