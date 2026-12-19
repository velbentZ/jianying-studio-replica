import type { TextAnimationDefinition, TextAnimationPreset } from './types'

export const TEXT_ANIMATION_CATALOG: TextAnimationDefinition[] = [
  { id: 'none', name: '无动画', description: '保持静态文字', color: '#586170' },
  { id: 'fade-in', name: '淡入', description: '文字柔和出现', color: '#6b9bd1' },
  { id: 'typewriter', name: '打字机', description: '逐字显示文字', color: '#9c79dc' },
  { id: 'bounce', name: '弹跳', description: '文字从下方弹入', color: '#e18e64' },
  { id: 'char-stagger', name: '逐字弹入', description: '每个字符错峰出现', color: '#71bc91' },
  { id: 'zoom-in', name: '缩放进入', description: '文字从小到大出现', color: '#d2729c' },
]

export const getTextAnimation = (id: TextAnimationPreset | null | undefined) => TEXT_ANIMATION_CATALOG.find(item => item.id === id) ?? null
