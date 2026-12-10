export type PassageKind = 'mist' | 'cedar' | 'eave' | 'slate'

export interface Passage {
  kind: PassageKind
  text: string
}

export interface PassageFrame {
  kind: PassageKind
  progress: number
  dolly: number
  sway: number
  lift: number
}

export const stationPassages: readonly Passage[] = [
  { kind: 'mist', text: '带旧照去双峰远眺台，先确定方向' },
  { kind: 'eave', text: '沿岭下行，问山货来自哪片坡' },
  { kind: 'cedar', text: '从山货铺进林，学会认一棵柳杉' },
  { kind: 'eave', text: '合上巡护记录，去老殿核对旧照' },
  { kind: 'mist', text: '带着旧照到半山，找一处能复查的实景' },
  { kind: 'slate', text: '把刚才的观测点放回山地剖面' },
  { kind: 'mist', text: '沿剖面下到茶坡，验证坡向和排水' },
  { kind: 'cedar', text: '从茶垄走回林缘，找到旧照里的老杉' },
  { kind: 'cedar', text: '把历史影像带去活杉观察点，比较哪些现象真能核实' },
  { kind: 'cedar', text: '带着证据沿林缘走，看见竹鞭与新笋' },
  { kind: 'cedar', text: '从新笋看向老银杏，继续追问新枝怎么长出来' },
  { kind: 'eave', text: '带着证据回到山口，给下一组写回信' },
]

const methodPassages: readonly Passage[] = [
  { kind: 'mist', text: '沿整株轮廓靠近枝叶' },
  { kind: 'slate', text: '把枝叶线索带进岩棚，比对三份样片' },
  { kind: 'slate', text: '从配对的样片里挑出可共同支持判断的线索' },
  { kind: 'eave', text: '带着形态线索到檐廊，再想想气味能告诉我们什么' },
  { kind: 'eave', text: '从照片和气味描述继续比较香樟的特征' },
  { kind: 'cedar', text: '把感官线索带到巡护台，交叉核对辨认结果' },
  { kind: 'cedar', text: '用相同的核对方法，追问一株银杏究竟能说明什么' },
  { kind: 'slate', text: '从巡护台走到林缘，区分照片特征与触感' },
  { kind: 'slate', text: '把观察用语放进材料托盘' },
]

export function methodPassage(index: number) { return methodPassages[index] }

export function passageFrame(kind: PassageKind, progress: number): PassageFrame {
  const second = progress >= .5
  const t = second ? (progress - .5) * 2 : progress * 2
  const amount = second ? (1 - t) ** 1.7 : t * t
  return {
    kind, progress,
    dolly: amount * (second ? 2.15 : -2.2),
    sway: amount * (second ? -.68 : 1.06),
    lift: Math.sin(progress * Math.PI) * .16,
  }
}
