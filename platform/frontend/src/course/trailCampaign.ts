import { chapterBeats } from './trailChapters'
import { methodReply, specimenBeats } from './trailSpecimens'
import { stops } from './atlasStory'
import { methods, matchesAnswer } from './methods'
import { methodProgress } from '../modules'
import { recordAnswer } from '../companion'
import type { TrailBeat } from './trailTypes'

const personalPrint:TrailBeat={
  id:'personal-print',title:'把哪一张留给下一组',speaker:'小目',
  voice:'信里还能放一张照片。你最想让下一组重新看看哪一处？',
  task:'从晾着的三张实拍中取走一张，夹进自己的回信。',verb:'pick',freePick:true,
  objects:[
    {id:'photo-floor',label:'林下与地表',kind:'archive',slot:0,variant:12},
    {id:'photo-detail',label:'树干与周边植被',kind:'archive',slot:1,variant:13},
    {id:'photo-canopy',label:'仰视林冠',kind:'archive',slot:2,variant:14},
  ],
  answer:[],success:'你选的这张照片将和信一起送到。',miss:'走近照片，取走自己想寄的那张。',effect:'stamp',
}
export const trail = stops.flatMap((_,station)=>{
  const beats=station===3?specimenBeats:chapterBeats[String(station)]??[]
  const route=station===12?[...beats.slice(0,-1),personalPrint,...beats.slice(-1)]:beats
  return route.map(beat=>({station,beat}))
})
export interface TrailLog {
  solved:Record<string,string[]>
  partial:Record<string,string[]>
  message:string
  posted:boolean
  photos?:Record<string,string>
}
export const emptyTrail=():TrailLog=>({solved:{},partial:{},message:'',posted:false})
export function nextUnsolved(log:TrailLog) {
  const i=trail.findIndex(entry=>!log.solved[entry.beat.id])
  return i===-1?trail.length:i
}
export function judge(beat:TrailBeat, partial:readonly string[], ids:string[]) {
  if(!ids.length || ids.some(id=>!beat.objects.some(obj=>obj.id===id)))return {ok:false,done:false,selection:[...partial]}
  if(beat.freePick)return {ok:true,done:true,selection:[ids[0]!]}
  let selection=[...partial]
  let ok=false
  if(beat.verb==='drag'){
    selection=ids;ok=ids.length===2&&ids.every((id,i)=>beat.answer[i]===id)
  } else if(beat.verb==='multi'){
    ok=beat.answer.includes(ids[0]!)
    if(ok && !selection.includes(ids[0]!))selection.push(ids[0]!)
  } else if(beat.verb==='order'){
    ok=beat.answer[selection.length]===ids[0]
    if(ok)selection.push(ids[0]!)
  } else {
    selection=[ids[0]!];ok=selection[0]===beat.answer[0]
  }
  return {ok,done:ok && selection.length===beat.answer.length,selection:ok?selection:[...partial]}
}
export function recordMethod(beat:TrailBeat, solved:Record<string,string[]>, attempted:string[], accepted:boolean) {
  const info=beat.question
  if(!info || (accepted && !info.complete))return accepted
  const id=methods.default_route[info.index]!
  const q=methods.questions.find(item=>item.question_id===id)!
  const answer=methodReply(info.index,{...solved,[beat.id]:attempted})
  const correct=accepted && matchesAnswer(q,answer)
  methodProgress.value.attempt_count[id]=(methodProgress.value.attempt_count[id]||0)+1
  recordAnswer({question_id:id,answer,correct,attempted_at:new Date().toISOString()})
  if(correct && !methodProgress.value.completed_question_ids.includes(id))methodProgress.value.completed_question_ids.push(id)
  return correct
}
