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
import { TransitionBrowser, MaskEditor, maskToCss, transitionToCss } from './features/transitions'
import type { MaskState, TransitionState } from './features/transitions'
import { StickerLibrary, getSticker, stickerToCss } from './features/stickers'
import type { StickerState } from './features/stickers'
import { ColorGradingPanel, colorGradeToCss, defaultColorGrade } from './features/color-grading'
import type { ColorGradeState } from './features/color-grading'
import { TextAnimationPanel, defaultTextAnimation, textAnimationStyle, textAnimationText } from './features/text-animation'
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
  const [inspector, setInspector] = useState<InspectorState | undefined>()
  const [exportOpen, setExportOpen] = useState(false)
  useEffect(() => window.jianyingDesktop?.onMenuAction?.((action, payload) => {
    if (action === 'export') setExportOpen(true)
    if (action === 'undo') history.undo()
    if (action === 'redo') history.redo()
    if (action === 'help') window.open('https://www.capcut.cn/', '_blank', 'noopener,noreferrer')
    if (action === 'open-project' && payload?.data) {
      try {
        const loaded = importProject<Project>(payload.data)
        history.replaceState(loaded)
        setInspector(loaded.inspector)
        setMedia([])
        setSelectedMedia(null)
      } catch (error) {
        window.alert(error instanceof Error ? error.message : '无法打开项目文件')
      }
    }
    if (action === 'new-project') {
      setMedia([]); setSelectedMedia(null); setInspector(undefined)
      history.replaceState({ projectName: '未命名项目', currentTime: 0, selectedClipId: null, tracks: initialTracks, captions: [], effect: { effectId: null, intensity: 80, enabled: true }, keyframes: initialKeyframes, audio: { volume: 100, muted: false, speed: 1, fadeIn: 0, fadeOut: 0 }, transition: { transitionId: null, duration: 0.5, easing: 'ease-in-out', enabled: true }, mask: { type: 'none', feather: 0, expansion: 0, x: 0, y: 0, rotation: 0, invert: false }, sticker: { stickerId: null, x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, enabled: true }, colorGrade: defaultColorGrade, textAnimation: defaultTextAnimation })
    }
  }), [])
  const duration = useMemo(() => Math.max(0, ...state.tracks.flatMap(track => track.clips.map(clip => clip.start + clip.duration))), [state.tracks])
  const selectedClip = state.tracks.flatMap(track => track.clips).find(clip => clip.id === state.selectedClipId)
  const inspectorState = state.inspector || inspector
  const videoTrackVisible = state.tracks.find(track => track.kind === 'video')?.visible !== false
  const animated = evaluateAt(state.keyframes, state.currentTime)
  const hasAnimatedTransform = state.keyframes.some(track => track.keyframes.length > 0)
  const transformAt = (time: number) => {
    const keyframe = evaluateAt(state.keyframes, time)
    if (hasAnimatedTransform) return keyframe
    return { x: inspectorState?.transform.x ?? keyframe.x, y: inspectorState?.transform.y ?? keyframe.y, scale: inspectorState?.transform.scale ?? keyframe.scale, rotation: inspectorState?.transform.rotation ?? keyframe.rotation, opacity: inspectorState?.transform.opacity ?? keyframe.opacity }
  }
  const previewTransform = transformAt(state.currentTime)
  const maskStyle = maskToCss(state.mask)
  const transitionStyle = transitionToCss(state.transition, state.currentTime)
  const stickerStyle = stickerToCss(state.sticker)
  const activeSticker = state.sticker.enabled ? (getSticker(state.sticker.stickerId) || state.sticker.customSticker || null) : null
  const exportStickerImage = useRef<HTMLImageElement | null>(null)
  useEffect(() => {
    if (!activeSticker || activeSticker.kind === 'emoji') { exportStickerImage.current = null; return }
    const image = new Image(); image.src = activeSticker.content; exportStickerImage.current = image
  }, [activeSticker?.id, activeSticker?.content, activeSticker?.kind])
  const inspectorFilter = useMemo(() => {
    const name = inspectorState?.filter || '原片'
    if (!inspectorState || name === '原片') return ''
    const amount = Math.max(0, Math.min(100, inspectorState.filterIntensity ?? 100)) / 100
    const filters: Record<string, string> = { 清晰: 'contrast(1.16) saturate(1.08)', 电影: 'contrast(1.2) saturate(.82) sepia(.08)', 复古: 'sepia(.34) saturate(.84) contrast(1.12)', 黑白: 'grayscale(1) contrast(1.15)', 暖阳: 'saturate(1.12) sepia(.16) contrast(1.04)', 冷调: 'saturate(.9) hue-rotate(8deg) contrast(1.08)' }
    return (filters[name] || '').replace(/\(([^)]+)\)/g, (match, raw: string) => {
      const number = Number.parseFloat(raw)
      if (!Number.isFinite(number) || amount >= .999 || /^grayscale/.test(match)) return match
      return `(${(1 + (number - 1) * amount).toFixed(3)})`
    })
  }, [inspectorState])
  const previewAudioTrack = state.tracks.find(track => track.kind === 'audio')
  const previewVolume = inspectorState?.volume ?? state.audio.volume
  const previewSpeed = inspectorState?.speed ?? state.audio.speed
  const previewMuted = state.audio.muted || !!previewAudioTrack?.muted || !!inspectorState?.muted
  const colorStyle = colorGradeToCss(state.colorGrade)
  const animationStyle = textAnimationStyle(state.textAnimation, state.currentTime)
  const effectStyle = useMemo(() => {
    const effectCss = effectToCss(state.effect)
    const mergedFilter = [effectCss.filter, colorStyle.filter, inspectorFilter, maskStyle.filter].filter(Boolean).join(' ')
    const transform = [`translate(${previewTransform.x || 0}px, ${previewTransform.y || 0}px) rotate(${previewTransform.rotation || 0}deg) scale(${(previewTransform.scale || 100) / 100})`, maskStyle.transform, animationStyle.transform, transitionStyle.transform].filter(Boolean).join(' ')
    const opacity = (previewTransform.opacity ?? 100) / 100 * Number(animationStyle.opacity ?? 1) * Number(transitionStyle.opacity ?? 1)
    return { ...effectCss, ...colorStyle, ...maskStyle, ...animationStyle, ...transitionStyle, ...(mergedFilter ? { filter: mergedFilter } : {}), transform, opacity }
  }, [state.effect, state.mask, state.sticker, state.colorGrade, state.textAnimation, state.transition, inspectorFilter, previewTransform.x, previewTransform.y, previewTransform.rotation, previewTransform.scale, previewTransform.opacity, inspectorState])
  const exportFilter = typeof effectStyle.filter === 'string' ? effectStyle.filter : undefined
  const renderExportFrame = ({ context, time, width, height }: { context: CanvasRenderingContext2D; time: number; width: number; height: number }) => {
    const active = state.captions.filter(cue => time >= cue.start && time <= cue.end)
    const textTrack = state.tracks.find(track => track.kind === 'text')
    const titleClip = textTrack?.clips.find(clip => time >= clip.start && time <= clip.start + clip.duration)
    const textValue = active.map(cue => cue.text).join(' ') || (inspectorState?.type === 'text' ? inspectorState.text?.content : titleClip?.name) || ''
    const animatedText = textAnimationText(textValue, state.textAnimation, time).text
    const transition = transitionToCss(state.transition, time)
    context.save()
    if (typeof transition.opacity === 'number') { context.globalAlpha = transition.opacity; context.globalCompositeOperation = 'destination-in'; context.fillStyle = '#fff'; context.fillRect(0, 0, width, height); context.globalCompositeOperation = 'source-over' }
    if (state.mask.type !== 'none') {
      context.globalCompositeOperation = 'destination-in'; context.beginPath()
      if (state.mask.type === 'ellipse' || state.mask.type === 'radial') context.ellipse(width * (.5 + state.mask.x / 100), height * (.5 + state.mask.y / 100), width * (.5 + state.mask.expansion / 100), height * (.5 + state.mask.expansion / 100), state.mask.rotation * Math.PI / 180, 0, Math.PI * 2)
      else { const inset = Math.max(0, Math.min(.49, (.5 - state.mask.expansion / 100))); context.rect(width * inset, height * inset, width * (1 - inset * 2), height * (1 - inset * 2)) }
      context.fillStyle = '#fff'; context.fill(); context.globalCompositeOperation = 'source-over'
    }
    if (textValue) {
      const textState = inspectorState?.text
      const animation = textAnimationStyle(state.textAnimation, time)
      context.globalAlpha = typeof animation.opacity === 'number' ? animation.opacity : 1
      context.font = `${textState?.italic ? 'italic ' : ''}${textState?.bold ? '700' : '600'} ${textState?.fontSize || 42}px ${textState?.fontFamily || '-apple-system, BlinkMacSystemFont, sans-serif'}`
      context.textAlign = textState?.align || 'center'; context.textBaseline = 'middle'
      const y = active.length ? height - 90 : height / 2
      const metrics = context.measureText(animatedText); const boxWidth = Math.min(width - 80, metrics.width + 44); const size = textState?.fontSize || 42
      context.fillStyle = 'rgba(0,0,0,.58)'; context.fillRect((width - boxWidth) / 2, y - size * .66, boxWidth, size * 1.32)
      context.fillStyle = textState?.color || '#fff'; context.fillText(animatedText, width / 2, y)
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
    setSelectedMedia(item)
    const existing = state.tracks.flatMap(track => track.clips).find(clip => clip.name === item.name)
    if (existing) { update({ selectedClipId: existing.id }); return }
    const clip: TimelineClip = { id: `clip-${item.id}`, name: item.name, start: 0, duration: item.duration || 5, color: item.kind === 'image' ? '#86536d' : '#3a827d', thumbnail: item.thumbnailUrl }
    const nextTracks = state.tracks.map((track, index) => index === 0 && item.kind !== 'audio' ? { ...track, clips: [...track.clips, clip] } : index === 1 && item.kind === 'audio' ? { ...track, clips: [...track.clips, clip] } : track)
    const nextInspector: InspectorState = { type: item.kind === 'image' ? 'image' : item.kind === 'audio' ? 'audio' : 'video', name: item.name, transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 }, speed: 1, volume: 100, muted: false, filter: '原片', filterIntensity: 100 }
    update({ tracks: nextTracks, selectedClipId: clip.id, inspector: nextInspector })
    setInspector(nextInspector)
  }
  const updateClip = (clip: TimelineClip, track: TimelineTrack) => update({ tracks: state.tracks.map(item => item.id === track.id ? { ...item, clips: item.clips.map(existing => existing.id === clip.id ? clip : existing) } : item) }, '移动片段')
  const toggleTrack = (track: TimelineTrack, property: 'visible' | 'muted' | 'locked') => update({ tracks: state.tracks.map(item => item.id === track.id ? { ...item, [property]: !item[property] } : item) }, '轨道设置')
  const inspectorForKind = (kind: TimelineTrack['kind'], name?: string): InspectorState => ({ type: kind === 'text' ? 'text' : kind === 'audio' ? 'audio' : kind === 'sticker' ? 'sticker' : 'video', name, transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 }, speed: 1, volume: 100, muted: false, filter: '原片', filterIntensity: 100, text: { content: name || '双击编辑文字', fontFamily: '系统字体', fontSize: 48, color: '#ffffff', align: 'center', bold: false, italic: false }, sticker: { emoji: '✨', blendMode: 'normal' } })
  const updateInspector = (_patch: InspectorPatch, next: InspectorState) => { setInspector(next); update({ selectedClipId: state.selectedClipId, inspector: next }, '调整属性') }
  const exportProjectFile = () => {
    const blob = new Blob([exportProject(state)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${state.projectName || 'jianying-project'}.json`; link.click(); URL.revokeObjectURL(url)
  }
  const updateCaptions = (captions: CaptionCue[]) => {
    const captionClips: TimelineClip[] = captions.map(cue => ({ id: `caption-${cue.id}`, name: cue.text || '字幕', start: cue.start, duration: Math.max(0.1, cue.end - cue.start), color: '#6d5736' }))
    const tracks = state.tracks.map(track => track.kind === 'text' ? { ...track, clips: [ ...track.clips.filter(clip => !clip.id.startsWith('caption-')), ...captionClips ] } : track)
    update({ captions, tracks }, '编辑字幕')
  }
  const activeCaptions = state.captions.filter(cue => state.currentTime >= cue.start && state.currentTime <= cue.end)
  const animatedCaptionText = activeCaptions.map(cue => cue.text).join(' ') || (inspectorState?.type === 'text' ? inspectorState.text?.content || '' : '')
  const panel = activeTool === 'captions' ? <CaptionEditor cues={state.captions} currentTime={state.currentTime} duration={duration} onChange={updateCaptions} onSeek={currentTime => updateEphemeral({ currentTime })} /> : activeTool === 'effects' ? <EffectBrowser value={state.effect} onChange={effect => update({ effect }, '应用特效')} /> : activeTool === 'filters' ? <ColorGradingPanel value={state.colorGrade} onChange={colorGrade => update({ colorGrade }, '调整调色')} /> : activeTool === 'stickers' ? <StickerLibrary value={state.sticker} onChange={sticker => update({ sticker }, '编辑贴纸')} /> : activeTool === 'text' ? <TextAnimationPanel value={state.textAnimation} onChange={textAnimation => update({ textAnimation }, '编辑文本动画')} /> : activeTool === 'transitions' ? <div className="tool-stack"><TransitionBrowser value={state.transition} onChange={transition => update({ transition }, '应用转场')} /><MaskEditor value={state.mask} onChange={mask => update({ mask }, '编辑蒙版')} /></div> : activeTool === 'keyframes' ? <KeyframeEditor tracks={state.keyframes} currentTime={state.currentTime} duration={duration} onChange={keyframes => update({ keyframes }, '编辑关键帧')} onCurrentTimeChange={currentTime => updateEphemeral({ currentTime })} /> : activeTool === 'audio' ? <AudioWaveform src={selectedMedia?.kind === 'audio' ? selectedMedia.url : undefined} duration={selectedMedia?.duration || duration} currentTime={state.currentTime} value={state.audio} onChange={audio => update({ audio }, '调整混音')} onSeek={currentTime => updateEphemeral({ currentTime })} /> : <MediaLibrary items={media} onItemsChange={setMedia} onSelect={selectMedia} compact />

  return <main className="studio-shell">
    <EditorTopBar projectName={state.projectName} dirty={state.currentTime > 0 || state.captions.length > 0 || state.effect.effectId !== null} onUndo={canUndo ? undo : undefined} onRedo={canRedo ? redo : undefined} onExport={() => setExportOpen(true)} onProjectNameChange={name => update({ projectName: name }, '重命名项目')} />
    <section className="workspace">
      <ToolRail activeTool={activeTool} onToolChange={setActiveTool} />
      <aside className="left-panel"><div className="panel-tabs"><button className={`panel-tab ${activeTool === 'media' ? 'active' : ''}`} onClick={() => setActiveTool('media')}>本地</button><button className="panel-tab">素材库</button><button className="panel-tab">品牌</button></div><div className="panel-content">{panel}</div></aside>
      <section className="editor-stage"><div className="preview-stack"><PreviewCanvas media={videoTrackVisible && selectedMedia && selectedMedia.kind !== 'audio' ? { id: selectedMedia.id, src: selectedMedia.url, type: selectedMedia.kind === 'image' ? 'image' : 'video', name: selectedMedia.name, duration: selectedMedia.duration } : null} currentTime={state.currentTime} onTimeChange={time => updateEphemeral({ currentTime: time })} volume={previewVolume} muted={previewMuted} playbackRate={previewSpeed} effectStyle={effectStyle} />{activeCaptions.length > 0 && <div className="live-caption-layer" aria-label="当前字幕">{activeCaptions.map(cue => <span key={cue.id}>{cue.text}</span>)}</div>}{state.textAnimation.preset !== 'none' && animatedCaptionText && <div className="live-text-animation" style={{ ...textAnimationStyle(state.textAnimation, state.currentTime), color: inspectorState?.text?.color, fontSize: inspectorState?.text?.fontSize, fontFamily: inspectorState?.text?.fontFamily, fontWeight: inspectorState?.text?.bold ? 700 : 400, fontStyle: inspectorState?.text?.italic ? 'italic' : 'normal', textAlign: inspectorState?.text?.align }}>{textAnimationText(animatedCaptionText, state.textAnimation, state.currentTime).text}</div>}{activeSticker && <div className="live-sticker-layer" style={stickerStyle}>{activeSticker.kind === 'emoji' ? activeSticker.content : <img src={activeSticker.content} alt={activeSticker.name} />}</div>}</div></section>
      <aside className="inspector"><InspectorPanel selectedType={inspectorState?.type || (selectedClip ? 'video' : 'video')} value={inspectorState} onChange={updateInspector} onReset={() => { setInspector(undefined); update({ inspector: undefined }, '重置属性') }} /></aside>
    </section>
    <section className="timeline-area"><Timeline tracks={state.tracks} duration={duration} currentTime={state.currentTime} selectedClipId={state.selectedClipId} onCurrentTimeChange={time => updateEphemeral({ currentTime: time })} onClipSelect={(clip, track) => { setInspector(inspectorForKind(track.kind, clip.name)); update({ selectedClipId: clip.id, inspector: inspectorForKind(track.kind, clip.name) }, '选择片段') }} onClipChange={updateClip} onTrackToggle={toggleTrack} /></section>
    <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} source={videoTrackVisible && selectedMedia && selectedMedia.kind !== 'audio' ? { src: selectedMedia.url, type: selectedMedia.kind === 'image' ? 'image' : 'video', width: selectedMedia.width, height: selectedMedia.height, duration: selectedMedia.duration, filter: exportFilter, volume: previewVolume, muted: previewMuted, fadeIn: state.audio.fadeIn, fadeOut: state.audio.fadeOut } : null} duration={duration} projectName={state.projectName} getTransform={(time) => { const transform = transformAt(time); return transform }} renderFrame={renderExportFrame} />
  </main>
}

export default App
