import { useEffect, useRef } from 'react'
import { useVideoExporter } from './useVideoExporter'
import type { ExportDialogProps } from './types'
import './export.css'

export function ExportDialog({ open, onClose, onExported, ...options }: ExportDialogProps) {
  const exporter = useVideoExporter(options)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open && !wasOpen.current) exporter.reset()
    wasOpen.current = open
  }, [exporter.reset, open])
  useEffect(() => {
    if (exporter.status !== 'complete' || !exporter.blob) return
    const extension = exporter.settings.format === 'mp4' ? 'mp4' : 'webm'
    onExported?.(exporter.blob, `${options.projectName || '剪映项目'}.${extension}`)
  }, [exporter.blob, exporter.settings.format, exporter.status, onExported, options.projectName])
  if (!open) return null
  return <div className="export-dialog-backdrop" role="presentation" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <section className="export-dialog" role="dialog" aria-modal="true" aria-label="导出视频">
      <header><div><span>导出</span><h2>导出视频</h2></div><button onClick={onClose} aria-label="关闭">×</button></header>
      <div className="export-dialog__body">
        <label>格式<select value={exporter.settings.format} onChange={event => exporter.setSettings(value => ({ ...value, format: event.target.value as 'webm' | 'mp4' }))}><option value="webm">WebM（推荐）</option><option value="mp4">MP4（需转码）</option></select></label>
        <label>分辨率<select value={exporter.settings.resolution} onChange={event => exporter.setSettings(value => ({ ...value, resolution: event.target.value as any }))}><option value="source">跟随素材</option><option value="1080p">1080p</option><option value="720p">720p</option><option value="480p">480p</option></select></label>
        <label>帧率<select value={exporter.settings.fps} onChange={event => exporter.setSettings(value => ({ ...value, fps: Number(event.target.value) as 24 | 30 | 60 }))}><option value="24">24 fps</option><option value="30">30 fps</option><option value="60">60 fps</option></select></label>
        <label>质量<select value={exporter.settings.quality} onChange={event => exporter.setSettings(value => ({ ...value, quality: event.target.value as any }))}><option value="high">高（8 Mbps）</option><option value="medium">中（4 Mbps）</option><option value="low">低（2 Mbps）</option></select></label>
        {exporter.status === 'exporting' && <div className="export-progress"><div><span>正在渲染…</span><b>{exporter.progress}%</b></div><progress value={exporter.progress} max="100" /></div>}
        {exporter.status === 'error' && <p className="export-error">{exporter.error}</p>}
        {exporter.status === 'complete' && <p className="export-success">导出完成，可以下载视频文件。</p>}
      </div>
      <footer>{exporter.status === 'exporting' ? <button className="export-secondary" onClick={exporter.cancel}>取消</button> : <button className="export-secondary" onClick={onClose}>关闭</button>}{exporter.status === 'complete' ? <button className="export-primary" onClick={exporter.download}>下载视频</button> : <button className="export-primary" onClick={() => void exporter.exportVideo()} disabled={exporter.status === 'exporting'}>开始导出</button>}</footer>
    </section>
  </div>
}

export default ExportDialog
