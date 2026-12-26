import raw from './identification.json'
import { core, tasks, challenges } from './botany/itinerary'

export { core, tasks }
export type MethodAsset = typeof raw.assets[number]
export type MethodCard = typeof raw.cards[number]
export interface MethodOption { id: string; text: string }
export interface MethodProgress {
  visited_card_ids: string[]
  completed_question_ids: string[]
  attempt_count: Record<string, number>
}
export const byId = new Map(tasks.map(task => [task.id,task]))

// 老链接和学习档案仍能打开。新版分步记录独立保存，旧题完成数不作为新版实验数据。
const previous: Record<string,string> = {
  L1:'W01', L2:'W02', L3:'W03', L4:'W04', H1:'H01', H2:'H02', Q1:'Q01', Q2:'Q02', C1:'C01', C2:'C02',
}
export function currentId(id: string) {
  if (byId.has(id)) return id
  if (Object.hasOwn(previous,id)) return previous[id]!
  return ({ F:'W03', E:'W04', Y:'Q02', T:'Q01' } as Record<string,string>)[id[0]!] || core[0]!.id
}
export function upgradeCredit(ids: string[]) {
  return [...new Set([...ids, ...ids.filter(id => Object.hasOwn(previous,id)).map(currentId)])]
}
export const methods = {
  version:'4.0',
  default_route:core.map(task => task.id),
  case_tabs:[{ name:'识别挑战', questions: challenges.map(task => task.id) }],
  cards:raw.cards,
  assets:raw.assets,
  references:raw.references as { id:string; title:string; locator?:string; url:string }[],
}
export function safeSource(url: string) { return /^https?:\/\//i.test(url) ? url : undefined }
