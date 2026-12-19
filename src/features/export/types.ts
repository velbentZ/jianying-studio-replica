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
}

export interface ExportFrameContext {
  context: CanvasRenderingContext2D
  time: number
  width: number
  height: number
}

export interface ExportTransform {
  x?: number
  y?: number
  scale?: number
  rotation?: number
  opacity?: number
}

export interface VideoExporterOptions {
  source?: ExportSource | null
  duration?: number
  projectName?: string
  defaultSettings?: Partial<ExportSettings>
  getTransform?: (time: number) => ExportTransform | undefined
  renderFrame?: (frame: ExportFrameContext) => void
  transcoder?: import('./transcode').Mp4Transcoder
}

export interface ExportDialogProps extends VideoExporterOptions {
  open: boolean
  onClose: () => void
  onExported?: (blob: Blob, filename: string) => void
}
