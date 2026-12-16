import type { TrailBeat, TrailKind, TrailObject } from '../src/course/trailTypes'
import { chapterBeats } from './chapters'

const names=['雨后接站','双峰远眺台','山脚货铺','古道观察廊','老殿檐下','半山观测台','山体剖面台','云下茶坡','老大树王围栏','活杉巡护台','竹林边界','银杏观测点','回程站']
export const stops=names.map((name,index)=>({name,code:String(index+1).padStart(2,'0')}))
export const sections=[{label:'山口接信'},{label:'辨认林木'},{label:'山地取证'},{label:'山口交接'}]
export function sectionOf(i:number){return i<3?0:i===3?1:i<12?2:3}

// A standalone sequence: no imported question bank, external answer record or student identifiers.
const o=(id:string,label:string,kind:TrailKind,slot:number,variant=0,detail?:string):TrailObject=>({id,label,kind,slot,variant,detail})
function observation(id:string,title:string,verb:TrailBeat['verb'],voice:string,task:string,objects:TrailObject[],answer:string[],success:string,miss:string,evidence?:string):TrailBeat{
  return {id,title,verb,voice,task,objects,answer,success,miss,evidence,speaker:'小目'}
}
const specimenBeats:TrailBeat[]=[
  observation('upland-lens','照片里缺了什么','pick','包里有一段落枝。拿它和柳杉观察模型做对照，什么记录能让下一组回到这片坡地？','找到能同时留下树冠、主干和坡位的对象。',
    [o('tag','无名木签','post',0),o('whole-tree','整株柳杉示意','tree',2),o('loose','枝叶标本','branch',1)],['whole-tree'],
    '柳杉示意树的主干向上延伸，冠形上窄下宽。只有一段落枝，不能断定它属于哪棵树。','再找找，有哪件东西能让人看到枝条原来的高度？','观察尺度 · 整株与生境先于局部'),
  observation('find-join','叶片还连着谁','frame','柳杉小枝上的叶子细尖，绕着小枝排列，叶尖向枝梢弯。和桌上的纸样比一比。','按住带叶小枝，观察钻形叶如何着生。',
    [o('joint','叶片与小枝','branch',1,3),o('loose','折叠纸样','sample',3)],['joint'],
    '顺着一根枝条看回去，接在哪里比投影压在哪里更能说明归属。','桌上是折叠的纸样，找一找还连着叶片的小枝。'),
  observation('observe-pair','同一株，两幅图','multi','树冠在远处勾出轮廓，走近才看得见小枝上的叶子。','选一件看整体、一件看局部；别把名称牌当成第三张照片。',
    [o('twig','叶片与小枝','branch',0,3),o('book','名称牌','flag',1),o('crown','柳杉整株轮廓','tree',2)],['crown','twig'],
    '这两幅记录在尺度上互补。标签可以给出线索，不能替代实物。','想一想，哪一件是现成的结论？','双尺度 · 整株轮廓与枝叶细节互补'),
  observation('branch-chain','连起来再看','order','一段散枝很难定来源。沿着树干往外走一遍。','从树干到分枝，再到最外侧的叶片。',
    [o('leaf','末端叶片','sample',0,3),o('bark','树干','bark',1),o('stem','分枝','branch',2)],['bark','stem','leaf'],
    '顺着连续的结构，能核对枝叶属于哪株植物。','从支撑整棵树的部分开始，再往外找。'),
  observation('grain','让纹路现出来','frame','桌上的纸样能演示折痕。想研究树皮纹路，还要看另一件东西。','按住显示纵向纹路的树皮，等镜头稳定。',
    [o('dark','折叠纸样','sample',0),o('cut','纵向裂纹','bark',2,2)],['cut'],
    '纹路是图中能看到的特征，产生纹路的原因还得另找证据。','树皮上的纵向纹路沿木段延伸。','树皮纹路 · 现象与成因分开记'),
  observation('scale','多大才算大','drag','球果离镜头越近，看起来就越大。怎样留下可比的大小记录？','把球果移到带刻度的标尺旁。',
    [o('cone','球果','cone',3),o('bag','未标刻度的篮筐','basket',0),o('gauge','带刻度标尺','stake',2,8,'作为尺度示意，不读取实际数值。')],['cone','gauge'],
    '形状可以从图上比较，尺寸还需要同一尺度的参照。','想量大小，先找一个有刻度的参照。'),
  observation('repeat','风起时，谁不动','pick','明年同学来取同样的景，溪水深浅和枝叶位置都可能变。','选出较稳定的近景参照。',
    [o('stone','路旁岩石','rock',0),o('water','水面反光','stream',2),o('tip','树梢','branch',1,7)],['stone'],
    '靠岩石定近景，还要用远处山脊确认方向。','水位、风和季节都能改变你看到的轮廓。'),
  observation('two-notes','给推测留个位置','drag','笔记写着“树皮纵向开裂，所以此处一定缺水”。但我们只看过纹路。','把“缺水”的解释拖到待查夹。',
    [o('cause','缺水推测','journal',3),o('sure','已证实','post',0),o('check','待查夹','archive',2,2)],['cause','check'],
    '同一种外观可能有多种成因。要判断缺水，至少还要有水分记录和可比样本。','一张纹路图没有记录水分。','证据分级 · 成因要有独立测量'),
  observation('seasons','分清季节和地点','multi','要比两次观察，先弄清拍摄条件。','留下机位和时段两项记录。',
    [o('when','日期与时段','journal',0),o('story','路过的人数','bird',1),o('where','观测点','pin',2)],['when','where'],
    '机位不同会改变遮挡，季节不同会改变叶量，两者都可能改变画面。','哪两项能帮下一组在相近的季节站回这里？'),
  observation('public-notebook','先问从哪来','pick','一份有标签，一份只写着树名。哪份适合让下一组复核？','找到带位置和日期的记录。',
    [o('guess','只写了树名的牌子','post',0),o('dated','日期、位置、取景记录','journal',2)],['dated'],
    '别人能找到原来站的位置，才有机会复核你的判断。','树名是判断，位置和日期才是回到原处的线索。'),
  observation('link-records','给回程留一份索引','order','把这段林路的发现排成一个能让人重走的顺序。','先找地点，再认整株，最后核枝叶。',
    [o('limb','枝叶','branch',0),o('place','机位标记','stake',1),o('tree','整株','tree',2)],['place','tree','limb'],
    '沿着地点、对象、局部特征往下查，下一组就知道从哪里开始。','从能指明地点的标记开始。','复核顺序 · 机位、整株、局部')
]
export const studies=[
 {id:'floor',title:'林下与地表',thumbnail:'./art/floor.webp',detail:'落木、蕨叶与地表覆盖可作为近景参照。'},
 {id:'detail',title:'树干细部',thumbnail:'./art/detail.webp',detail:'循树皮裂隙比较形态，不能据此诊断病因。'},
 {id:'canopy',title:'仰视林冠',thumbnail:'./art/canopy.webp',detail:'观察冠层空隙。云量、季节和机位都会影响亮度。'}
]
const personalPrint:TrailBeat={
  id:'personal-print',title:'把哪幅示意图夹进回信',speaker:'小目',
  voice:'三张都是模拟观察图。你希望下一组留心地表、树干，还是林冠？',
  task:'选一幅随信插图，作为下次观察的提示。',verb:'pick',freePick:true,
  objects:studies.map((s,i)=>o(s.id,s.title,'archive',i,12+i,'模拟插图 · '+s.detail)),
  answer:[],success:'观察提示已夹入信中。',miss:'三幅任选一幅。',effect:'stamp',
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
  draft?:boolean
  photos?:Record<string,string>
}
export const emptyTrail=():TrailLog=>({solved:{},partial:{},message:'',posted:false})
export function validExposure(photo:unknown):photo is string {
  return typeof photo==='string' && photo.length>420 && photo.length<2_500_000 && /^data:image\/(webp|png|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(photo)
}
export function nextUnsolved(log:TrailLog) {
  const i=trail.findIndex(({beat})=>!hasSelection(beat,log.solved[beat.id]))
  return i===-1?trail.length:i
}
// A stale answer (or just an empty array) must not unlock a later station.
export function hasSelection(beat:TrailBeat, ids:unknown):ids is string[] {
  if(!Array.isArray(ids)||!ids.length)return false
  if(beat.freePick)return ids.length===1&&beat.objects.some(obj=>obj.id===ids[0])
  if(ids.length!==beat.answer.length)return false
  return beat.verb==='multi'?beat.answer.every(id=>ids.includes(id)):beat.answer.every((id,i)=>id===ids[i])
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
