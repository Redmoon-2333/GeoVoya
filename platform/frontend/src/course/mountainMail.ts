import { inject, type InjectionKey, type Ref } from 'vue'
import { localState } from '../localState'

export const letters = [
  {
    code: '06', item: 0, sender: '茶园主人', place: '雾里的茶坡', subject: '这几天又要下雨了',
    question: '谷底没有风，山脊也留不住水。春茶怕旱，我想把新茶树全栽在谷底，你觉得呢？',
    action: '带去茶园', look: '把连雨和晴风都试一次。你最想让种茶人看到哪一处变化？',
  },
  {
    code: '09', item: 1, sender: '护林员', place: '竹林边', subject: '林外还没见着笋',
    question: '去年我沿着最外面一排竹子做了记号。今天这条线外还没有新笋，能说竹林没往外长吗？',
    action: '带去林缘', look: '在新笋露面之前，地上和地下看到的一样吗？',
  },
  {
    code: '10', item: 3, sender: '村里的小学生', place: '老银杏下', subject: '树下多了个小邻居',
    question: '树边多了一株小银杏。爷爷说这棵树年年结白果，所以它一定是白果长成的。怎么知道爷爷猜得对不对？',
    action: '带去古树旁', look: '比较新枝和老树的关系，哪些线索能说明新枝的来历？',
  },
]

type Draft = { guess: string; quote: string; reply: string }
export type MountainMail = {
  open: boolean
  selected: string
  drafts: Record<string, Draft>
}

export function createMail() {
  const fresh = (): MountainMail => ({
    open: false,
    selected: letters[0]!.code,
    drafts: Object.fromEntries(letters.map(l => [l.code, { guess: '', quote: '', reply: '' }])),
  })
  const state = localState<MountainMail>('mountain-mail-v1', fresh())
  const value = state.value
  if (typeof value?.open !== 'boolean' || !letters.some(l => l.code === value.selected)
    || !letters.every(l => {
      const d = value.drafts?.[l.code]
      return d && [d.guess, d.quote, d.reply].every(x => typeof x === 'string')
    })) state.value = fresh()
  return state
}

// 分开的山货桌与现场页共用一叠来信，切换地点时保留每一封的原稿。
export const mailKey: InjectionKey<Ref<MountainMail>> = Symbol('mountain-mail')
export function useMail() {
  return inject(mailKey)!
}
