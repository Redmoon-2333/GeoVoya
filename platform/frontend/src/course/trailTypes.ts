export type TrailKind = 'letter'|'ridge'|'tree'|'branch'|'cone'|'bark'|'root'|'sample'|'plant'|'rain'|'stream'|'bridge'|'camera'|'stake'|'rock'|'bamboo'|'ginkgo'|'flag'|'journal'|'bird'|'basket'|'lens'|'archive'|'soil'|'pin'|'post'
export interface TrailObject {
  id: string
  label: string
  kind: TrailKind
  slot: number
  variant?: number
  detail?: string
}
export interface TrailBeat {
  id: string
  title: string
  voice: string
  task: string
  speaker?: string
  verb: 'pick'|'order'|'multi'|'drag'|'frame'
  objects: TrailObject[]
  answer: string[]
  success: string
  miss: string
  evidence?: string
  freePick?: boolean
  effect?: 'rain'|'soil'|'canopy'|'flash'|'stamp'|'bird'
  question?: { index: number; complete: boolean }
}
export interface TrailStageConfig {
  key: string
  origin: { x:number; y:number; z:number }
  targets: { id:string; label:string; kind:TrailKind; position:[number,number,number]; variant?:number; scale?:number }[]
  effect?: TrailBeat['effect']
}
