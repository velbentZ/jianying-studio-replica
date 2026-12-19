import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
import type { CaptionCue, CaptionEditorProps } from './types'
import './captions.css'

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } }
type RecognitionEvent = { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }
type RecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: RecognitionEvent) => void) | null
  onerror: ((event: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type RecognitionConstructor = new () => RecognitionLike

type SpeechWindow = Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor }

const cueId = () => `caption-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
const formatClock = (value: number, withMs = false) => {
  const safe = Math.max(0, Number.isFinite(value) ? value : 0)
  const h = Math.floor(safe / 3600)
  const m = Math.floor((safe % 3600) / 60)
  const s = Math.floor(safe % 60)
  const ms = Math.floor((safe % 1) * 1000)
  return withMs
    ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`
    : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function parseClock(value: string) {
  const [clock, millis = '0'] = value.trim().replace('.', ',').split(',')
  const parts = clock.split(':').map(Number)
  if (parts.some(part => !Number.isFinite(part))) return 0
  const [hours, minutes, seconds] = parts.length === 3 ? parts : [0, ...(parts.length === 2 ? parts : [0, 0])]
  return hours * 3600 + minutes * 60 + seconds + Number(millis) / 1000
}

export function parseSrt(raw: string): CaptionCue[] {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r/g, '').trim()
  if (!normalized) return []
  return normalized.split(/\n{2,}/).map((block, index) => {
    const lines = block.split('\n').map(line => line.trim()).filter(Boolean)
    const timingIndex = lines.findIndex(line => line.includes('-->'))
    if (timingIndex < 0) return null
    const [start, end] = lines[timingIndex].split('-->').map(part => parseClock(part.trim()))
    return { id: cueId(), start, end: Math.max(start + 0.1, end), text: lines.slice(timingIndex + 1).join('\n') || `字幕 ${index + 1}` }
  }).filter((cue): cue is CaptionCue => cue !== null)
}

export function serializeSrt(cues: CaptionCue[]) {
  return cues.map((cue, index) => `${index + 1}\n${formatClock(cue.start, true)} --> ${formatClock(cue.end, true)}\n${cue.text}`).join('\n\n')
}

export function serializeVtt(cues: CaptionCue[]) {
  return `WEBVTT\n\n${cues.map(cue => `${formatClock(cue.start, true).replace(',', '.')} --> ${formatClock(cue.end, true).replace(',', '.')}\n${cue.text}`).join('\n\n')}`
}

