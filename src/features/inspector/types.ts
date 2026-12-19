export type InspectorMediaType = 'video' | 'audio' | 'text' | 'sticker' | 'image';

export interface TransformState {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

export interface InspectorState {
  type: InspectorMediaType;
  name?: string;
  transform: TransformState;
  speed: number;
  volume: number;
  muted: boolean;
  filter: string;
  filterIntensity: number;
  text?: {
    content: string;
    fontFamily: string;
    fontSize: number;
    color: string;
    align: 'left' | 'center' | 'right';
    bold: boolean;
    italic: boolean;
  };
  sticker?: {
    emoji: string;
    blendMode: 'normal' | 'screen' | 'multiply' | 'overlay';
  };
}

export type InspectorPatch = Partial<Omit<InspectorState, 'transform' | 'text' | 'sticker'>> & {
  transform?: Partial<TransformState>;
  text?: Partial<NonNullable<InspectorState['text']>>;
  sticker?: Partial<NonNullable<InspectorState['sticker']>>;
};

export const defaultInspectorState: InspectorState = {
  type: 'video',
  name: '未命名片段',
  transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 },
  speed: 1,
  volume: 100,
  muted: false,
  filter: '原片',
  filterIntensity: 100,
  text: {
    content: '双击编辑文字',
    fontFamily: '系统字体',
    fontSize: 48,
    color: '#ffffff',
    align: 'center',
    bold: false,
    italic: false,
  },
  sticker: { emoji: '✨', blendMode: 'normal' },
};
