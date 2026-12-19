import { useEffect, useMemo, useRef, useState } from 'react'
import { MediaLibrary } from './features/media'
import type { MediaItem } from './features/media/media.types'
import { PreviewCanvas } from './features/preview'
import { Timeline } from './features/timeline'
import type { TimelineClip, TimelineTrack } from './features/timeline/types'
import { InspectorPanel } from './features/inspector'
import type { InspectorPatch, InspectorState } from './features/inspector/types'
import { CaptionEditor } from './features/captions'
import type { CaptionCue } from './features/captions'
import { EffectBrowser, effectToCss } from './features/effects'
import type { EffectState } from './features/effects'
import { KeyframeEditor, evaluateAt } from './features/keyframes'
import type { KeyframeTrack } from './features/keyframes'
import { ExportDialog } from './features/export'
import { AudioWaveform } from './features/audio'
import type { AudioMixState } from './features/audio'
import { TransitionBrowser, MaskEditor, maskToCss, transitionProgress, transitionToCss } from './features/transitions'
import type { MaskState, TransitionState } from './features/transitions'
import { StickerLibrary, getSticker, stickerToCss } from './features/stickers'
import type { StickerState } from './features/stickers'
import { ColorGradingPanel, colorGradeToCss, defaultColorGrade } from './features/color-grading'
import type { ColorGradeState } from './features/color-grading'
import { TextAnimationPanel, defaultTextAnimation, textAnimationCharacterStyle, textAnimationStyle, textAnimationText } from './features/text-animation'
import type { TextAnimationState } from './features/text-animation'
import { createCommandHistory, exportProject, importProject, useCommandHistory, useEditorShortcuts, useProjectPersistence } from './features/commands'
import { EditorTopBar, ToolRail } from './features/ui'
import type { ToolId } from './features/ui'

type Project = {
  projectName: string
  currentTime: number
  selectedClipId: string | null
  tracks: TimelineTrack[]
  captions: CaptionCue[]
  effect: EffectState
  keyframes: KeyframeTrack[]
  audio: AudioMixState
  transition: TransitionState
  mask: MaskState
  sticker: StickerState
  colorGrade: ColorGradeState
  textAnimation: TextAnimationState
  inspector?: InspectorState
  clipInspectors?: Record<string, InspectorState>
}

type PersistedMedia = Omit<MediaItem, 'file' | 'url' | 'thumbnailUrl'> & {
  data: string
  thumbnailUrl?: string
}

const MEDIA_STORAGE_KEY = 'jianying-studio-media'
const MEDIA_MAX_ITEM_BYTES = 2 * 1024 * 1024
const MEDIA_MAX_TOTAL_BYTES = 4 * 1024 * 1024

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error || new Error('无法读取媒体文件'))
    reader.readAsDataURL(file)
  })
}

function dataUrlToFile(dataUrl: string, name: string, mimeType: string): File | null {
  try {
    const comma = dataUrl.indexOf(',')
    if (comma < 0) return null
    const binary = atob(dataUrl.slice(comma + 1))
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
    return new File([bytes], name, { type: mimeType, lastModified: Date.now() })
  } catch { return null }
}

const initialTracks: TimelineTrack[] = [
  { id: 'video-1', name: '视频 1', kind: 'video', clips: [], visible: true },
  { id: 'audio-1', name: '音频 1', kind: 'audio', clips: [], visible: true },
  { id: 'text-1', name: '文本 1', kind: 'text', clips: [{ id: 'title-1', name: '标题文本', start: 0, duration: 4, color: '#86633c' }], visible: true },
]

const initialKeyframes: KeyframeTrack[] = [
  { property: 'x', label: '位置 X', unit: 'px', keyframes: [] },
  { property: 'y', label: '位置 Y', unit: 'px', keyframes: [] },
  { property: 'scale', label: '缩放', unit: '%', min: 1, max: 800, keyframes: [] },
  { property: 'rotation', label: '旋转', unit: '°', min: -180, max: 180, keyframes: [] },
  { property: 'opacity', label: '不透明度', unit: '%', min: 0, max: 100, keyframes: [] },
]

const history = createCommandHistory<Project>({ projectName: '未命名项目', currentTime: 0, selectedClipId: null, tracks: initialTracks, captions: [], effect: { effectId: null, intensity: 80, enabled: true }, keyframes: initialKeyframes, audio: { volume: 100, muted: false, speed: 1, fadeIn: 0, fadeOut: 0 }, transition: { transitionId: null, duration: 0.5, easing: 'ease-in-out', enabled: true }, mask: { type: 'none', feather: 0, expansion: 0, x: 0, y: 0, rotation: 0, invert: false }, sticker: { stickerId: null, x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, enabled: true }, colorGrade: defaultColorGrade, textAnimation: defaultTextAnimation })

