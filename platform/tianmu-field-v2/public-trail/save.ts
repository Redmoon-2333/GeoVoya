import { ref, watch } from 'vue'
import { emptyTrail, hasSelection, judge, trail, validExposure, type TrailLog } from './journey'

const key='geovoya:public-trail-v1'
const save=ref<TrailLog>(emptyTrail())
const persistent=ref(false)
export async function checkFilm(data:unknown):Promise<boolean>{
  if(!validExposure(data))return false
  try{
    const im=new Image()
    im.src=data
    await im.decode()
    return im.naturalWidth===480 && im.naturalHeight===320
  }catch{return false}
}

async function restore(value: unknown): Promise<TrailLog> {
  const saved = value as Partial<TrailLog> | null
  const result = emptyTrail()
  if (!saved?.solved || typeof saved.solved !== 'object') return result
  if (typeof saved.message === 'string') result.message = saved.message.slice(0, 180)
  for (const { beat } of trail) {
    const ids = saved.solved[beat.id]
    const needsFilm = beat.id === 'notch-bearing' || beat.id === 'reshoot-king'
    const photo = saved.photos?.[beat.id]
    const validFilm = validExposure(photo)&&await checkFilm(photo)
    if (!hasSelection(beat, ids) || (needsFilm && !validFilm)) {
      // Restore only the valid partial prefix at the next unfinished observation.
      const picks = saved.partial?.[beat.id]
      if (Array.isArray(picks) && (beat.verb === 'order' || beat.verb === 'multi')) {
        let partial: string[] = []
        for (const id of picks) {
          const next = judge(beat, partial, [id])
          if (!next.ok || next.done) break
          partial = next.selection
        }
        if (partial.length) result.partial[beat.id] = partial
      }
      return result
    }
    if (needsFilm && validFilm) {
      result.photos ??= {}
      result.photos[beat.id] = photo
    }
    if (saved.posted!==true && beat.id === 'return-to-sender') return result
    result.solved[beat.id] = ids
  }
  result.posted = saved.posted === true
  return result
}

export async function loadSave(){
  try{
    const raw=localStorage.getItem(key)
    if(raw && raw.length<5_100_000)save.value=await restore(JSON.parse(raw))
    persistent.value=true
  }catch{persistent.value=false}
  watch(save,()=>{
    try{
      const text=JSON.stringify(save.value)
      localStorage.setItem(key,text)
      persistent.value=localStorage.getItem(key)===text
    }catch{persistent.value=false}
  },{deep:true,flush:'sync'})
}
export function useTrailResume(){return {save,persistent}}
