import { useCallback, useEffect, useRef, useState } from 'react'
import type { ExportSettings, ExportTransform, VideoExporterOptions } from './types'

const resolutions: Record<string, number> = { '1080p': 1080, '720p': 720, '480p': 480 }
const mimeTypes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']

function mimeFor(format: ExportSettings['format']) {
  if (format === 'mp4') return ''
  return mimeTypes.find(type => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) || 'video/webm'
}

function extension(format: ExportSettings['format']) { return format === 'mp4' ? 'mp4' : 'webm' }

export function useVideoExporter({ source, duration = 5, projectName = '剪映项目', defaultSettings, getTransform, renderFrame, transcoder }: VideoExporterOptions = {}) {
  const [settings, setSettings] = useState<ExportSettings>({ format: 'webm', resolution: 'source', fps: 30, quality: 'high', ...defaultSettings })
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<'idle' | 'exporting' | 'complete' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const cancelRef = useRef(false)
  const objectUrlRef = useRef<string | null>(null)

  useEffect(() => () => { if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current) }, [])

  const exportVideo = useCallback(async (override?: Partial<ExportSettings>) => {
    const active = { ...settings, ...override }
    setSettings(active); setProgress(0); setStatus('exporting'); setError(null); setBlob(null); cancelRef.current = false
    if (!source?.src) {
      setStatus('error'); setError('请先导入视频或图片素材，再开始导出。'); return null
    }
    if (active.format === 'mp4' && !transcoder) {
      setStatus('error'); setError('当前环境没有加载 MP4 转码器。请选择 WebM，或在桌面版注入 ffmpeg.wasm。'); return null
    }
    if (typeof MediaRecorder === 'undefined') {
      setStatus('error'); setError('当前浏览器不支持 MediaRecorder。'); return null
    }
    const width = source?.width || 1920
    const sourceHeight = source?.height || Math.round(width * 9 / 16)
    const targetHeight = active.resolution === 'source' ? sourceHeight : resolutions[active.resolution]
    const targetWidth = active.resolution === 'source' ? width : Math.round(targetHeight * width / sourceHeight / 2) * 2
    const canvas = document.createElement('canvas'); canvas.width = targetWidth; canvas.height = targetHeight
    const context = canvas.getContext('2d'); if (!context) { setStatus('error'); setError('无法创建导出画布。'); return null }
    const stream = canvas.captureStream(active.fps)
    let media: HTMLVideoElement | HTMLImageElement | null = null
    let sourceStream: MediaStream | null = null
    try {
      if (source?.src && source.type === 'video') {
        const video = document.createElement('video'); video.src = source.src; video.muted = true; video.playsInline = true; video.crossOrigin = 'anonymous'; video.preload = 'auto'; media = video
        await new Promise<void>((resolve, reject) => { video.onloadedmetadata = () => resolve(); video.onerror = () => reject(new Error('无法加载视频素材')); video.load() })
        if (typeof video.captureStream === 'function') {
          sourceStream = video.captureStream()
          sourceStream.getAudioTracks().forEach(track => stream.addTrack(track))
        }
        await video.play().catch(() => undefined)
      } else if (source?.src && source.type === 'image') {
        const image = new Image(); image.crossOrigin = 'anonymous'; image.src = source.src; media = image
        await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('无法加载图片素材')) })
      }
      const total = Math.max(0.25, duration || source?.duration || 5)
      const chunks: Blob[] = []
      const recorder = new MediaRecorder(stream, { mimeType: mimeFor('webm'), videoBitsPerSecond: active.quality === 'high' ? 8_000_000 : active.quality === 'medium' ? 4_000_000 : 2_000_000 })
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      const complete = new Promise<Blob>((resolve, reject) => {
        recorder.onerror = () => reject(new Error('视频录制失败'))
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' }))
      })
      recorder.start(250)
      const startedAt = performance.now()
      await new Promise<void>(resolve => {
        const draw = (now: number) => {
          const elapsed = (now - startedAt) / 1000
          if (cancelRef.current || elapsed >= total) { resolve(); return }
          context.fillStyle = '#111318'; context.fillRect(0, 0, canvas.width, canvas.height); context.filter = source?.filter || 'none'
          if (media) {
            if (media instanceof HTMLVideoElement) media.currentTime = Math.min(elapsed, Math.max(0, (media.duration || total) - 0.001))
            const mediaWidth = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth
            const mediaHeight = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight
            if (mediaWidth && mediaHeight) {
              const fitScale = Math.min(canvas.width / mediaWidth, canvas.height / mediaHeight)
              const drawWidth = mediaWidth * fitScale; const drawHeight = mediaHeight * fitScale
              const transform: ExportTransform = getTransform?.(elapsed) || {}
              const positionX = transform.x ?? 0
              const positionY = transform.y ?? 0
              const userScale = Math.max(0.01, (transform.scale ?? 100) / 100)
              const rotation = ((transform.rotation ?? 0) * Math.PI) / 180
              const opacity = Math.max(0, Math.min(100, transform.opacity ?? 100)) / 100
              context.save()
              context.globalAlpha = opacity
              context.translate(canvas.width / 2 + positionX, canvas.height / 2 + positionY)
              context.rotate(rotation)
              context.scale(userScale, userScale)
              context.drawImage(media, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight)
              context.restore()
            }
          }
          context.filter = 'none'
          renderFrame?.({ context, time: elapsed, width: canvas.width, height: canvas.height })
          setProgress(Math.min(99, Math.round(elapsed / total * 100))); requestAnimationFrame(draw)
        }
        requestAnimationFrame(draw)
      })
      if (recorder.state !== 'inactive') recorder.stop()
      if (cancelRef.current) { setStatus('idle'); setProgress(0); return null }
      let result = await complete
      if (active.format === 'mp4') {
        setProgress(98); result = await transcoder!.transcode(result, { filename: `${projectName || '剪映项目'}.webm`, onProgress: value => setProgress(Math.min(99, value)) })
      }
      setBlob(result); setProgress(100); setStatus('complete'); return result
    } catch (cause) {
      setStatus('error'); setError(cause instanceof Error ? cause.message : '导出失败'); return null
    } finally {
      sourceStream?.getTracks().forEach(track => track.stop()); stream.getTracks().forEach(track => track.stop())
      if (media instanceof HTMLVideoElement) { media.pause(); media.removeAttribute('src'); media.load() }
    }
  }, [duration, getTransform, projectName, renderFrame, settings, source, transcoder])

  const cancel = useCallback(() => { cancelRef.current = true }, [])
  const download = useCallback(() => {
    if (!blob) return
    const url = URL.createObjectURL(blob); objectUrlRef.current = url
    const link = document.createElement('a'); link.href = url; link.download = `${projectName || '剪映项目'}.${extension(settings.format)}`; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [blob, projectName, settings.format])

  return { settings, setSettings, progress, status, error, blob, exportVideo, cancel, download }
}
