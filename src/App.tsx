import { useMemo, useState } from 'react'
import { MediaLibrary } from './features/media'
import type { MediaItem } from './features/media/media.types'
import { PreviewCanvas } from './features/preview'
import { Timeline } from './features/timeline'
import type { TimelineClip, TimelineTrack } from './features/timeline/types'
import { InspectorPanel } from './features/inspector'
import type { InspectorPatch, InspectorState } from './features/inspector/types'
import { createCommandHistory, exportProject, useCommandHistory, useEditorShortcuts, useProjectPersistence } from './features/commands'
import { EditorTopBar, ToolRail } from './features/ui'
import type { ToolId } from './features/ui'

type Project = { projectName: string; currentTime: number; selectedClipId: string | null; tracks: TimelineTrack[] }

const initialTracks: TimelineTrack[] = [
  { id: 'video-1', name: '视频 1', kind: 'video', clips: [], visible: true },
  { id: 'audio-1', name: '音频 1', kind: 'audio', clips: [], visible: true },
  { id: 'text-1', name: '文本 1', kind: 'text', clips: [{ id: 'title-1', name: '标题文本', start: 0, duration: 4, color: '#86633c' }], visible: true },
]

const history = createCommandHistory<Project>({ projectName: '未命名项目', currentTime: 0, selectedClipId: null, tracks: initialTracks })

function App() {
  const { state, canUndo, canRedo, undo, redo, setState } = useCommandHistory(history)
  useEditorShortcuts(history)
  useProjectPersistence(history, 'jianying-studio-project')
  const [activeTool, setActiveTool] = useState<ToolId>('media')
  const [media, setMedia] = useState<MediaItem[]>([])
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null)
  const [inspector, setInspector] = useState<InspectorState | undefined>()
  const duration = useMemo(() => Math.max(20, ...state.tracks.flatMap(track => track.clips.map(clip => clip.start + clip.duration))), [state.tracks])
  const selectedClip = state.tracks.flatMap(track => track.clips).find(clip => clip.id === state.selectedClipId)

  const update = (patch: Partial<Project>, label = '编辑项目') => setState({ ...state, ...patch }, label)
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
  const inspectorForKind = (kind: TimelineTrack['kind'], name?: string): InspectorState => ({
    type: kind === 'text' ? 'text' : kind === 'audio' ? 'audio' : kind === 'sticker' ? 'sticker' : 'video',
    name, transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 }, speed: 1, volume: 100, muted: false, filter: '原片', filterIntensity: 100,
    text: { content: name || '双击编辑文字', fontFamily: '系统字体', fontSize: 48, color: '#ffffff', align: 'center', bold: false, italic: false },
    sticker: { emoji: '✨', blendMode: 'normal' },
  })
  const updateInspector = (_patch: InspectorPatch, next: InspectorState) => { setInspector(next); update({ selectedClipId: state.selectedClipId }, '调整属性') }
  const exportProjectFile = () => {
    const blob = new Blob([exportProject(state)], { type: 'application/json' })
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `${state.projectName || 'jianying-project'}.json`; link.click(); URL.revokeObjectURL(url)
  }

  return <main className="studio-shell">
    <EditorTopBar projectName={state.projectName} dirty={state.currentTime > 0} onUndo={canUndo ? undo : undefined} onRedo={canRedo ? redo : undefined} onExport={exportProjectFile} onProjectNameChange={name => update({ projectName: name }, '重命名项目')} />
    <section className="workspace">
      <ToolRail activeTool={activeTool} onToolChange={setActiveTool} />
      <aside className="left-panel"><div className="panel-tabs"><button className="panel-tab active">本地</button><button className="panel-tab">素材库</button><button className="panel-tab">品牌</button></div><div className="panel-content"><MediaLibrary items={media} onItemsChange={setMedia} onSelect={selectMedia} compact /></div></aside>
      <section className="editor-stage"><PreviewCanvas media={selectedMedia && selectedMedia.kind !== 'audio' ? { id: selectedMedia.id, src: selectedMedia.url, type: selectedMedia.kind === 'image' ? 'image' : 'video', name: selectedMedia.name, duration: selectedMedia.duration } : null} currentTime={state.currentTime} onTimeChange={time => update({ currentTime: time }, '调整播放头')} /></section>
      <aside className="inspector"><InspectorPanel selectedType={inspector?.type || (selectedClip ? 'video' : 'video')} value={inspector} onChange={updateInspector} /></aside>
    </section>
    <section className="timeline-area"><Timeline tracks={state.tracks} duration={duration} currentTime={state.currentTime} selectedClipId={state.selectedClipId} onCurrentTimeChange={time => update({ currentTime: time }, '调整播放头')} onClipSelect={(clip, track) => { update({ selectedClipId: clip.id }, '选择片段'); setInspector(inspectorForKind(track.kind, clip.name)) }} onClipChange={updateClip} onTrackToggle={toggleTrack} /></section>
  </main>
}

export default App