function downloadText(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url; link.download = filename; link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function CaptionEditor({ cues, currentTime = 0, duration = 0, language = 'zh-CN', onChange, onSeek, className = '' }: CaptionEditorProps) {
  const [recognizing, setRecognizing] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const [lang, setLang] = useState(language)
  const recognitionRef = useRef<RecognitionLike | null>(null)
  const startedAtRef = useRef(0)
  const importRef = useRef<HTMLInputElement>(null)
  const sorted = useMemo(() => [...cues].sort((a, b) => a.start - b.start), [cues])

  useEffect(() => () => { recognitionRef.current?.stop() }, [])

  const updateCue = (id: string, patch: Partial<CaptionCue>) => onChange?.(cues.map(cue => cue.id === id ? { ...cue, ...patch } : cue))
  const addCue = () => {
    const start = clamp(currentTime, 0, Math.max(0, duration || currentTime + 3))
    const end = Math.max(start + 2, Math.min(duration || start + 3, start + 3))
    const next = [...cues, { id: cueId(), start, end, text: '双击编辑字幕' }]
    onChange?.(next)
    onSeek?.(start)
  }
  const removeCue = (id: string) => onChange?.(cues.filter(cue => cue.id !== id))

  const startRecognition = () => {
    const Constructor = (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition
    if (!Constructor) { setError('当前浏览器不支持语音识别，请使用 Chrome 或 Edge'); return }
    const recognition = new Constructor()
    recognition.lang = lang; recognition.continuous = true; recognition.interimResults = true
    startedAtRef.current = performance.now() / 1000
    recognition.onresult = event => {
      let finalText = ''; let interimText = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (result.isFinal) finalText += result[0].transcript
        else interimText += result[0].transcript
      }
      setInterim(interimText)
      if (finalText.trim()) {
        const start = currentTime + Math.max(0, performance.now() / 1000 - startedAtRef.current)
        const cue: CaptionCue = { id: cueId(), start, end: start + Math.max(1.2, finalText.trim().length * 0.18), text: finalText.trim() }
        onChange?.([...cues, cue])
      }
    }
    recognition.onerror = event => { setError(event.error === 'not-allowed' ? '麦克风权限被拒绝' : `识别失败：${event.error || '未知错误'}`); setRecognizing(false) }
    recognition.onend = () => { setRecognizing(false); setInterim('') }
    recognitionRef.current = recognition
    setError(''); setRecognizing(true); recognition.start()
  }
  const stopRecognition = () => { recognitionRef.current?.stop(); recognitionRef.current = null; setRecognizing(false); setInterim('') }
  const importSrt = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    void file.text().then(raw => onChange?.(parseSrt(raw)))
    event.target.value = ''
  }

  return <section className={`caption-editor ${className}`} aria-label="自动字幕">
    <header className="caption-editor__header"><div><span className="caption-editor__eyebrow">字幕</span><h2>自动字幕</h2></div><button type="button" className="caption-editor__add" onClick={addCue}>＋ 添加字幕</button></header>
    <div className="caption-editor__controls">
      <select value={lang} onChange={event => setLang(event.target.value)} aria-label="识别语言"><option value="zh-CN">中文普通话</option><option value="zh-TW">中文繁体</option><option value="en-US">English</option><option value="ja-JP">日本語</option></select>
      {!recognizing ? <button type="button" className="caption-editor__primary" onClick={startRecognition}>● 开始识别</button> : <button type="button" className="caption-editor__stop" onClick={stopRecognition}>■ 停止识别</button>}
      <button type="button" onClick={() => importRef.current?.click()}>导入 SRT</button><input ref={importRef} hidden type="file" accept=".srt,.vtt,text/plain" onChange={importSrt} />
      <button type="button" onClick={() => downloadText('captions.srt', serializeSrt(sorted), 'text/plain;charset=utf-8')}>导出 SRT</button><button type="button" onClick={() => downloadText('captions.vtt', serializeVtt(sorted), 'text/vtt;charset=utf-8')}>VTT</button>
    </div>
    {error && <p className="caption-editor__error" role="alert">{error}</p>}
    {interim && <div className="caption-editor__interim"><span>正在识别</span>{interim}</div>}
    <div className="caption-editor__list">{sorted.length === 0 ? <div className="caption-editor__empty"><span>✦</span><strong>还没有字幕</strong><small>点击开始识别，或导入 SRT 文件</small></div> : sorted.map((cue, index) => <div className={`caption-row ${currentTime >= cue.start && currentTime <= cue.end ? 'is-active' : ''}`} key={cue.id}>
      <button type="button" className="caption-row__index" onClick={() => onSeek?.(cue.start)}>{String(index + 1).padStart(2, '0')}</button>
      <input className="caption-row__time" value={formatClock(cue.start)} aria-label="开始时间" onChange={event => updateCue(cue.id, { start: parseClock(event.target.value) })} />
      <span>→</span><input className="caption-row__time" value={formatClock(cue.end)} aria-label="结束时间" onChange={event => updateCue(cue.id, { end: Math.max(cue.start + 0.1, parseClock(event.target.value)) })} />
      <textarea value={cue.text} aria-label="字幕内容" onChange={event => updateCue(cue.id, { text: event.target.value })} />
      <button type="button" className="caption-row__delete" onClick={() => removeCue(cue.id)} aria-label="删除字幕">×</button>
    </div>)}</div>
  </section>
}

export { formatClock }
export default CaptionEditor
