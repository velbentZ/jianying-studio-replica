import React, { useEffect, useState } from 'react';
import './editor-ui.css';

export type ToolId = 'media' | 'audio' | 'text' | 'stickers' | 'effects' | 'transitions' | 'filters' | 'captions' | 'keyframes';

export interface ToolItem {
  id: ToolId;
  label: string;
  icon?: React.ReactNode;
  badge?: string;
}

const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="editor-icon" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

export const defaultTools: ToolItem[] = [
  { id: 'media', label: '媒体', icon: <Icon><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8" cy="9" r="1.2" /><path d="m4 17 5-5 3 3 2-2 6 6" /></Icon> },
  { id: 'audio', label: '音频', icon: <Icon><path d="M9 18V5l10-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="16" cy="16" r="3" /></Icon> },
  { id: 'text', label: '文本', icon: <Icon><path d="M4 5h16M12 5v14M8 19h8" /></Icon> },
  { id: 'stickers', label: '贴纸', icon: <Icon><path d="M5 3h10l4 4v14H5z" /><path d="M15 3v5h4M8 13h8M8 17h5" /></Icon> },
  { id: 'effects', label: '特效', icon: <Icon><path d="m12 2 1.7 6.3L20 10l-6.3 1.7L12 18l-1.7-6.3L4 10l6.3-1.7z" /><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z" /></Icon> },
  { id: 'transitions', label: '转场', icon: <Icon><path d="M4 7h15M15 4l4 3-4 3M20 17H5m4-3-4 3 4 3" /></Icon> },
  { id: 'filters', label: '滤镜', icon: <Icon><circle cx="12" cy="12" r="8" /><path d="M12 4v16M4 12h16" /></Icon> },
  { id: 'captions', label: '字幕', icon: <Icon><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 11h4M7 15h8M15 11h2" /></Icon> },
  { id: 'keyframes', label: '关键帧', icon: <Icon><path d="M4 18 9 12l4 3 7-9" /><circle cx="4" cy="18" r="1.5" /><circle cx="9" cy="12" r="1.5" /><circle cx="13" cy="15" r="1.5" /><circle cx="20" cy="6" r="1.5" /></Icon> },
];

export interface EditorTopBarProps {
  projectName?: string;
  dirty?: boolean;
  onBack?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onExport?: () => void;
  onNewProject?: () => void;
  onSaveProject?: () => void;
  onHelp?: () => void;
  onWindowClose?: () => void;
  onWindowMinimize?: () => void;
  onWindowMaximize?: () => void;
  onProjectNameChange?: (name: string) => void;
}

export function EditorTopBar({ projectName = '未命名项目', dirty = false, onBack, onUndo, onRedo, onExport, onNewProject, onSaveProject, onHelp, onWindowClose, onWindowMinimize, onWindowMaximize, onProjectNameChange }: EditorTopBarProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(projectName);
  const [openMenu, setOpenMenu] = useState<'file' | 'edit' | 'help' | null>(null);
  useEffect(() => { if (!editing) setName(projectName); }, [editing, projectName]);
  useEffect(() => {
    if (!openMenu) return;
    const close = () => setOpenMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [openMenu]);
  const saveName = () => { setEditing(false); onProjectNameChange?.(name.trim() || '未命名项目'); };
  const toggleMenu = (key: 'file' | 'edit' | 'help') => (event: React.MouseEvent) => {
    event.stopPropagation();
    setOpenMenu(current => current === key ? null : key);
  };
  return <header className="editor-topbar">
    <div className="mac-titlebar">
      <div className="mac-window-controls" aria-label="窗口控制"><button className="mac-dot mac-dot--close" aria-label="关闭窗口" onClick={onWindowClose} /><button className="mac-dot mac-dot--minimize" aria-label="最小化窗口" onClick={onWindowMinimize} /><button className="mac-dot mac-dot--maximize" aria-label="最大化窗口" onClick={onWindowMaximize} /></div>
      <span className="mac-app-title">剪映专业版</span>
      <span className="mac-document-state">{dirty ? '正在编辑' : '已保存到本机'}</span>
    </div>
    <div className="mac-menu-row" role="menubar" aria-label="应用菜单">
      <div className="mac-menu-group">
        <button role="menuitem" aria-expanded={openMenu === 'file'} onClick={toggleMenu('file')}>文件</button>
        {openMenu === 'file' && <div className="mac-menu-dropdown" role="menu">
          <button role="menuitem" onClick={() => { setOpenMenu(null); onNewProject?.(); }}>新建项目</button>
          <button role="menuitem" onClick={() => { setOpenMenu(null); onSaveProject?.(); }}>保存项目…</button>
          <button role="menuitem" onClick={() => { setOpenMenu(null); onExport?.(); }}>导出视频…</button>
        </div>}
      </div>
      <div className="mac-menu-group">
        <button role="menuitem" aria-expanded={openMenu === 'edit'} onClick={toggleMenu('edit')}>编辑</button>
        {openMenu === 'edit' && <div className="mac-menu-dropdown" role="menu">
          <button role="menuitem" disabled={!onUndo} onClick={() => { setOpenMenu(null); onUndo?.(); }}>撤销</button>
          <button role="menuitem" disabled={!onRedo} onClick={() => { setOpenMenu(null); onRedo?.(); }}>重做</button>
        </div>}
      </div>
      <div className="mac-menu-group">
        <button role="menuitem" aria-expanded={openMenu === 'help'} onClick={toggleMenu('help')}>帮助</button>
        {openMenu === 'help' && <div className="mac-menu-dropdown" role="menu">
          <button role="menuitem" onClick={() => { setOpenMenu(null); onHelp?.(); }}>剪映专业版帮助</button>
        </div>}
      </div>
      <span className="mac-menu-spacer" /><span className="mac-workspace-label">专业剪辑工作区</span>
    </div>
    <div className="editor-topbar-main">
      <div className="topbar-left">
        <button className="icon-button ghost" title="返回项目列表" aria-label="返回首页" onClick={onBack}>‹</button>
        <span className="brand-mark" aria-label="剪映">剪映</span>
        <span className="topbar-divider" />
        {editing ? <input autoFocus className="project-name-input" value={name} onChange={e => setName(e.target.value)} onBlur={saveName} onKeyDown={e => e.key === 'Enter' && saveName()} /> : <button className="project-name" onClick={() => setEditing(true)}>{name}<span className="edit-pencil">✎</span>{dirty && <i className="dirty-dot" />}</button>}
      </div>
      <div className="topbar-center" aria-label="编辑历史"><button className="icon-button ghost" title="撤销" disabled={!onUndo} onClick={onUndo}>↶</button><button className="icon-button ghost" title="重做" disabled={!onRedo} onClick={onRedo}>↷</button></div>
      <div className="topbar-right"><button className="collab-button"><span className="avatar-dot">A</span> 邀请协作</button><button className="export-button" onClick={onExport}>导出</button><button className="more-button" aria-label="更多" onClick={onSaveProject} title="保存项目 JSON">•••</button></div>
    </div>
  </header>;
}
export interface ToolRailProps {
  activeTool?: ToolId;
  tools?: ToolItem[];
  onToolChange?: (id: ToolId) => void;
}

export function ToolRail({ activeTool = 'media', tools = defaultTools, onToolChange }: ToolRailProps) {
  return <nav className="tool-rail" aria-label="编辑工具">
    <div className="tool-rail-scroll">{tools.map(tool => <button key={tool.id} className={`tool-item ${activeTool === tool.id ? 'active' : ''}`} onClick={() => onToolChange?.(tool.id)} aria-label={tool.label} aria-pressed={activeTool === tool.id}>
      <span className="tool-icon">{tool.icon}</span><span className="tool-label">{tool.label}</span>{tool.badge && <span className="tool-badge">{tool.badge}</span>}
    </button>)}</div>
    <button className="tool-item settings-item" title="设置"><span className="tool-icon"><Icon><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.5 1.5-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.2h-2.1v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.5-1.5.1-.1A1.7 1.7 0 0 0 9 15a1.7 1.7 0 0 0-1.5-1H7.3v-2.1h.2A1.7 1.7 0 0 0 9 11a1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.5-1.5.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5v-.2h2.1v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.5 1.5-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.2V14h-.2a1.7 1.7 0 0 0-1.4 1z" /></Icon></span><span className="tool-label">设置</span></button>
  </nav>;
}

export interface PanelHeaderProps { title: string; subtitle?: string; onClose?: () => void; actions?: React.ReactNode; }
export function PanelHeader({ title, subtitle, onClose, actions }: PanelHeaderProps) {
  return <div className="panel-header"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><div className="panel-header-actions">{actions}{onClose && <button className="icon-button ghost" onClick={onClose} aria-label="关闭">×</button>}</div></div>;
}

export function EmptyPanel({ title = '还没有素材', description = '导入视频、图片或音频开始创作', actionLabel = '导入素材', onAction }: { title?: string; description?: string; actionLabel?: string; onAction?: () => void }) {
  return <div className="empty-panel"><div className="empty-illustration"><span>＋</span></div><strong>{title}</strong><p>{description}</p>{onAction && <button className="primary-small-button" onClick={onAction}>{actionLabel}</button>}</div>;
}

export function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return <section className="inspector-section"><div className="section-title"><span>{title}</span>{right}</div>{children}</section>;
}

