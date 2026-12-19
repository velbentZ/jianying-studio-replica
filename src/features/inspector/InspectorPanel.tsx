import React, { useEffect, useMemo, useState } from 'react';
import type { InspectorMediaType, InspectorPatch, InspectorState } from './types';
import { defaultInspectorState } from './types';
import './inspector.css';

export interface InspectorPanelProps {
  value?: Partial<InspectorState>;
  selectedType?: InspectorMediaType;
  onChange?: (patch: InspectorPatch, next: InspectorState) => void;
  onReset?: () => void;
}

type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
};

function Slider({ label, value, min, max, step = 1, suffix = '', onChange }: SliderProps) {
  return (
    <label className="inspector-slider">
      <span className="inspector-slider__label">{label}</span>
      <input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
      <output>{value}{suffix}</output>
    </label>
  );
}

function mergeState(base: InspectorState, value?: Partial<InspectorState>, selectedType?: InspectorMediaType): InspectorState {
  return {
    ...base,
    ...value,
    type: selectedType ?? value?.type ?? base.type,
    transform: { ...base.transform, ...(value?.transform ?? {}) },
    text: { ...base.text!, ...(value?.text ?? {}) },
    sticker: { ...base.sticker!, ...(value?.sticker ?? {}) },
  };
}

export function InspectorPanel({ value, selectedType, onChange, onReset }: InspectorPanelProps) {
  const [state, setState] = useState<InspectorState>(() => mergeState(defaultInspectorState, value, selectedType));

  useEffect(() => setState(mergeState(defaultInspectorState, value, selectedType)), [value, selectedType]);

  const title = useMemo(() => ({ video: '视频', audio: '音频', text: '文字', sticker: '贴纸', image: '图片' }[state.type]), [state.type]);
  const update = (patch: InspectorPatch) => {
    const next = mergeState(state, patch as Partial<InspectorState>);
    setState(next);
    onChange?.(patch, next);
  };
  const updateTransform = (key: keyof InspectorState['transform'], nextValue: number) => update({ transform: { [key]: nextValue } });

  return (
    <aside className="inspector-panel" aria-label="属性检查器">
      <header className="inspector-panel__header">
        <div>
          <span className="inspector-panel__eyebrow">属性</span>
          <h2>{title}</h2>
        </div>
        <button className="inspector-icon-button" title="重置属性" aria-label="重置属性" onClick={() => {
          const next = mergeState(defaultInspectorState, { type: state.type, name: state.name })
          setState(next)
          onChange?.({ type: state.type, name: state.name, transform: next.transform, speed: next.speed, volume: next.volume, muted: next.muted, filter: next.filter, filterIntensity: next.filterIntensity, text: next.text, sticker: next.sticker }, next)
          onReset?.()
        }}>↺</button>
      </header>
      <div className="inspector-panel__body">
        <section className="inspector-section">
          <div className="inspector-section__title"><span>变换</span><button className="inspector-link" onClick={() => update({ transform: defaultInspectorState.transform })}>重置</button></div>
          <div className="inspector-grid inspector-grid--two">
            <NumberField label="位置 X" value={state.transform.x} suffix=" px" onChange={(v) => updateTransform('x', v)} />
            <NumberField label="位置 Y" value={state.transform.y} suffix=" px" onChange={(v) => updateTransform('y', v)} />
            <NumberField label="缩放" value={state.transform.scale} suffix="%" min={1} max={800} onChange={(v) => updateTransform('scale', v)} />
            <NumberField label="旋转" value={state.transform.rotation} suffix="°" min={-180} max={180} onChange={(v) => updateTransform('rotation', v)} />
          </div>
          <Slider label="不透明度" value={state.transform.opacity} min={0} max={100} suffix="%" onChange={(v) => updateTransform('opacity', v)} />
        </section>

        {(state.type === 'video' || state.type === 'audio') && <section className="inspector-section">
          <div className="inspector-section__title"><span>音频</span></div>
          <Slider label="音量" value={state.volume} min={0} max={200} suffix="%" onChange={(v) => update({ volume: v })} />
          <div className="inspector-switch-row"><span>静音</span><button className={`inspector-switch ${state.muted ? 'is-on' : ''}`} role="switch" aria-checked={state.muted} onClick={() => update({ muted: !state.muted })}><span /></button></div>
          {state.type === 'video' && <Slider label="播放速度" value={state.speed} min={0.1} max={4} step={0.1} suffix="x" onChange={(v) => update({ speed: v })} />}
        </section>}

        {(state.type === 'video' || state.type === 'image') && <section className="inspector-section">
          <div className="inspector-section__title"><span>滤镜</span></div>
          <select aria-label="滤镜" className="inspector-select" value={state.filter} onChange={(e) => update({ filter: e.target.value })}>
            {['原片', '清晰', '电影', '复古', '黑白', '暖阳', '冷调'].map((filter) => <option value={filter} key={filter}>{filter}</option>)}
          </select>
          <Slider label="滤镜强度" value={state.filterIntensity} min={0} max={100} suffix="%" onChange={(v) => update({ filterIntensity: v })} />
        </section>}

        {state.type === 'text' && <section className="inspector-section">
          <div className="inspector-section__title"><span>文字</span></div>
          <textarea aria-label="文字内容" className="inspector-textarea" value={state.text?.content} onChange={(e) => update({ text: { content: e.target.value } })} />
          <div className="inspector-grid inspector-grid--two">
            <label className="inspector-field inspector-field--select"><span>字体</span><select value={state.text?.fontFamily} onChange={(e) => update({ text: { fontFamily: e.target.value } })}><option>系统字体</option><option>苹方</option><option>思源黑体</option><option>霞鹜文楷</option></select></label>
            <NumberField label="字号" value={state.text?.fontSize ?? 48} suffix=" px" min={8} max={300} onChange={(v) => update({ text: { fontSize: v } })} />
          </div>
          <label className="inspector-color"><span>颜色</span><input type="color" value={state.text?.color} onChange={(e) => update({ text: { color: e.target.value } })} /><code>{state.text?.color}</code></label>
          <div className="inspector-button-row"><button className={state.text?.bold ? 'is-active' : ''} onClick={() => update({ text: { bold: !state.text?.bold } })}><strong>B</strong></button><button className={state.text?.italic ? 'is-active' : ''} onClick={() => update({ text: { italic: !state.text?.italic } })}><em>I</em></button>{(['left', 'center', 'right'] as const).map((align) => <button key={align} className={state.text?.align === align ? 'is-active' : ''} onClick={() => update({ text: { align } })}>{align === 'left' ? '≡' : align === 'center' ? '≡' : '≡'}</button>)}</div>
        </section>}

        {state.type === 'sticker' && <section className="inspector-section"><div className="inspector-section__title"><span>贴纸</span></div><label className="inspector-field"><span>表情</span><input value={state.sticker?.emoji} maxLength={4} onChange={(e) => update({ sticker: { emoji: e.target.value } })} /></label><label className="inspector-field inspector-field--select"><span>混合模式</span><select value={state.sticker?.blendMode} onChange={(e) => update({ sticker: { blendMode: e.target.value as NonNullable<InspectorState['sticker']>['blendMode'] } })}><option value="normal">正常</option><option value="screen">滤色</option><option value="multiply">正片叠底</option><option value="overlay">叠加</option></select></label></section>}
      </div>
    </aside>
  );
}

function NumberField({ label, value, min = -9999, max = 9999, suffix, onChange }: { label: string; value: number; min?: number; max?: number; suffix?: string; onChange: (value: number) => void }) {
  return <label className="inspector-field"><span>{label}</span><div className="inspector-number"><input aria-label={label} type="number" min={min} max={max} value={value} onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))} /><small>{suffix}</small></div></label>;
}

export default InspectorPanel;
