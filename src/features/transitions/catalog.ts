import type { TransitionDefinition } from './types'
export const TRANSITION_CATALOG: TransitionDefinition[] = [
  { id: 'fade', name: '淡入淡出', category: '基础', description: '平滑叠化两个片段', color: '#8e86e8' },
  { id: 'cross-dissolve', name: '叠化', category: '基础', description: '电影常用叠化转场', color: '#6b9ed3' },
  { id: 'push-left', name: '向左推移', category: '推移', description: '下一个片段从右侧进入', color: '#58b6a4' },
  { id: 'push-up', name: '向上推移', category: '推移', description: '下一个片段从下方进入', color: '#4da9bb' },
  { id: 'wipe', name: '横向擦除', category: '擦除', description: '以线性遮罩切换画面', color: '#e1a65b' },
  { id: 'radial-wipe', name: '圆形擦除', category: '擦除', description: '以圆形遮罩展开画面', color: '#ce7b9b' },
  { id: 'zoom-in', name: '缩放进入', category: '缩放', description: '快速推近到下一个片段', color: '#d87965' },
  { id: 'zoom-out', name: '缩放退出', category: '缩放', description: '拉远切换到下一个片段', color: '#a57bd0' },
  { id: 'spin', name: '旋转切换', category: '动态', description: '旋转并切换画面', color: '#d1c15e' },
]
export const getTransition = (id?: string | null) => TRANSITION_CATALOG.find(item => item.id === id) ?? null
