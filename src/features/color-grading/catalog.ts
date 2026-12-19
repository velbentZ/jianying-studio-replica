import type { ColorPreset } from './types'

export const COLOR_PRESETS: ColorPreset[] = [
  { id: 'original', name: '原片', description: '保留原始色彩', color: '#657080', values: { exposure: 0, brightness: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0 } },
  { id: 'cinema', name: '电影', description: '压高光、抬阴影，获得电影质感', color: '#667d91', values: { contrast: 12, highlights: -22, shadows: 12, saturation: -8, temperature: -4 } },
  { id: 'warm', name: '暖阳', description: '温暖明亮的人像色彩', color: '#c88d60', values: { exposure: 5, brightness: 4, contrast: 5, temperature: 28, saturation: 10 } },
  { id: 'cold', name: '冷调', description: '清冷通透的蓝色调', color: '#5f8fb4', values: { exposure: 2, contrast: 8, temperature: -28, tint: -4, saturation: 5 } },
  { id: 'vintage', name: '胶片', description: '低饱和复古胶片质感', color: '#a77968', values: { contrast: 8, highlights: -12, shadows: 8, temperature: 18, saturation: -18, tint: 4 } },
  { id: 'night', name: '夜景', description: '压暗画面、保留蓝色氛围', color: '#3d4c79', values: { exposure: -18, brightness: -8, contrast: 18, highlights: -20, shadows: -8, temperature: -18, saturation: -8 } },
]

