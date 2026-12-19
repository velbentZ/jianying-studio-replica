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

export function useVideoExporter({ source, duration, volume, muted, speed, fadeIn, fadeOut, projectName = '剪映项目', defaultSettings, getTransform, renderFrame, overlays, transcoder }: VideoExporterOptions = {}) {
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
    let audioDestination: MediaStreamAudioDestinationNode | null = null
    const audioGains: GainNode[] = []
    let videoGain: GainNode | null = null
    let musicGain: GainNode | null = null
    let music: HTMLAudioElement | null = null
    let musicStream: MediaStream | null = null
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
      const outputSpeed = Math.max(0.1, Math.min(4, Number(speed ?? source.speed ?? 1) || 1))
      const outputVolume = Math.max(0, Math.min(200, Number(volume ?? source.volume ?? 100))) / 100
      const outputMuted = Boolean(muted ?? source.muted ?? false)
      const outputFadeIn = Math.max(0, Number(fadeIn ?? source.fadeIn ?? 0) || 0)
      const outputFadeOut = Math.max(0, Number(fadeOut ?? source.fadeOut ?? 0) || 0)
      // Loaded video metadata is authoritative, preventing a timeline fallback
      // (for example 20s) from recording black frames after a 5s source ends.
      const baseDuration = sourceKind === 'video' ? (mediaDuration || sourceDuration || requestedDuration) : (sourceDuration || requestedDuration || mediaDuration || 5)
      const rawTotal = Math.max(baseDuration || 0, positiveDuration(source.audioDuration) || 0)
      if (!rawTotal) throw new Error('无法确定素材时长，请重新导入素材后再试。')
      const total = sourceKind === 'video' ? rawTotal / outputSpeed : rawTotal
      const dimensions = sourceDimensions(source, media)
      const targetHeight = active.resolution === 'source' ? dimensions.height : resolutions[active.resolution]
      const targetWidth = active.resolution === 'source' ? dimensions.width : Math.round(targetHeight * dimensions.width / dimensions.height / 2) * 2
      canvas.width = targetWidth; canvas.height = targetHeight
      const context = canvas.getContext('2d'); if (!context) throw new Error('无法创建导出画布。')
      stream = canvas.captureStream(active.fps)
      const addAudioStream = async (audioStream: MediaStream, initialGain: number, role: 'video' | 'music') => {
        const tracks = audioStream.getAudioTracks()
        if (!tracks.length || !stream) return
        try {
          if (typeof AudioContext !== 'undefined') {
            audioContext ||= new AudioContext()
            audioDestination ||= audioContext.createMediaStreamDestination()
            const input = audioContext.createMediaStreamSource(new MediaStream(tracks))
            const gain = audioContext.createGain()
            gain.gain.setValueAtTime(initialGain, audioContext.currentTime)
            input.connect(gain); gain.connect(audioDestination); audioGains.push(gain)
            if (role === 'video') videoGain = gain; else musicGain = gain
            if (audioContext.state === 'suspended') await Promise.race([audioContext.resume().catch(() => undefined), new Promise<void>(resolve => window.setTimeout(resolve, 300))])
            return
          }
        } catch { /* fall back to raw tracks below */ }
        tracks.forEach(track => stream?.addTrack(track))
      }
      if (media instanceof HTMLVideoElement) {
        media.currentTime = 0
        media.playbackRate = outputSpeed
        await media.play().catch(() => undefined)
        if (cancelRef.current) { setStatus('idle'); setProgress(0); return null }
        if (!outputMuted) {
          // Start muted to satisfy autoplay policy, then unmute before capture.
          // Capturing a muted element can produce an omitted/silent source track;
          // the exported track is attenuated by the GainNode below when AudioContext is running.
          media.muted = false
          sourceStream = typeof media.captureStream === 'function' ? media.captureStream() : null
          await addAudioStream(sourceStream || new MediaStream(), outputVolume, 'video')
        }
      }
      if (source.audioSrc && stream) {
        music = new Audio(source.audioSrc); music.crossOrigin = 'anonymous'; music.preload = 'auto'; music.loop = true; music.muted = false
        await new Promise<void>(resolve => {
          let settled = false
          const finish = () => { if (settled) return; settled = true; resolve() }
          music!.onloadedmetadata = finish
          music!.onerror = finish
          window.setTimeout(finish, 1200)
          music!.load()
        })
        music.playbackRate = Math.max(0.1, Math.min(4, Number(source.audioSpeed ?? 1) || 1))
        music.currentTime = 0
        await music.play().catch(() => undefined)
        musicStream = typeof music.captureStream === 'function' ? music.captureStream() : null
        if (musicStream) await addAudioStream(musicStream, source.audioMuted ? 0 : Math.max(0, Math.min(200, Number(source.audioVolume ?? 100))) / 100, 'music')
      }
      const destination = audioDestination as MediaStreamAudioDestinationNode | null
      if (destination && stream) destination.stream.getAudioTracks().forEach((track: MediaStreamTrack) => stream?.addTrack(track))
      if (cancelRef.current) { setStatus('idle'); setProgress(0); return null }
      const chunks: Blob[] = []
      const recorder = new MediaRecorder(stream, { mimeType: mimeFor('webm'), videoBitsPerSecond: active.quality === 'high' ? 8_000_000 : active.quality === 'medium' ? 4_000_000 : 2_000_000 })
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      const complete = new Promise<Blob>((resolve, reject) => { recorder.onerror = () => reject(new Error('视频录制失败')); recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' })) })
      let frame = 0
      const paint = (time: number) => {
        context.fillStyle = '#111318'; context.fillRect(0, 0, canvas.width, canvas.height); context.filter = source.filter || 'none'
        if (audioGains.length && audioContext) {
          const inGain = outputFadeIn > 0 ? Math.min(1, time / outputFadeIn) : 1
          const outGain = outputFadeOut > 0 ? Math.min(1, Math.max(0, (total - time) / outputFadeOut)) : 1
          videoGain?.gain.setValueAtTime(outputMuted ? 0 : outputVolume * inGain * outGain, audioContext.currentTime)
          if (musicGain) {
            const musicMuted = Boolean(source.audioMuted)
            const musicVolume = Math.max(0, Math.min(200, Number(source.audioVolume ?? 100))) / 100
            const musicIn = Math.max(0, Number(source.audioFadeIn ?? 0) || 0)
            const musicOut = Math.max(0, Number(source.audioFadeOut ?? 0) || 0)
            const musicInGain = musicIn > 0 ? Math.min(1, time / musicIn) : 1
            const musicOutGain = musicOut > 0 ? Math.min(1, Math.max(0, (total - time) / musicOut)) : 1
            musicGain.gain.setValueAtTime(musicMuted ? 0 : musicVolume * musicInGain * musicOutGain, audioContext.currentTime)
          }
        }
        if (media) {
          if (media instanceof HTMLVideoElement) {
            const videoDuration = positiveDuration(media.duration) || rawTotal
            const targetTime = Math.min(time * outputSpeed, Math.max(0, videoDuration - 0.001))
            if (media.paused || Math.abs(media.currentTime - targetTime) > 0.15) media.currentTime = targetTime
          }
          const mediaWidth = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth
          const mediaHeight = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight
          if (mediaWidth && mediaHeight) {
            const fitScale = Math.min(canvas.width / mediaWidth, canvas.height / mediaHeight); const drawWidth = mediaWidth * fitScale; const drawHeight = mediaHeight * fitScale
            const transform: ExportTransform = getTransform?.(time) || {}; const positionX = (transform.x ?? 0) + (transform.translateX ?? 0) * canvas.width; const positionY = (transform.y ?? 0) + (transform.translateY ?? 0) * canvas.height; const userScale = Math.max(0.01, (transform.scale ?? 100) / 100 * (transform.scaleMultiplier ?? 1)); const rotation = ((transform.rotation ?? 0) + (transform.rotationOffset ?? 0)) * Math.PI / 180; const opacity = Math.max(0, Math.min(100, transform.opacity ?? 100)) / 100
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
      const frameIntervalMs = Math.max(16, Math.round(1000 / Math.max(1, active.fps)))
      await new Promise<void>((resolve, reject) => {
        let rafId = 0
        let timerId = 0
        const scheduleNext = () => {
          if (typeof document !== 'undefined' && document.hidden) {
            timerId = window.setTimeout(() => draw(performance.now()), frameIntervalMs)
          } else {
            rafId = requestAnimationFrame(draw)
          }
        }
        const draw = (now: number) => {
          try {
            const elapsed = Math.max(0, (now - startedAt) / 1000)
            if (cancelRef.current) { cancelAnimationFrame(rafId); window.clearTimeout(timerId); resolve(); return }
            if (elapsed >= total) { paint(total); cancelAnimationFrame(rafId); window.clearTimeout(timerId); resolve(); return }
            paint(elapsed)
            setProgress(Math.min(99, Math.round(elapsed / total * 100)))
            scheduleNext()
          } catch (cause) {
            cancelAnimationFrame(rafId); window.clearTimeout(timerId); reject(cause)
          }
        }
        scheduleNext()
      })
      if (recorder.state !== 'inactive') recorder.stop()
      if (cancelRef.current) { setStatus('idle'); setProgress(0); return null }
      let result = await complete
      if (active.format === 'mp4') { setProgress(98); result = await transcoder!.transcode(result, { filename: `${projectName || '剪映项目'}.webm`, onProgress: value => setProgress(Math.min(99, value)) }) }
      setBlob(result); setProgress(100); setStatus('complete'); return result
    } catch (cause) { setStatus('error'); setError(cause instanceof Error ? cause.message : '导出失败'); return null }
    finally { sourceStream?.getTracks().forEach(track => track.stop()); musicStream?.getTracks().forEach(track => track.stop()); stream?.getTracks().forEach(track => track.stop()); music?.pause(); music?.removeAttribute('src'); music?.load(); const contextToClose = audioContext as AudioContext | null; void contextToClose?.close(); if (media instanceof HTMLVideoElement) { media.pause(); media.removeAttribute('src'); media.load() } }
  }, [duration, fadeIn, fadeOut, getTransform, muted, overlays, projectName, renderFrame, settings, source, speed, transcoder, volume])

  const cancel = useCallback(() => { cancelRef.current = true }, [])
  const download = useCallback(() => { if (!blob) return; const url = URL.createObjectURL(blob); objectUrlRef.current = url; const link = document.createElement('a'); link.href = url; link.download = `${projectName || '剪映项目'}.${extension(settings.format)}`; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000) }, [blob, projectName, settings.format])
  return { settings, setSettings, progress, status, error, blob, exportVideo, cancel, download, reset }
}
