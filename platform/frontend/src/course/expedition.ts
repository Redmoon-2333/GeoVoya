export type PropKind = 'letter' | 'lookout' | 'market' | 'window' | 'samples' | 'cabinet' | 'patrol' | 'materials' | 'folio' | 'profile' | 'tea' | 'photos' | 'bamboo' | 'roots' | 'return'

export interface ExpeditionButton {
  id: string
  label: string
  picked?: boolean
  disabled?: boolean
  image?: string
}

export interface ExpeditionPhoto {
  src: string
  label: string
}

export interface ExpeditionFace {
  id: string
  kind: PropKind
  title: string
  detail?: string
  photos?: ExpeditionPhoto[]
  buttons: ExpeditionButton[]
  result?: 'correct' | 'retry'
  feature?: number
  records?: readonly boolean[]
}

export const expeditionStops = [
  { code: '00', name: '雨后接站', kind: 'letter', z: 20, x: -1.4, image: '/lessons/tianmu/landmarks/xianrending-view-3.webp' },
  { code: '01', name: '双峰远眺台', kind: 'lookout', z: 10, x: -.7, image: '/lessons/tianmu/landmarks/xianrending-view-1.webp' },
  { code: '02', name: '山脚货铺', kind: 'market', z: 0, x: -1.8, image: '/lessons/tianmu/landmarks/xianrending-view-1.webp' },
  { code: '03', name: '古道巡护路线', kind: 'window', z: -10, x: -1.1, image: '/story/forest-steps.webp' },
  { code: '04', name: '老殿檐下', kind: 'folio', z: -47, x: 1.2, image: '/lessons/tianmu/landmarks/chanyuan.webp' },
  { code: '05', name: '半山观测台', kind: 'lookout', z: -56, x: -1.8, image: '/lessons/tianmu/landmarks/xianrending-view-2.webp' },
  { code: '05A', name: '山体剖面台', kind: 'profile', z: -64, x: 1.8, image: '/lessons/tianmu/landmarks/xianrending-view-2.webp' },
  { code: '06', name: '云下茶坡', kind: 'tea', z: -74, x: -1.1, image: '/lessons/tianmu/landmarks/xianrending-view-2.webp' },
  { code: '07', name: '老大树王围栏', kind: 'photos', z: -85, x: -1.5, image: '/lessons/tianmu/landmarks/dashuwang-team.webp' },
  { code: '08', name: '活杉巡护台', kind: 'patrol', z: -94, x: .9, image: '/lessons/tianmu/landmarks/cedar-12.webp' },
  { code: '09', name: '竹林边界', kind: 'bamboo', z: -105, x: -1.2, image: '/lessons/tianmu/landmarks/tianmu-forest-1.webp' },
  { code: '10', name: '银杏观测点', kind: 'roots', z: -116, x: -1.1, image: '/lessons/tianmu/landmarks/tianmu-tree.webp' },
  { code: '11', name: '回程站', kind: 'return', z: -129, x: -1.6, image: '/lessons/tianmu/landmarks/xianrending-view-3.webp' },
] as const satisfies readonly { code: string; name: string; kind: PropKind; z: number; x: number; image: string }[]

export const methodPlaces = [
  ['雾窗 · 整株', 'window'], ['雾窗 · 观察镜', 'window'], ['岩棚 · 样片架', 'samples'],
  ['岩棚 · 线索扣', 'samples'], ['檐廊 · 闻香柜', 'cabinet'], ['檐廊 · 观察框', 'cabinet'],
  ['巡护台 · 候选签', 'patrol'], ['巡护台 · 远望夹', 'patrol'], ['林缘 · 岩座', 'materials'],
  ['林缘 · 材料托盘', 'materials'],
] as const

export const productNotes = [
  '茶袋上写着「天目青顶」，沿记号可以找到茶坡。',
  '石笋干来自笋。下山前，还会遇到一条正在变化的竹林边界。',
  '山核桃是临安传统物产之一。',
  '新三宝之一。记下白果，稍后到银杏观测点看树基部。',
  '药枣是临安新三宝之一。',
  '猕猴桃是临安新三宝之一。',
]
