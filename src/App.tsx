import { useEffect, useMemo, useState } from 'react'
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
import { TransitionBrowser, MaskEditor, maskToCss } from './features/transitions'
import type { MaskState, TransitionState } from './features/transitions'
import { StickerLibrary, getSticker, stickerToCss } from './features/stickers'
import type { StickerState } from './features/stickers'
import { ColorGradingPanel, colorGradeToCss, defaultColorGrade } from './features/color-grading'
import type { ColorGradeState } from './features/color-grading'
import { TextAnimationPanel, defaultTextAnimation, textAnimationStyle, textAnimationText } from './features/text-animation'
import type { TextAnimationState } from './features/text-animation'
import { createCommandHistory, exportProject, useCommandHistory, useEditorShortcuts, useProjectPersistence } from './features/commands'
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
  useEffect(() => window.jianyingDesktop?.onMenuAction?.(action => { if (action === 'export') setExportOpen(true); if (action === 'new-project') { setMedia([]); setSelectedMedia(null); setInspector(undefined); history.replaceState({ projectName: '未命名项目', currentTime: 0, selectedClipId: null, tracks: initialTracks, captions: [], effect: { effectId: null, intensity: 80, enabled: true }, keyframes: initialKeyframes, audio: { volume: 100, muted: false, speed: 1, fadeIn: 0, fadeOut: 0 }, transition: { transitionId: null, duration: 0.5, easing: 'ease-in-out', enabled: true }, mask: { type: 'none', feather: 0, expansion: 0, x: 0, y: 0, rotation: 0, invert: false }, sticker: { stickerId: null, x: 0, y: 0, scale: 100, rotation: 0, opacity: 100, enabled: true }, colorGrade: defaultColorGrade, textAnimation: defaultTextAnimation }) } }), [])
  const duration = useMemo(() => Math.max(20, ...state.tracks.flatMap(track => track.clips.map(clip => clip.start + clip.duration))), [state.tracks])
  const selectedClip = state.tracks.flatMap(track => track.clips).find(clip => clip.id === state.selectedClipId)
  const animated = evaluateAt(state.keyframes, state.currentTime)
  const hasAnimatedTransform = state.keyframes.some(track => track.keyframes.length > 0)
  const transformAt = (time: number) => {
    const keyframe = evaluateAt(state.keyframes, time)
    if (hasAnimatedTransform) return keyframe
    return { x: inspector?.transform.x ?? keyframe.x, y: inspector?.transform.y ?? keyframe.y, scale: inspector?.transform.scale ?? keyframe.scale, rotation: inspector?.transform.rotation ?? keyframe.rotation, opacity: inspector?.transform.opacity ?? keyframe.opacity }
  }
  const previewTransform = transformAt(state.currentTime)
  const maskStyle = maskToCss(state.mask)
  const stickerStyle = stickerToCss(state.sticker)
  const activeSticker = state.sticker.enabled ? getSticker(state.sticker.stickerId) : null
  const colorStyle = colorGradeToCss(state.colorGrade)
  const animationStyle = textAnimationStyle(state.textAnimation, state.currentTime)
  const effectStyle = useMemo(() => {
    const effectCss = effectToCss(state.effect)
    const mergedFilter = [effectCss.filter, colorStyle.filter].filter(Boolean).join(' ')
    return { ...effectCss, ...colorStyle, ...(mergedFilter ? { filter: mergedFilter } : {}), ...maskStyle, ...animationStyle, transform: `translate(${previewTransform.x || 0}px, ${previewTransform.y || 0}px) rotate(${previewTransform.rotation || 0}deg) scale(${(previewTransform.scale || 100) / 100})`, opacity: (previewTransform.opacity ?? 100) / 100 }
  }, [state.effect, state.mask, state.sticker, state.colorGrade, state.textAnimation, previewTransform.x, previewTransform.y, previewTransform.rotation, previewTransform.scale, previewTransform.opacity, inspector])
  const exportFilter = typeof effectStyle.filter === 'string' ? effectStyle.filter : undefined
  const renderExportFrame = ({ context, time, width, height }: { context: CanvasRenderingContext2D; time: number; width: number; height: number }) => {
    const active = state.captions.filter(cue => time >= cue.start && time <= cue.end)
    if (!active.length) return
    context.save(); context.font = '600 42px -apple-system, BlinkMacSystemFont, sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle'
    active.forEach((cue, index) => { const y = height - 90 - (active.length - 1 - index) * 58; const metrics = context.measureText(cue.text); const boxWidth = Math.min(width - 80, metrics.width + 44); context.fillStyle = 'rgba(0,0,0,.58)'; context.fillRect((width - boxWidth) / 2, y - 28, boxWidth, 56); context.fillStyle = '#fff'; context.fillText(cue.text, width / 2, y) })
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
    update({ tracks: nextTracks, selectedClipId: clip.id })
    setInspector({ type: item.kind === 'image' ? 'image' : item.kind === 'audio' ? 'audio' : 'video', name: item.name, transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 }, speed: 1, volume: 100, muted: false, filter: '原片', filterIntensity: 100 })
  }
  const updateClip = (clip: TimelineClip, track: TimelineTrack) => update({ tracks: state.tracks.map(item => item.id === track.id ? { ...item, clips: item.clips.map(existing => existing.id === clip.id ? clip : existing) } : item) }, '移动片段')
  const toggleTrack = (track: TimelineTrack, property: 'visible' | 'muted' | 'locked') => update({ tracks: state.tracks.map(item => item.id === track.id ? { ...item, [property]: !item[property] } : item) }, '轨道设置')
  const inspectorForKind = (kind: TimelineTrack['kind'], name?: string): InspectorState => ({ type: kind === 'text' ? 'text' : kind === 'audio' ? 'audio' : kind === 'sticker' ? 'sticker' : 'video', name, transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 }, speed: 1, volume: 100, muted: false, filter: '原片', filterIntensity: 100, text: { content: name || '双击编辑文字', fontFamily: '系统字体', fontSize: 48, color: '#ffffff', align: 'center', bold: false, italic: false }, sticker: { emoji: '✨', blendMode: 'normal' } })
  const updateInspector = (_patch: InspectorPatch, next: InspectorState) => { setInspector(next); update({ selectedClipId: state.selectedClipId }, '调整属性') }
  const exportProjectFile = () => {
    const blob = new Blob([exportProject(state)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${state.projectName || 'jianying-project'}.json`; link.click(); URL.revokeObjectURL(url)
  }
  const updateCaptions = (captions: CaptionCue[]) => {
    const captionClips: TimelineClip[] = captions.map(cue => ({ id: `caption-${cue.id}`, name: cue.text || '字幕', start: cue.start, duration: Math.max(0.1, cue.end - cue.start), color: '#6d5736' }))
    const tracks = state.tracks.map(track => track.kind === 'text' ? { ...track, clips: [ ...track.clips.filter(clip => !clip.id.startsWith('caption-')), ...captionClips ] } : track)
    update({ captions, tracks }, '编辑字幕')
  }
  const activeCaptions = state.captions.filter(cue => state.currentTime >= cue.start && state.currentTime <= cue.end)
  const animatedCaptionText = state.captions.map(cue => cue.text).join(' ')
  const panel = activeTool === 'captions' ? <CaptionEditor cues={state.captions} currentTime={state.currentTime} duration={duration} onChange={updateCaptions} onSeek={currentTime => updateEphemeral({ currentTime })} /> : activeTool === 'effects' ? <EffectBrowser value={state.effect} onChange={effect => update({ effect }, '应用特效')} /> : activeTool === 'filters' ? <ColorGradingPanel value={state.colorGrade} onChange={colorGrade => update({ colorGrade }, '调整调色')} /> : activeTool === 'stickers' ? <StickerLibrary value={state.sticker} onChange={sticker => update({ sticker }, '编辑贴纸')} /> : activeTool === 'text' ? <TextAnimationPanel value={state.textAnimation} onChange={textAnimation => update({ textAnimation }, '编辑文本动画')} /> : activeTool === 'transitions' ? <div className="tool-stack"><TransitionBrowser value={state.transition} onChange={transition => update({ transition }, '应用转场')} /><MaskEditor value={state.mask} onChange={mask => update({ mask }, '编辑蒙版')} /></div> : activeTool === 'keyframes' ? <KeyframeEditor tracks={state.keyframes} currentTime={state.currentTime} duration={duration} onChange={keyframes => update({ keyframes }, '编辑关键帧')} onCurrentTimeChange={currentTime => updateEphemeral({ currentTime })} /> : activeTool === 'audio' ? <AudioWaveform src={selectedMedia?.kind === 'audio' ? selectedMedia.url : undefined} duration={selectedMedia?.duration || duration} currentTime={state.currentTime} value={state.audio} onChange={audio => update({ audio }, '调整混音')} onSeek={currentTime => updateEphemeral({ currentTime })} /> : <MediaLibrary items={media} onItemsChange={setMedia} onSelect={selectMedia} compact />

  return <main className="studio-shell">
    <EditorTopBar projectName={state.projectName} dirty={state.currentTime > 0 || state.captions.length > 0 || state.effect.effectId !== null} onUndo={canUndo ? undo : undefined} onRedo={canRedo ? redo : undefined} onExport={() => setExportOpen(true)} onProjectNameChange={name => update({ projectName: name }, '重命名项目')} />
    <section className="workspace">
      <ToolRail activeTool={activeTool} onToolChange={setActiveTool} />
      <aside className="left-panel"><div className="panel-tabs"><button className={`panel-tab ${activeTool === 'media' ? 'active' : ''}`} onClick={() => setActiveTool('media')}>本地</button><button className="panel-tab">素材库</button><button className="panel-tab">品牌</button></div><div className="panel-content">{panel}</div></aside>
      <section className="editor-stage"><div className="preview-stack"><PreviewCanvas media={selectedMedia && selectedMedia.kind !== 'audio' ? { id: selectedMedia.id, src: selectedMedia.url, type: selectedMedia.kind === 'image' ? 'image' : 'video', name: selectedMedia.name, duration: selectedMedia.duration } : null} currentTime={state.currentTime} onTimeChange={time => updateEphemeral({ currentTime: time })} effectStyle={effectStyle} />{activeCaptions.length > 0 && <div className="live-caption-layer" aria-label="当前字幕">{activeCaptions.map(cue => <span key={cue.id}>{cue.text}</span>)}</div>}{state.textAnimation.preset !== 'none' && animatedCaptionText && <div className="live-text-animation" style={textAnimationStyle(state.textAnimation, state.currentTime)}>{textAnimationText(animatedCaptionText, state.textAnimation, state.currentTime).text}</div>}{activeSticker && <div className="live-sticker-layer" style={stickerStyle}>{activeSticker.kind === 'emoji' ? activeSticker.content : <img src={activeSticker.content} alt={activeSticker.name} />}</div>}</div></section>
      <aside className="inspector"><InspectorPanel selectedType={inspector?.type || (selectedClip ? 'video' : 'video')} value={inspector} onChange={updateInspector} /></aside>
    </section>
    <section className="timeline-area"><Timeline tracks={state.tracks} duration={duration} currentTime={state.currentTime} selectedClipId={state.selectedClipId} onCurrentTimeChange={time => updateEphemeral({ currentTime: time })} onClipSelect={(clip, track) => { update({ selectedClipId: clip.id }, '选择片段'); setInspector(inspectorForKind(track.kind, clip.name)) }} onClipChange={updateClip} onTrackToggle={toggleTrack} /></section>
    <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} source={selectedMedia && selectedMedia.kind !== 'audio' ? { src: selectedMedia.url, type: selectedMedia.kind === 'image' ? 'image' : 'video', width: selectedMedia.width, height: selectedMedia.height, duration: selectedMedia.duration, filter: exportFilter } : null} duration={duration} projectName={state.projectName} getTransform={(time) => { const transform = transformAt(time); return transform }} renderFrame={renderExportFrame} />
  </main>
}

export default App
