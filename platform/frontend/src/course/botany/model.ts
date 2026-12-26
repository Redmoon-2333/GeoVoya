export type Module = '望' | '闻' | '问' | '切' | '识'
export interface Option { id: string; text: string; feedback?: string }
export interface Illustration {
  asset: string
  label: string
  reveal?: string
  // 坐标以去除 EXIF 方向后的原图为准，不含容器里的留白。
  focus?: Box[]
}
export type Box = [left: number, top: number, width: number, height: number]
export interface Mark {
  id: string
  label: string
  asset: string
  boxes: Box[]
}
export interface DetailPoint {
  asset: string
  label: string
  x: number
  y: number
}
export interface Observation extends Illustration {
  note: string
  diagnostic?: boolean
}
export interface RecordRow { label: string; detail: string; result?: string }
export interface Material {
  title: string
  rows: RecordRow[]
  kind?: 'record' | 'reference' | 'fold' | 'comparison'
  simulated?: boolean
  note?: string
}
export interface Plant {
  id: string
  name: string
  scientific: string
  place: string
  traits: string
  similar: string[]
  photos: Observation[]
  sources: string[]
  smell?: string
  texture?: string
  status: 'reference' | 'incomplete'
  needed?: string
}
export interface Step {
  type: 'choice' | 'match' | 'locate' | 'explore' | 'matrix' | 'identify'
  prompt: string
  photos?: Illustration[]
  panorama?: string
  material?: Material
  options?: Option[]
  correct?: string[]
  evidence?: Option[]
  keys?: string[]
  targets?: (Option & { photos?: Illustration[] })[]
  pairs?: Record<string, string>
  regions?: Mark[]
  observations?: Observation[]
  minimum?: number
  candidates?: string[]
  need?: Option[]
  missing?: string[]
  reveal?: Illustration[]
  hints: [direction: string, comparison: string, demonstration: string]
  lesson: string
}
export interface Task {
  id: string
  module: Module
  plant: string
  title: string
  scene: string
  steps: Step[]
  comparison?: boolean
}

export interface Response {
  choice: string[]
  evidence: string[]
  pairs: Record<string, string>
  marks: string[]
}
export const emptyResponse = (): Response => ({ choice: [], evidence: [], pairs: {}, marks: [] })
export const photo = (asset: string, label: string, reveal?: string, focus?: Box[]): Illustration => ({ asset, label, reveal, focus })
export const choices = (...items: [string, string][]): Option[] =>
  items.map(([text, feedback], i) => ({ id: String.fromCharCode(65 + i), text, feedback }))

export function exact(actual: string[], expected: string[]) {
  return actual.length === expected.length && expected.every(id => actual.includes(id))
}
export function evidenceOptions(step: Step, response: Response) {
  return response.choice.includes('unknown') ? step.need || [] : step.evidence || []
}
export function requiredEvidence(step: Step, response: Response) {
  return response.choice.includes('unknown') ? step.missing || [] : step.keys || []
}
export function diagnosticCount(step: Step, visited: string[]) {
  return step.observations?.filter(item => item.diagnostic && visited.includes(item.asset)).length || 0
}
export function ready(step: Step, response: Response, visited: string[]) {
  if (step.material?.kind === 'fold' && !step.material.rows.every((_, i) => visited.includes('card-' + i))) return false
  switch (step.type) {
    case 'explore': return diagnosticCount(step, visited) >= (step.minimum ?? 2)
    case 'locate': return exact(response.marks, step.regions!.map(r => r.id))
    case 'matrix':
    case 'match': return step.options!.every(item => !!response.pairs[item.id])
    default: return response.choice.length === step.correct!.length && response.evidence.length === requiredEvidence(step, response).length
  }
}

// 候选与依据分开验证。配对按条目 ID 校验，调整显示顺序不会改变结果。
export function correct(step: Step, response: Response, visited: string[]) {
  if (!ready(step, response, visited)) return false
  if (step.pairs) return Object.keys(response.pairs).length === Object.keys(step.pairs).length
    && Object.entries(step.pairs).every(([id, value]) => response.pairs[id] === value)
  if (step.correct) return exact(response.choice, step.correct)
    && exact(response.evidence, requiredEvidence(step, response))
  return true
}
export function feedbackFor(step: Step, reply: Response, attempts: number) {
  const hint = step.hints[Math.min(2, Math.max(0, attempts - 1))]!
  if (attempts >= 3 || step.type === 'locate') return hint
  const mistaken = step.options?.find(o => step.pairs ? reply.pairs[o.id] !== step.pairs[o.id]
    : reply.choice.includes(o.id) && !step.correct?.includes(o.id))
  const keys = requiredEvidence(step, reply)
  const evidence = evidenceOptions(step, reply).find(o => reply.evidence.includes(o.id) && !keys.includes(o.id))
  const focus = mistaken?.feedback || evidence?.feedback
  return focus && hint !== focus ? focus + ' ' + hint : hint
}
export function regionAt(step: Step, asset: string, x: number, y: number) {
  return step.regions?.find(region => region.asset === asset
    && region.boxes.some(([l,t,w,h]) => x >= l && x <= l+w && y >= t && y <= t+h))
}
export function describe(step: Step, answer: Response) {
  const text = (list: Option[] = [], id: string) => list.find(item => item.id === id)?.text || ''
  return [
    ...answer.choice.map(id => text(step.options,id)),
    ...answer.evidence.map(id => text(evidenceOptions(step,answer),id)),
    ...Object.entries(answer.pairs).map(([id,to]) => text(step.options,id) + ' → ' + text(step.targets,to)),
    ...answer.marks.map(id => step.regions?.find(item => item.id === id)?.label || ''),
  ].filter(Boolean).join('、')
}
