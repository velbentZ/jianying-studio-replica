import { useCallback, useEffect, useRef, useState } from 'react'
import type { ExportSettings, ExportSource, ExportTransform, VideoExporterOptions } from './types'

const resolutions: Record<string, number> = { '1080p': 1080, '720p': 720, '480p': 480 }
const mimeTypes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']

function mimeFor(format: ExportSettings['format']) {
  if (format === 'mp4') return ''
  return mimeTypes.find(type => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) || 'video/webm'
}

function extension(format: ExportSettings['format']) { return format === 'mp4' ? 'mp4' : 'webm' }
function positiveDuration(value: number | undefined | null) { return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined }

function sourceDimensions(source: ExportSource, media: HTMLVideoElement | HTMLImageElement) {
  const mediaWidth = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth
  const mediaHeight = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight
  return { width: source.width || mediaWidth || 1920, height: source.height || mediaHeight || Math.round((source.width || mediaWidth || 1920) * 9 / 16) }
}

export function useVideoExporter({ source, duration, volume, muted, fadeIn, fadeOut, projectName = '剪映项目', defaultSettings, getTransform, renderFrame, overlays, transcoder }: VideoExporterOptions = {}) {
  const [settings, setSettings] = useState<ExportSettings>({ format: 'webm', resolution: 'source', fps: 30, quality: 'high', ...defaultSettings })
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<'idle' | 'exporting' | 'complete' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const cancelRef = useRef(false)
  const objectUrlRef = useRef<string | null>(null)

  const reset = useCallback(() => {
    cancelRef.current = true
    if (objectUrlRef.current) { URL.revokeObjectURL(objectUrlRef.current); objectUrlRef.current = null }
    setProgress(0); setError(null); setBlob(null); setStatus('idle')
  }, [])

  useEffect(() => {
    reset()
    return () => { if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current) }
  }, [reset, source?.src, source?.duration])

  const exportVideo = useCallback(async (override?: Partial<ExportSettings>) => {
    const active = { ...settings, ...override }
    setSettings(active); setProgress(0); setError(null); setBlob(null); cancelRef.current = false
    if (!source?.src) { setStatus('error'); setError('请先导入视频或图片素材，再开始导出。'); return null }
    if (active.format === 'mp4' && typeof transcoder?.transcode !== 'function') { setStatus('error'); setError('当前环境没有加载 MP4 转码器。请选择 WebM，或在桌面版注入 ffmpeg.wasm。'); return null }
    if (typeof MediaRecorder === 'undefined') { setStatus('error'); setError('当前浏览器不支持 MediaRecorder。'); return null }
    setStatus('exporting')
    const sourceKind = source.type === 'image' ? 'image' : 'video'
    const canvas = document.createElement('canvas')
    let media: HTMLVideoElement | HTMLImageElement | null = null
    let sourceStream: MediaStream | null = null
    let stream: MediaStream | null = null
    let audioContext: AudioContext | null = null
    let audioGain: GainNode | null = null
    try {
      if (sourceKind === 'video') {
        const video = document.createElement('video'); video.src = source.src; video.muted = true; video.playsInline = true; video.crossOrigin = 'anonymous'; video.preload = 'auto'; media = video
        await new Promise<void>((resolve, reject) => { video.onloadedmetadata = () => resolve(); video.onerror = () => reject(new Error('无法加载视频素材')); video.load() })
        // Metadata alone can still leave the first decoded frame unavailable;
        // wait for loadeddata so the initial canvas paint contains real pixels.
        if (typeof video.readyState === 'number' && video.readyState < 2) await new Promise<void>((resolve, reject) => { video.onloadeddata = () => resolve(); video.onerror = () => reject(new Error('无法读取视频首帧')) })
      } else {
        const image = new Image(); image.crossOrigin = 'anonymous'; image.src = source.src; media = image
        await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('无法加载图片素材')) })
      }
      const mediaDuration = media instanceof HTMLVideoElement ? positiveDuration(media.duration) : undefined
      const sourceDuration = positiveDuration(source.duration)
      const requestedDuration = positiveDuration(duration)
      // Loaded video metadata is authoritative, preventing a timeline fallback
      // (for example 20s) from recording black frames after a 5s source ends.
      const total = sourceKind === 'video' ? (mediaDuration || sourceDuration || requestedDuration) : (sourceDuration || requestedDuration || mediaDuration || 5)
      if (!total) throw new Error('无法确定素材时长，请重新导入素材后再试。')
      const dimensions = sourceDimensions(source, media)
      const targetHeight = active.resolution === 'source' ? dimensions.height : resolutions[active.resolution]
      const targetWidth = active.resolution === 'source' ? dimensions.width : Math.round(targetHeight * dimensions.width / dimensions.height / 2) * 2
      canvas.width = targetWidth; canvas.height = targetHeight
      const context = canvas.getContext('2d'); if (!context) throw new Error('无法创建导出画布。')
      stream = canvas.captureStream(active.fps)
      if (media instanceof HTMLVideoElement) {
        media.currentTime = 0
        await media.play().catch(() => undefined)
        // Start muted to satisfy autoplay policy, then unmute before capture.
        // Capturing a muted element can produce an omitted/silent source track;
        // the exported track is muted/attenuated by the GainNode below.
        media.muted = false
        sourceStream = typeof media.captureStream === 'function' ? media.captureStream() : null
        const audioTracks = sourceStream?.getAudioTracks() || []
        if (audioTracks.length) {
          // Keep the original audio track as a fallback on browsers without
          // AudioContext/MediaStreamAudioSourceNode support.
          try {
            if (typeof AudioContext !== 'undefined') {
              audioContext = new AudioContext()
              const input = audioContext.createMediaStreamSource(new MediaStream(audioTracks))
              audioGain = audioContext.createGain()
              input.connect(audioGain)
              const destination = audioContext.createMediaStreamDestination()
              audioGain.connect(destination)
              destination.stream.getAudioTracks().forEach(track => stream?.addTrack(track))
              await audioContext.resume()
            } else {
              audioTracks.forEach(track => stream?.addTrack(track))
            }
          } catch {
            audioContext?.close().catch(() => undefined)
            audioContext = null; audioGain = null
            audioTracks.forEach(track => stream?.addTrack(track))
          }
        }
      }
      const chunks: Blob[] = []
      const recorder = new MediaRecorder(stream, { mimeType: mimeFor('webm'), videoBitsPerSecond: active.quality === 'high' ? 8_000_000 : active.quality === 'medium' ? 4_000_000 : 2_000_000 })
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      const complete = new Promise<Blob>((resolve, reject) => { recorder.onerror = () => reject(new Error('视频录制失败')); recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' })) })
      let frame = 0
      const paint = (time: number) => {
        context.fillStyle = '#111318'; context.fillRect(0, 0, canvas.width, canvas.height); context.filter = source.filter || 'none'
        if (audioGain && audioContext) {
          const outputVolume = Math.max(0, Math.min(100, volume ?? source.volume ?? 100)) / 100
          const outputMuted = muted ?? source.muted ?? false
          const outputFadeIn = Math.max(0, fadeIn ?? source.fadeIn ?? 0)
          const outputFadeOut = Math.max(0, fadeOut ?? source.fadeOut ?? 0)
          const inGain = outputFadeIn > 0 ? Math.min(1, time / outputFadeIn) : 1
          const outGain = outputFadeOut > 0 ? Math.min(1, Math.max(0, (total - time) / outputFadeOut)) : 1
          audioGain.gain.setValueAtTime(outputMuted ? 0 : outputVolume * inGain * outGain, audioContext.currentTime)
        }
        if (media) {
          if (media instanceof HTMLVideoElement) { const videoDuration = positiveDuration(media.duration) || total; media.currentTime = Math.min(time, Math.max(0, videoDuration - 0.001)) }
          const mediaWidth = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth
          const mediaHeight = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight
          if (mediaWidth && mediaHeight) {
            const fitScale = Math.min(canvas.width / mediaWidth, canvas.height / mediaHeight); const drawWidth = mediaWidth * fitScale; const drawHeight = mediaHeight * fitScale
            const transform: ExportTransform = getTransform?.(time) || {}; const positionX = transform.x ?? 0; const positionY = transform.y ?? 0; const userScale = Math.max(0.01, (transform.scale ?? 100) / 100); const rotation = ((transform.rotation ?? 0) * Math.PI) / 180; const opacity = Math.max(0, Math.min(100, transform.opacity ?? 100)) / 100
            context.save(); context.globalAlpha = opacity; context.translate(canvas.width / 2 + positionX, canvas.height / 2 + positionY); context.rotate(rotation); context.scale(userScale, userScale); context.drawImage(media, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight); context.restore()
          }
        }
        context.filter = 'none'
        const frameContext = { context, time, duration: total, frame, width: canvas.width, height: canvas.height, source: media }
        renderFrame?.(frameContext)
        overlays?.forEach(overlay => { if (time >= (overlay.start ?? 0) && time <= (overlay.end ?? total)) overlay.render(frameContext) })
        frame += 1
      }
      paint(0)
      recorder.start(250)
      const startedAt = performance.now()
      await new Promise<void>((resolve, reject) => {
        const draw = (now: number) => {
          try { const elapsed = Math.max(0, (now - startedAt) / 1000); if (cancelRef.current) { resolve(); return }; if (elapsed >= total) { paint(total); resolve(); return }; paint(elapsed); setProgress(Math.min(99, Math.round(elapsed / total * 100))); requestAnimationFrame(draw) } catch (cause) { reject(cause) }
        }
        requestAnimationFrame(draw)
      })
      if (recorder.state !== 'inactive') recorder.stop()
      if (cancelRef.current) { setStatus('idle'); setProgress(0); return null }
      let result = await complete
      if (active.format === 'mp4') { setProgress(98); result = await transcoder!.transcode(result, { filename: `${projectName || '剪映项目'}.webm`, onProgress: value => setProgress(Math.min(99, value)) }) }
      setBlob(result); setProgress(100); setStatus('complete'); return result
    } catch (cause) { setStatus('error'); setError(cause instanceof Error ? cause.message : '导出失败'); return null }
    finally { sourceStream?.getTracks().forEach(track => track.stop()); stream?.getTracks().forEach(track => track.stop()); void audioContext?.close(); if (media instanceof HTMLVideoElement) { media.pause(); media.removeAttribute('src'); media.load() } }
  }, [duration, fadeIn, fadeOut, getTransform, muted, overlays, projectName, renderFrame, settings, source, transcoder, volume])

  const cancel = useCallback(() => { cancelRef.current = true }, [])
  const download = useCallback(() => { if (!blob) return; const url = URL.createObjectURL(blob); objectUrlRef.current = url; const link = document.createElement('a'); link.href = url; link.download = `${projectName || '剪映项目'}.${extension(settings.format)}`; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000) }, [blob, projectName, settings.format])
  return { settings, setSettings, progress, status, error, blob, exportVideo, cancel, download, reset }
}
