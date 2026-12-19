export type ExportFormat = 'webm' | 'mp4'
export type ExportResolution = 'source' | '1080p' | '720p' | '480p'
export type ExportFps = 24 | 30 | 60

export interface ExportSettings {
  format: ExportFormat
  resolution: ExportResolution
  fps: ExportFps
  quality: 'high' | 'medium' | 'low'
}

export interface ExportSource {
  src: string
  type?: 'video' | 'image'
  width?: number
  height?: number
  duration?: number
  filter?: string
  volume?: number
  muted?: boolean
  speed?: number
  fadeIn?: number
  fadeOut?: number
  audioSrc?: string
  audioDuration?: number
  audioVolume?: number
  audioMuted?: boolean
  audioSpeed?: number
  audioFadeIn?: number
  audioFadeOut?: number
}

/** A layer that can paint on top of the source frame during export. */
export interface ExportOverlay {
  id?: string
  start?: number
  end?: number
  render: (frame: ExportFrameContext) => void
}

export interface ExportFrameContext {
  context: CanvasRenderingContext2D
  time: number
  duration: number
  frame: number
  width: number
  height: number
  /** The loaded source element. This is useful for custom compositing hooks. */
  source: HTMLVideoElement | HTMLImageElement | null
}

export interface ExportTransform {
  x?: number
  y?: number
  scale?: number
  rotation?: number
  opacity?: number
  /** Normalized canvas translation used by transition compositing. */
  translateX?: number
  translateY?: number
  scaleMultiplier?: number
  rotationOffset?: number
}

export interface VideoExporterOptions {
  source?: ExportSource | null
  duration?: number
  volume?: number
  muted?: boolean
  speed?: number
  fadeIn?: number
  fadeOut?: number
  projectName?: string
  defaultSettings?: Partial<ExportSettings>
  getTransform?: (time: number) => ExportTransform | undefined
  renderFrame?: (frame: ExportFrameContext) => void
  overlays?: ExportOverlay[]
  transcoder?: import('./transcode').Mp4Transcoder
}

export interface ExportDialogProps extends VideoExporterOptions {
  open: boolean
  onClose: () => void
  onExported?: (blob: Blob, filename: string) => void
}
