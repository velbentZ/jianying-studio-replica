import type { StickerDefinition } from './types'
const svg = (body: string, color = '#ff6688') => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body.replaceAll('CURRENT', color)}</svg>`)} `
export const STICKER_CATALOG: StickerDefinition[] = [
  { id:'heart', name:'爱心', category:'表情', kind:'emoji', content:'❤️', tags:['爱','喜欢'] },
  { id:'star', name:'星星', category:'表情', kind:'emoji', content:'✨', tags:['闪耀'] },
  { id:'fire', name:'火焰', category:'表情', kind:'emoji', content:'🔥', tags:['热门'] },
  { id:'party', name:'派对', category:'表情', kind:'emoji', content:'🎉', tags:['庆祝'] },
  { id:'laugh', name:'笑脸', category:'表情', kind:'emoji', content:'😂', tags:['表情'] },
  { id:'wow', name:'惊讶', category:'表情', kind:'emoji', content:'😮', tags:['表情'] },
  { id:'sparkle', name:'闪光', category:'装饰', kind:'svg', content:svg('<path fill="CURRENT" d="M50 2 61 39l37 11-37 11-11 37-11-37L2 50l37-11z"/>','#8d8fff'), color:'#8d8fff' },
  { id:'flower', name:'花朵', category:'装饰', kind:'svg', content:svg('<path fill="CURRENT" d="M50 42c-34-46-68 6-19 22-49 16-15 68 19 22 34 46 68-6 19-22 49-16 15-68-19-22z"/>','#ff86b2'), color:'#ff86b2' },
  { id:'circle', name:'圆形', category:'形状', kind:'svg', content:svg('<circle cx="50" cy="50" r="42" fill="CURRENT"/>','#6e9dff'), color:'#6e9dff' },
  { id:'square', name:'方形', category:'形状', kind:'svg', content:svg('<rect x="12" y="12" width="76" height="76" rx="12" fill="CURRENT"/>','#68d9b0'), color:'#68d9b0' },
  { id:'arrow-right', name:'右箭头', category:'箭头', kind:'svg', content:svg('<path fill="CURRENT" d="m58 9 40 41-40 41V65H2V35h56z"/>','#ffd166'), color:'#ffd166' },
  { id:'arrow-up', name:'上箭头', category:'箭头', kind:'svg', content:svg('<path fill="CURRENT" d="m50 2 42 42H67v54H33V44H8z"/>','#ffa55a'), color:'#ffa55a' },
]
export const getSticker = (id: string | null | undefined) => STICKER_CATALOG.find(item => item.id === id) ?? null