function App() {
  const { state, canUndo, canRedo, undo, redo, setState } = useCommandHistory(history)
  useEditorShortcuts(history)
  useProjectPersistence(history, 'jianying-studio-project')
  const [activeTool, setActiveTool] = useState<ToolId>('media')
  const [media, setMedia] = useState<MediaItem[]>([])
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null)
  const [mediaPersistenceStatus, setMediaPersistenceStatus] = useState('')
  const [mediaReady, setMediaReady] = useState(false)
  const selectedMediaIdRef = useRef<string | null>(null)
  const mediaHydrated = useRef(false)
  const mediaRestoreWarning = useRef(false)
  const [inspector, setInspector] = useState<InspectorState | undefined>()
  const [exportOpen, setExportOpen] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const bgmAudioRef = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    if (typeof window === 'undefined' || mediaHydrated.current) return
    mediaHydrated.current = true
    try {
      const raw = window.localStorage.getItem(MEDIA_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { items?: PersistedMedia[]; selectedId?: string | null }
        const restored = (parsed.items || []).flatMap((record) => {
          const file = dataUrlToFile(record.data, record.name, record.mimeType)
          if (!file) return []
          const url = URL.createObjectURL(file)
          return [{ ...record, file, url, thumbnailUrl: record.thumbnailUrl || (record.kind === 'image' ? url : undefined) }]
        })
        setMedia(restored)
        selectedMediaIdRef.current = parsed.selectedId || null
        const selected = restored.find(item => item.id === parsed.selectedId)
        if (selected) setSelectedMedia(selected)
        if (parsed.items && restored.length < parsed.items.length) { mediaRestoreWarning.current = true; setMediaPersistenceStatus('部分素材无法恢复，原文件可能已损坏。') }
      }
    } catch {
      setMediaPersistenceStatus('媒体恢复失败，请重新导入素材。')
    } finally {
      setMediaReady(true)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || !mediaReady) return
    let cancelled = false
    const persist = async () => {
      const records: PersistedMedia[] = []
      let skipped = 0
      let total = 0
      for (const item of media) {
        if (item.size > MEDIA_MAX_ITEM_BYTES || total + item.size > MEDIA_MAX_TOTAL_BYTES) { skipped += 1; continue }
        try {
          const data = await fileToDataUrl(item.file)
          if (!data || data.length > MEDIA_MAX_ITEM_BYTES * 1.4 || total + item.size > MEDIA_MAX_TOTAL_BYTES) { skipped += 1; continue }
          records.push({ id: item.id, name: item.name, kind: item.kind, size: item.size, mimeType: item.mimeType, duration: item.duration, width: item.width, height: item.height, createdAt: item.createdAt, data, thumbnailUrl: item.kind === 'image' ? data : item.thumbnailUrl })
          total += item.size
        } catch { skipped += 1 }
      }
      if (cancelled) return
      try {
        window.localStorage.setItem(MEDIA_STORAGE_KEY, JSON.stringify({ version: 1, selectedId: selectedMediaIdRef.current, items: records }))
        if (skipped) setMediaPersistenceStatus(`${skipped} 个媒体文件超过本地保存限制，刷新后需重新导入。`)
        else if (!mediaRestoreWarning.current) setMediaPersistenceStatus('')
      } catch {
        setMediaPersistenceStatus('媒体文件过大，未能保存到本地；刷新后需重新导入。')
      }
    }
    void persist()
    return () => { cancelled = true }
  }, [media, mediaReady, selectedMedia?.id])

  const exportProjectFile = () => {
    const current = history.getSnapshot()
    const blob = new Blob([exportProject(current)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${current.projectName || 'jianying-project'}.json`; link.click(); URL.revokeObjectURL(url)
  }
  const createNewProject = () => {
    setIsPlaying(false); setMedia([]); selectedMediaIdRef.current = null; setSelectedMedia(null); setInspector(undefined)
    history.replaceState({ projectName: '未命名项目', currentTime: 0, selectedClipId: null, tracks: initialTracks, captions: [], effect: { effectId: null, intensity: 80, enabled: true }, keyframes: initialKeyframes, audio: { volume: 100, muted: false, speed: 1, fadeIn: 0, fadeOut: 0 }, transition: { transitionId: null, duration: 0.5, easing: 'ease-in-out', enabled: true }, mask: { type: 'none', feather: 0, expansion: 0, x: 0, y: 0, rotation: 0, invert: false }, sticker: { stickerId: null, x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, enabled: true }, colorGrade: defaultColorGrade, textAnimation: defaultTextAnimation })
  }
  const openHelp = () => window.open('https://www.capcut.cn/', '_blank', 'noopener,noreferrer')
  useEffect(() => window.jianyingDesktop?.onMenuAction?.((action, payload) => {
    if (action === 'export') setExportOpen(true)
    if (action === 'save-project') exportProjectFile()
    if (action === 'undo') history.undo()
    if (action === 'redo') history.redo()
    if (action === 'help') openHelp()
    if (action === 'open-project' && payload?.data) {
      try {
        const loaded = importProject<Project>(payload.data)
        history.replaceState(loaded)
        setInspector(loaded.inspector)
        setMedia([])
        selectedMediaIdRef.current = null
        setSelectedMedia(null)
      } catch (error) {
        window.alert(error instanceof Error ? error.message : '无法打开项目文件')
      }
    }
    if (action === 'new-project') createNewProject()
  }), [])
  const duration = useMemo(() => Math.max(0, ...state.tracks.flatMap(track => track.clips.map(clip => Number.isFinite(clip.start + clip.duration) ? clip.start + clip.duration : 0))), [state.tracks])
  const selectedClip = state.tracks.flatMap(track => track.clips).find(clip => clip.id === state.selectedClipId)
  const inspectorState = state.inspector || inspector
  const videoTrack = state.tracks.find(track => track.kind === 'video')
  const audioTrack = state.tracks.find(track => track.kind === 'audio')
  const videoClip = videoTrack?.clips.find(clip => media.some(item => item.name === clip.name && item.kind !== 'audio')) || videoTrack?.clips[0]
  const videoTrackMedia = videoTrack?.clips.map(clip => media.find(item => item.name === clip.name && item.kind !== 'audio')).find(Boolean)
  const visualMedia = (selectedMedia && selectedMedia.kind !== 'audio') ? selectedMedia : (videoTrackMedia || null)
  const audioClip = audioTrack?.clips.find(clip => media.some(item => item.name === clip.name && item.kind === 'audio'))
  const audioMedia = audioClip ? media.find(item => item.name === audioClip.name && item.kind === 'audio') : (selectedMedia?.kind === 'audio' ? selectedMedia : undefined)
  const textTrack = state.tracks.find(track => track.kind === 'text')
  const videoTrackVisible = videoTrack?.visible !== false
  const textTrackVisible = textTrack?.visible !== false
  const keyframedProperties = useMemo(() => new Set(state.keyframes.filter(track => track.keyframes.length > 0).map(track => track.property)), [state.keyframes])
  const transformAt = (time: number) => {
    const keyframe = evaluateAt(state.keyframes, time)
    return {
      x: keyframedProperties.has('x') ? keyframe.x : (inspectorState?.transform.x ?? keyframe.x),
      y: keyframedProperties.has('y') ? keyframe.y : (inspectorState?.transform.y ?? keyframe.y),
      scale: keyframedProperties.has('scale') ? keyframe.scale : (inspectorState?.transform.scale ?? keyframe.scale),
      rotation: keyframedProperties.has('rotation') ? keyframe.rotation : (inspectorState?.transform.rotation ?? keyframe.rotation),
      opacity: keyframedProperties.has('opacity') ? keyframe.opacity : (inspectorState?.transform.opacity ?? keyframe.opacity),
    }
  }
  const previewTransform = transformAt(state.currentTime)
  const maskStyle = maskToCss(state.mask)
  const transitionStyle = transitionToCss(state.transition, state.currentTime)
  const stickerStyle = stickerToCss(state.sticker)
  const activeSticker = state.sticker.enabled && state.sticker.stickerId
    ? (getSticker(state.sticker.stickerId) || (state.sticker.customSticker?.id === state.sticker.stickerId ? state.sticker.customSticker : null))
    : null
  const exportStickerImage = useRef<HTMLImageElement | null>(null)
  useEffect(() => {
    if (!activeSticker || activeSticker.kind === 'emoji') { exportStickerImage.current = null; return }
    const image = new Image(); image.src = activeSticker.content; exportStickerImage.current = image
  }, [activeSticker?.id, activeSticker?.content, activeSticker?.kind])
  const inspectorFilter = useMemo(() => {
    const name = inspectorState?.filter || '原片'
    if (!inspectorState || name === '原片') return ''
    const amount = Math.max(0, Math.min(100, inspectorState.filterIntensity ?? 100)) / 100
    if (amount <= 0.001) return ''
    const filters: Record<string, string> = { 清晰: 'contrast(1.16) saturate(1.08)', 电影: 'contrast(1.2) saturate(.82) sepia(.08)', 复古: 'sepia(.34) saturate(.84) contrast(1.12)', 黑白: 'grayscale(1) contrast(1.15)', 暖阳: 'saturate(1.12) sepia(.16) contrast(1.04)', 冷调: 'saturate(.9) hue-rotate(8deg) contrast(1.08)' }
    const zeroBased = new Set(['sepia', 'grayscale', 'hue-rotate', 'blur', 'invert'])
    return (filters[name] || '').replace(/([a-z-]+)\(([-0-9.]+)([a-z%]*)\)/gi, (match, fn: string, raw: string, unit: string) => {
      const number = Number.parseFloat(raw)
      if (!Number.isFinite(number)) return match
      const scaled = zeroBased.has(fn.toLowerCase()) ? number * amount : 1 + (number - 1) * amount
      return `${fn}(${scaled.toFixed(3)}${unit})`
    })
  }, [inspectorState])
  const videoInspector = videoClip ? state.clipInspectors?.[videoClip.id] : undefined
  const audioInspector = audioClip ? state.clipInspectors?.[audioClip.id] : undefined
  const activeVideoInspector = inspectorState?.type === 'video' ? inspectorState : videoInspector
  const previewVolume = Math.max(0, Math.min(200, ((activeVideoInspector?.volume ?? 100) * state.audio.volume) / 100))
  const previewSpeed = Math.max(0.1, Math.min(4, (activeVideoInspector?.speed ?? 1) * state.audio.speed))
  const videoMuted = state.audio.muted || !!videoTrack?.muted || !!videoClip?.muted || !!activeVideoInspector?.muted
  const bgmVolume = Math.max(0, Math.min(200, ((audioInspector?.volume ?? 100) * state.audio.volume) / 100))
  const bgmMuted = state.audio.muted || !!audioTrack?.muted || !!audioClip?.muted || !!audioInspector?.muted || (inspectorState?.type === 'audio' && !!inspectorState.muted)
  const previewMuted = (videoTrackVisible && visualMedia) ? videoMuted : bgmMuted
  useEffect(() => { if (exportOpen) setIsPlaying(false) }, [exportOpen])
  useEffect(() => {
    const bgm = bgmAudioRef.current
    if (!bgm || !audioMedia?.url) return
    const clipStart = audioClip?.start ?? 0
    const clipDur = audioClip?.duration ?? (typeof audioMedia.duration === 'number' && Number.isFinite(audioMedia.duration) ? audioMedia.duration : 0)
    const localTime = state.currentTime - clipStart
    const fadeIn = Math.max(0, state.audio.fadeIn || 0)
    const fadeOut = Math.max(0, state.audio.fadeOut || 0)
    const inGain = fadeIn > 0 ? Math.min(1, Math.max(0, localTime) / fadeIn) : 1
    const outGain = fadeOut > 0 && clipDur > 0 ? Math.min(1, Math.max(0, (clipDur - localTime) / fadeOut)) : 1
    bgm.muted = bgmMuted
    bgm.volume = Math.max(0, Math.min(1, (bgmVolume / 100) * inGain * outGain))
    bgm.playbackRate = Math.max(0.1, Math.min(4, Number(state.audio.speed) || 1))
    const inRange = localTime >= 0 && (clipDur <= 0 || localTime < clipDur)
    if (!isPlaying || !inRange) {
      if (!bgm.paused) bgm.pause()
      if (!isPlaying && localTime >= 0 && (!Number.isFinite(bgm.duration) || localTime <= bgm.duration) && Math.abs(bgm.currentTime - localTime) > 0.08) {
        try { bgm.currentTime = localTime } catch { /* ignore unready seek */ }
      }
      return
    }
    if ((!Number.isFinite(bgm.duration) || localTime < bgm.duration) && Math.abs(bgm.currentTime - localTime) > 0.25) {
      try { bgm.currentTime = localTime } catch { /* ignore unready seek */ }
    }
    if (bgm.paused) void bgm.play().catch(() => undefined)
  }, [audioClip?.duration, audioClip?.start, audioMedia?.duration, audioMedia?.url, bgmMuted, bgmVolume, isPlaying, state.audio.fadeIn, state.audio.fadeOut, state.audio.speed, state.currentTime])
  const colorStyle = colorGradeToCss(state.colorGrade)
  const effectStyle = useMemo(() => {
    const effectCss = effectToCss(state.effect)
    const mergedFilter = [effectCss.filter, colorStyle.filter, inspectorFilter, maskStyle.filter].filter(Boolean).join(' ')
    const transform = [`translate(${previewTransform.x || 0}px, ${previewTransform.y || 0}px) rotate(${previewTransform.rotation || 0}deg) scale(${(previewTransform.scale || 100) / 100})`, maskStyle.transform, transitionStyle.transform].filter(Boolean).join(' ')
    const opacity = (previewTransform.opacity ?? 100) / 100 * Number(transitionStyle.opacity ?? 1)
    return { ...effectCss, ...colorStyle, ...maskStyle, ...transitionStyle, ...(mergedFilter ? { filter: mergedFilter } : {}), transform, opacity }
  }, [state.effect, state.mask, state.colorGrade, state.transition, inspectorFilter, previewTransform.x, previewTransform.y, previewTransform.rotation, previewTransform.scale, previewTransform.opacity, maskStyle, transitionStyle, colorStyle])
  const exportFilter = typeof effectStyle.filter === 'string' ? effectStyle.filter : undefined
  const exportTransformAt = (time: number) => {
    const base = transformAt(time)
    const result: typeof base & { translateX?: number; translateY?: number; scaleMultiplier?: number; rotationOffset?: number } = { ...base }
    const transitionId = state.transition.enabled ? state.transition.transitionId : null
    const progress = transitionProgress(state.transition, time)
    if (transitionId === 'push-left') result.translateX = 1 - progress
    if (transitionId === 'push-up') result.translateY = 1 - progress
    if (transitionId === 'zoom-in') result.scaleMultiplier = .72 + progress * .28
    if (transitionId === 'zoom-out') result.scaleMultiplier = 1.28 - progress * .28
    if (transitionId === 'spin') { result.rotationOffset = (1 - progress) * 180; result.scaleMultiplier = .85 + progress * .15 }
    if (transitionId === 'fade' || transitionId === 'cross-dissolve') result.opacity = (result.opacity ?? 100) * progress
    return result
  }
  const renderExportFrame = ({ context, time, width, height }: { context: CanvasRenderingContext2D; time: number; width: number; height: number }) => {
    const active = textTrackVisible ? state.captions.filter(cue => time >= cue.start && time <= cue.end) : []
    const titleClip = textTrackVisible ? textTrack?.clips.find(clip => time >= clip.start && time <= clip.start + clip.duration) : undefined
    const textValue = textTrackVisible ? (active.map(cue => cue.text).join(' ') || (inspectorState?.type === 'text' ? inspectorState.text?.content : titleClip?.name) || '') : ''
    const textStart = active[0]?.start ?? titleClip?.start ?? 0
    const textElapsed = Math.max(0, time - textStart)
    const animatedText = textAnimationText(textValue, state.textAnimation, textElapsed).text
    const transition = transitionToCss(state.transition, time)
    context.save()
    if (typeof transition.opacity === 'number') {
      context.globalAlpha = transition.opacity
      context.globalCompositeOperation = 'destination-in'
      context.fillStyle = '#fff'
      context.fillRect(0, 0, width, height)
      context.globalCompositeOperation = 'source-over'
      context.globalAlpha = 1
    } else if (state.transition.enabled && (state.transition.transitionId === 'wipe' || state.transition.transitionId === 'radial-wipe')) {
      const p = Math.max(0, Math.min(1, time / Math.max(0.05, state.transition.duration)))
      context.globalCompositeOperation = 'destination-in'
      context.beginPath()
      if (state.transition.transitionId === 'radial-wipe') context.arc(width / 2, height / 2, Math.max(1, p * Math.hypot(width, height) * 0.6), 0, Math.PI * 2)
      else context.rect(0, 0, width * p, height)
      context.fillStyle = '#fff'; context.fill(); context.globalCompositeOperation = 'source-over'; context.globalAlpha = 1
    }
    if (state.mask.type !== 'none') {
      context.save()
      context.globalAlpha = 1
      context.globalCompositeOperation = state.mask.invert ? 'destination-out' : 'destination-in'
      context.beginPath()
      const cx = width * (0.5 + state.mask.x / 100)
      const cy = height * (0.5 + state.mask.y / 100)
      if (state.mask.type === 'ellipse' || state.mask.type === 'radial') {
        context.ellipse(cx, cy, Math.max(1, width * (0.5 + state.mask.expansion / 100)), Math.max(1, height * (0.5 + state.mask.expansion / 100)), state.mask.rotation * Math.PI / 180, 0, Math.PI * 2)
      } else if (state.mask.type === 'linear') {
        const split = Math.max(0, Math.min(height, cy + height * (state.mask.expansion / 200)))
        context.translate(cx, cy); context.rotate(state.mask.rotation * Math.PI / 180); context.rect(-width, -height, width * 2, split + height - cy)
      } else {
        const sizeW = Math.max(2, width * Math.min(1, 0.5 + state.mask.expansion / 100) * 2)
        const sizeH = Math.max(2, height * Math.min(1, 0.5 + state.mask.expansion / 100) * 2)
        context.translate(cx, cy); context.rotate(state.mask.rotation * Math.PI / 180); context.rect(-sizeW / 2, -sizeH / 2, sizeW, sizeH)
      }
      context.fillStyle = '#fff'; context.fill()
      context.restore()
    }
    if (textValue) {
      const textState = inspectorState?.text
      const animation = textAnimationStyle(state.textAnimation, textElapsed)
      context.globalAlpha = typeof animation.opacity === 'number' ? animation.opacity : 1
      context.font = `${textState?.italic ? 'italic ' : ''}${textState?.bold ? '700' : '600'} ${textState?.fontSize || 42}px ${textState?.fontFamily || '-apple-system, BlinkMacSystemFont, sans-serif'}`
      context.textAlign = textState?.align || 'center'; context.textBaseline = 'middle'
      const y = active.length ? height - 90 : height / 2
      const metrics = context.measureText(animatedText); const boxWidth = Math.min(width - 80, metrics.width + 44); const size = textState?.fontSize || 42
      context.fillStyle = 'rgba(0,0,0,.58)'; context.fillRect((width - boxWidth) / 2, y - size * .66, boxWidth, size * 1.32)
      context.fillStyle = textState?.color || '#fff'
      if (state.textAnimation.preset === 'char-stagger') {
        context.textAlign = 'left'
        let cursor = (width - metrics.width) / 2
        for (const [index, character] of [...animatedText].entries()) {
          const style = textAnimationCharacterStyle(state.textAnimation, textElapsed, index, animatedText.length)
          const localAlpha = typeof style.opacity === 'number' ? style.opacity : 1
          const translateMatch = typeof style.transform === 'string' ? style.transform.match(/translateY\(([-.\d]+)/) : null
          const offset = translateMatch ? Number.parseFloat(translateMatch[1] || '0') : 0
          context.globalAlpha = localAlpha
          context.fillText(character, cursor, y + offset)
          cursor += context.measureText(character).width
        }
      } else {
        context.fillText(animatedText, width / 2, y)
      }
      context.globalAlpha = 1
    }
    if (activeSticker) {
      const x = width / 2 + state.sticker.x; const y = height / 2 + state.sticker.y; const scale = Math.max(.1, state.sticker.scale / 100)
      context.globalAlpha = Math.max(0, Math.min(1, state.sticker.opacity / 100)); context.translate(x, y); context.rotate(state.sticker.rotation * Math.PI / 180); context.scale((state.sticker.flipX ? -1 : 1) * scale, scale)
      context.textAlign = 'center'; context.textBaseline = 'middle'
      if (activeSticker.kind === 'emoji') { context.font = '96px Apple Color Emoji, sans-serif'; context.fillText(activeSticker.content, 0, 0) }
      else if (exportStickerImage.current?.complete && exportStickerImage.current.naturalWidth) context.drawImage(exportStickerImage.current, -48, -48, 96, 96)
    }
    context.restore()
  }


  const update = (patch: Partial<Project>, label = '编辑项目') => setState({ ...history.getSnapshot(), ...patch }, label)
  const updateEphemeral = (patch: Partial<Project>) => setState({ ...history.getSnapshot(), ...patch }, '预览状态', false)
  const selectMedia = (item: MediaItem) => {
    selectedMediaIdRef.current = item.id
    setSelectedMedia(item)
    const existing = state.tracks.flatMap(track => track.clips).find(clip => clip.name === item.name)
    if (existing) {
      const savedInspector = state.clipInspectors?.[existing.id] || { type: item.kind === 'image' ? 'image' : item.kind === 'audio' ? 'audio' : 'video', name: item.name, transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 }, speed: 1, volume: 100, muted: !!existing.muted, filter: '原片', filterIntensity: 100 }
      setInspector(savedInspector)
      update({ selectedClipId: existing.id, inspector: savedInspector }, '选择素材')
      return
    }
    const safeItemDuration = typeof item.duration === 'number' && Number.isFinite(item.duration) && item.duration > 0 ? item.duration : 5
    const clip: TimelineClip = { id: `clip-${item.id}`, name: item.name, start: 0, duration: safeItemDuration, color: item.kind === 'image' ? '#86536d' : '#3a827d', thumbnail: item.thumbnailUrl }
    const nextTracks = state.tracks.map((track, index) => index === 0 && item.kind !== 'audio' ? { ...track, clips: [...track.clips, clip] } : index === 1 && item.kind === 'audio' ? { ...track, clips: [...track.clips, clip] } : track)
    const nextInspector: InspectorState = { type: item.kind === 'image' ? 'image' : item.kind === 'audio' ? 'audio' : 'video', name: item.name, transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 }, speed: 1, volume: 100, muted: false, filter: '原片', filterIntensity: 100 }
    update({ tracks: nextTracks, selectedClipId: clip.id, inspector: nextInspector, clipInspectors: { ...(state.clipInspectors || {}), [clip.id]: nextInspector } })
    setInspector(nextInspector)
  }
  const updateClip = (clip: TimelineClip, track: TimelineTrack) => update({ tracks: state.tracks.map(item => item.id === track.id ? { ...item, clips: item.clips.map(existing => existing.id === clip.id ? clip : existing) } : item) }, '移动片段')
  const toggleTrack = (track: TimelineTrack, property: 'visible' | 'muted' | 'locked') => update({ tracks: state.tracks.map(item => item.id === track.id ? { ...item, [property]: !item[property] } : item) }, '轨道设置')
  const inspectorForKind = (kind: TimelineTrack['kind'], name?: string): InspectorState => ({ type: kind === 'text' ? 'text' : kind === 'audio' ? 'audio' : kind === 'sticker' ? 'sticker' : 'video', name, transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 }, speed: 1, volume: 100, muted: false, filter: '原片', filterIntensity: 100, text: { content: name || '双击编辑文字', fontFamily: '系统字体', fontSize: 48, color: '#ffffff', align: 'center', bold: false, italic: false }, sticker: { emoji: '✨', blendMode: 'normal' } })
  const updateInspector = (_patch: InspectorPatch, next: InspectorState) => {
    setInspector(next)
    const prevSpeed = inspectorState?.speed || 1
    const nextSpeed = Math.max(0.1, Math.min(4, next.speed || 1))
    const nextTracks = state.selectedClipId
      ? state.tracks.map(track => ({
          ...track,
          clips: track.clips.map(clip => {
            if (clip.id !== state.selectedClipId) return clip
            const scaledDuration = next.type === 'video' && Math.abs(nextSpeed - prevSpeed) > 0.001
              ? Math.max(0.1, Number(((clip.duration * prevSpeed) / nextSpeed).toFixed(2)))
              : clip.duration
            return { ...clip, muted: next.muted, duration: scaledDuration }
          }),
        }))
      : state.tracks
    const nextClipInspectors = state.selectedClipId
      ? { ...(state.clipInspectors || {}), [state.selectedClipId]: next }
      : state.clipInspectors
    update({ selectedClipId: state.selectedClipId, inspector: next, tracks: nextTracks, clipInspectors: nextClipInspectors }, '调整属性')
  }
  const togglePreviewMuted = (nextMuted: boolean) => {
    if (nextMuted) {
      update({ audio: { ...state.audio, muted: true } }, '静音')
    } else {
      const nextTracks = state.tracks.map(track => (track.kind === 'video' || track.kind === 'audio') ? { ...track, muted: false, clips: track.clips.map(clip => ({ ...clip, muted: false })) } : track)
      const nextInspector = inspectorState ? { ...inspectorState, muted: false } : undefined
      const nextClipInspectors = state.clipInspectors
        ? Object.fromEntries(Object.entries(state.clipInspectors).map(([id, item]) => [id, { ...item, muted: false }]))
        : undefined
      if (nextInspector) setInspector(nextInspector)
      update({
        audio: { ...state.audio, muted: false },
        tracks: nextTracks,
        inspector: nextInspector,
        clipInspectors: state.selectedClipId && nextInspector ? { ...(nextClipInspectors || {}), [state.selectedClipId]: nextInspector } : nextClipInspectors,
      }, '取消静音')
    }
  }
  const updateCaptions = (captions: CaptionCue[]) => {
    const captionClips: TimelineClip[] = captions.map(cue => ({ id: `caption-${cue.id}`, name: cue.text || '字幕', start: cue.start, duration: Math.max(0.1, cue.end - cue.start), color: '#6d5736' }))
    const tracks = state.tracks.map(track => track.kind === 'text' ? { ...track, clips: [ ...track.clips.filter(clip => !clip.id.startsWith('caption-')), ...captionClips ] } : track)
    update({ captions, tracks }, '编辑字幕')
  }
  const activeCaptions = textTrackVisible ? state.captions.filter(cue => state.currentTime >= cue.start && state.currentTime <= cue.end) : []
  const hasActiveTextAnim = state.textAnimation.enabled && state.textAnimation.preset !== 'none'
  const animatedCaptionText = textTrackVisible
    ? (activeCaptions.map(cue => cue.text).join(' ') || (inspectorState?.type === 'text' ? inspectorState.text?.content || '' : ''))
    : ''
  const previewTextStart = activeCaptions[0]?.start ?? (inspectorState?.type === 'text' ? (selectedClip?.start ?? 0) : 0)
  const previewTextElapsed = Math.max(0, state.currentTime - previewTextStart)
  const panel = activeTool === 'captions' ? <CaptionEditor cues={state.captions} currentTime={state.currentTime} duration={duration} onChange={updateCaptions} onSeek={currentTime => updateEphemeral({ currentTime })} /> : activeTool === 'effects' ? <EffectBrowser value={state.effect} onChange={effect => update({ effect }, '应用特效')} /> : activeTool === 'filters' ? <ColorGradingPanel value={state.colorGrade} onChange={colorGrade => update({ colorGrade }, '调整调色')} /> : activeTool === 'stickers' ? <StickerLibrary value={state.sticker} onChange={sticker => update({ sticker }, '编辑贴纸')} /> : activeTool === 'text' ? <TextAnimationPanel value={state.textAnimation} onChange={textAnimation => update({ textAnimation }, '编辑文本动画')} /> : activeTool === 'transitions' ? <div className="tool-stack"><TransitionBrowser value={state.transition} onChange={transition => update({ transition }, '应用转场')} /><MaskEditor value={state.mask} onChange={mask => update({ mask }, '编辑蒙版')} /></div> : activeTool === 'keyframes' ? <KeyframeEditor tracks={state.keyframes} currentTime={state.currentTime} duration={duration} onChange={keyframes => update({ keyframes }, '编辑关键帧')} onCurrentTimeChange={currentTime => updateEphemeral({ currentTime })} /> : activeTool === 'audio' ? <AudioWaveform src={audioMedia?.url || (selectedMedia?.kind === 'audio' ? selectedMedia.url : undefined)} duration={audioMedia?.duration || selectedMedia?.duration || duration} currentTime={state.currentTime} isPlaying={isPlaying} onPlayingChange={setIsPlaying} value={state.audio} onChange={audio => update({ audio }, '调整混音')} onSeek={currentTime => updateEphemeral({ currentTime })} /> : <><MediaLibrary items={media} onItemsChange={setMedia} onSelect={selectMedia} compact />{mediaPersistenceStatus && <div className="media-persistence-status" role="status">{mediaPersistenceStatus}</div>}</>

  return <main className="studio-shell">
    <EditorTopBar projectName={state.projectName} dirty={state.currentTime > 0 || state.captions.length > 0 || state.effect.effectId !== null} onUndo={canUndo ? undo : undefined} onRedo={canRedo ? redo : undefined} onExport={() => setExportOpen(true)} onNewProject={createNewProject} onSaveProject={exportProjectFile} onHelp={openHelp} onWindowClose={() => window.jianyingDesktop?.windowControl?.('close')} onWindowMinimize={() => window.jianyingDesktop?.windowControl?.('minimize')} onWindowMaximize={() => window.jianyingDesktop?.windowControl?.('maximize')} onProjectNameChange={name => update({ projectName: name }, '重命名项目')} />
    <section className="workspace">
      <ToolRail activeTool={activeTool} onToolChange={setActiveTool} />
      <aside className="left-panel"><div className="panel-tabs"><button className={`panel-tab ${activeTool === 'media' ? 'active' : ''}`} onClick={() => setActiveTool('media')}>本地</button><button className="panel-tab">素材库</button><button className="panel-tab">品牌</button></div><div className="panel-content">{panel}</div></aside>
      <section className="editor-stage"><div className="preview-stack"><PreviewCanvas media={videoTrackVisible && visualMedia ? { id: visualMedia.id, src: visualMedia.url, type: visualMedia.kind === 'image' ? 'image' : 'video', name: visualMedia.name, duration: visualMedia.duration } : null} currentTime={state.currentTime} isPlaying={isPlaying} onPlayingChange={setIsPlaying} onTimeChange={time => updateEphemeral({ currentTime: time })} volume={previewVolume} muted={previewMuted} onMutedChange={togglePreviewMuted} playbackRate={previewSpeed} effectStyle={effectStyle} />{activeCaptions.length > 0 && !hasActiveTextAnim && <div className="live-caption-layer" aria-label="当前字幕">{activeCaptions.map(cue => <span key={cue.id}>{cue.text}</span>)}</div>}{(hasActiveTextAnim || inspectorState?.type === 'text') && animatedCaptionText && <div className="live-text-animation" style={{ ...(hasActiveTextAnim ? textAnimationStyle(state.textAnimation, previewTextElapsed) : {}), color: inspectorState?.text?.color, fontSize: inspectorState?.text?.fontSize, fontFamily: inspectorState?.text?.fontFamily, fontWeight: inspectorState?.text?.bold ? 700 : 400, fontStyle: inspectorState?.text?.italic ? 'italic' : 'normal', textAlign: inspectorState?.text?.align }}>{hasActiveTextAnim && state.textAnimation.preset === 'char-stagger' ? [...animatedCaptionText].map((character, index) => <span key={`${character}-${index}`} style={textAnimationCharacterStyle(state.textAnimation, previewTextElapsed, index, animatedCaptionText.length)}>{character}</span>) : (hasActiveTextAnim ? textAnimationText(animatedCaptionText, state.textAnimation, previewTextElapsed).text : animatedCaptionText)}</div>}{activeSticker && <div className="live-sticker-layer" style={stickerStyle}>{activeSticker.kind === 'emoji' ? activeSticker.content : <img src={activeSticker.content} alt={activeSticker.name} />}</div>}</div></section>
      <aside className="inspector"><InspectorPanel selectedType={inspectorState?.type || (selectedClip ? 'video' : 'video')} value={inspectorState} onChange={updateInspector} onReset={() => { setInspector(undefined); update({ inspector: undefined, clipInspectors: state.selectedClipId ? { ...(state.clipInspectors || {}), [state.selectedClipId]: inspectorForKind(state.tracks.find(t => t.clips.some(c => c.id === state.selectedClipId))?.kind || 'video', selectedClip?.name) } : state.clipInspectors }, '重置属性') }} /></aside>
    </section>
    <section className="timeline-area"><Timeline tracks={state.tracks} duration={duration} currentTime={state.currentTime} selectedClipId={state.selectedClipId} onCurrentTimeChange={time => updateEphemeral({ currentTime: time })} onClipSelect={(clip, track) => { const matchedMedia = media.find(item => item.name === clip.name); if (matchedMedia) { selectedMediaIdRef.current = matchedMedia.id; setSelectedMedia(matchedMedia) } const preserved = state.clipInspectors?.[clip.id] || (clip.id === state.selectedClipId ? inspectorState : undefined); const fallbackKind = matchedMedia?.kind === 'image' ? 'image' : undefined; const nextInspector = preserved || { ...inspectorForKind(track.kind, clip.name), ...(fallbackKind ? { type: fallbackKind } : {}), muted: !!clip.muted }; setInspector(nextInspector); update({ selectedClipId: clip.id, inspector: nextInspector, clipInspectors: { ...(state.clipInspectors || {}), [clip.id]: nextInspector } }, '选择片段') }} onClipChange={updateClip} onTrackToggle={toggleTrack} /></section>
    {audioMedia?.url && <audio ref={bgmAudioRef} src={audioMedia.url} preload="auto" hidden onTimeUpdate={() => { if (!visualMedia || !videoTrackVisible) { const bgm = bgmAudioRef.current; if (bgm && !bgm.paused) updateEphemeral({ currentTime: (audioClip?.start ?? 0) + bgm.currentTime }) } }} onEnded={() => { if (!visualMedia || !videoTrackVisible) setIsPlaying(false) }} />}
    <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} source={videoTrackVisible && visualMedia ? { src: visualMedia.url, type: visualMedia.kind === 'image' ? 'image' : 'video', width: visualMedia.width, height: visualMedia.height, duration: visualMedia.duration, filter: exportFilter, volume: previewVolume, muted: videoMuted, speed: previewSpeed, fadeIn: state.audio.fadeIn, fadeOut: state.audio.fadeOut, audioSrc: audioMedia?.url, audioDuration: audioMedia?.duration, audioVolume: bgmVolume, audioMuted: bgmMuted, audioSpeed: state.audio.speed, audioFadeIn: state.audio.fadeIn, audioFadeOut: state.audio.fadeOut } : null} duration={duration} projectName={state.projectName} getTransform={exportTransformAt} renderFrame={renderExportFrame} />
  </main>
}

export default App
