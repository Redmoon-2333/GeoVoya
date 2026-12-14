<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useValleyHost } from '../../sites/valleyHost'
import { AudioLines, BookOpen, Camera, Check, Compass, Feather, Map as MapIcon, Maximize, Minimize, Mountain, RotateCcw, Settings, VolumeX, X, Footprints, Focus, MailOpen, Aperture } from 'lucide-vue-next'
import { bounds, restoreAtTablet, fenceRadius, paths, places, riverX } from '../course/valleyLayout'
import type { ValleyPose, ValleyQuality, createValleyWorld } from '../course/valleyWorld'
import { isLookName, lookNames, looks, decodeLook, type LookName } from '../rendering/outdoor/looks'
import ValleyLeafLens from '../components/ValleyLeafLens.vue'
import ValleyStick from '../components/ValleyStick.vue'
import ValleyFieldGuideCard from '../components/ValleyFieldGuideCard.vue'
import { guideRoute, nextGuideWaypoint } from '../course/valleyGuide'
import { valleyFieldGuide } from '../course/valleyFieldGuide'
import '../valley-walk.css'

interface Visit {
  begun:boolean;posted:boolean;letter:boolean;tea:boolean;branch:boolean;bridge:boolean;ford:boolean
  film:string;trial:string;pose:ValleyPose;name:string
}
const host=useValleyHost()
const {saveKey,standalone,brand,ink}=host
const fresh=():Visit=>({begun:false,posted:false,letter:false,tea:false,branch:false,bridge:false,ford:false,film:'',trial:'',pose:{x:.42,z:26.15,yaw:-.025,pitch:-.035},name:''})
const storageFailure=ref(false)
function read(){
  const blank=fresh()
  let raw:string|null
  try{raw=localStorage.getItem(saveKey)}catch{storageFailure.value=true;return blank}
  try{
    const data=JSON.parse(raw||'null') as Partial<Visit>|null
    if(data && typeof data==='object'){
      const flags=['begun','posted','letter','tea','branch','bridge','ford'] as const
      flags.forEach(key=>{blank[key]=data[key]===true})
      for(const key of ['film','trial'] as const){if(typeof data[key]==='string' && /^data:image\/(webp|png);base64,/.test(data[key]!))blank[key]=data[key]!}
      if(blank.posted && (!blank.film||!blank.letter||!blank.branch))blank.posted=false
      if(data.pose && Number.isFinite(data.pose.yaw)&&Number.isFinite(data.pose.pitch))
        blank.pose=restoreAtTablet(data.pose)??blank.pose
      blank.name=typeof data.name==='string'?data.name.slice(0,260):''
    }
  }catch{/* A new game can start even if browser storage is unavailable. */}
  return blank
}
const root=ref<HTMLElement>(),fullscreen=ref(false)
const trip=ref<Visit>(read())
const mode=ref<'cover'|'walk'|'photo'|'ending'>(trip.value.posted?'ending':trip.value.begun?'walk':'cover')
const canvas=ref<HTMLCanvasElement>(),surfaceKey=ref(0),world=shallowRef<ReturnType<typeof createValleyWorld>>()
const ready=ref(false),failed=ref(false),sound=ref(false),quality=ref<ValleyQuality>('auto')
const sharedLight=decodeLook(host.lighting)
const look=ref<LookName|'studio'>('dawn')
const currentLight=computed(()=>look.value==='studio' ? sharedLight??looks.dawn : looks[look.value])
const studioLink=computed(()=>host.studio(look.value,quality.value,sharedLight))
const lightingOptions=Object.keys(lookNames) as LookName[]
try {
  const stored=localStorage.getItem('geovoya:valley-look')
  if(isLookName(stored))look.value=stored
} catch { /* Keep the default outdoor light if storage is unavailable. */ }
if(sharedLight)look.value='studio'
else if(isLookName(host.lighting))look.value=host.lighting
try{sound.value=localStorage.getItem('geovoya:valley-audio')==='on';const q=localStorage.getItem('geovoya:valley-quality');if(q==='school'||q==='cinema')quality.value=q}catch{/* Optional settings. */}
const pose=shallowRef<ValleyPose>({...trip.value.pose})
const overlay=ref<'map'|'help'|null>(null),tab=ref<'map'|'journal'|'flora'>('map'),reference=ref(false)
const dialogue=ref<{speaker:string;text:string;image?:boolean}|null>(null)
const status=ref(''),exposure=ref(0),walked=ref(false)
let lastSave=0,dirty=false,toastTimer=0,shotTimer=0,generation=0,loading=false,alive=true
const historic=import.meta.env.BASE_URL+'lessons/tianmu/landmarks/dashuwang-2010.webp'
const oldSource='https://commons.wikimedia.org/wiki/File:%E6%AD%BB%E5%8E%BB%E7%9A%84%E5%A4%A7%E6%A0%91%E7%8E%8B_-_King_of_Cryptomeria(Dead)_-_2010.04_-_panoramio.jpg'
const running=computed(()=>mode.value==='walk'||mode.value==='photo')
const dist=(id:keyof typeof places)=>Math.hypot(pose.value.x-places[id][0],pose.value.z-places[id][1])
const station=computed(()=>{
  if(dist('gate')<2.85)return 'gate'
  if(dist('tea')<2.85)return 'tea'
  if(dist('rear')<2.45)return 'rear'
  if(dist('king')<fenceRadius+1.7)return 'king'
  if(dist('view')<2.75)return 'view'
  if(dist('bridge')<2)return 'bridge'
  return null
})
const canPost=computed(()=>trip.value.letter&&trip.value.branch&&!!trip.value.film)
const action=computed(()=>{
  switch(station.value){
    case 'gate':return canPost.value?'把复拍寄给阿芜':trip.value.letter?'重读山口来信':'拾起山口的信'
    case 'tea':return trip.value.tea?'和山姨再聊两句':'向山姨问路'
    case 'rear':return trip.value.branch?'再看枝条的连接处':'顺着绿枝找到它的树干'
    case 'king':return '察看枯干和枝影'
    case 'view':return '观察围栏外的取景位置'
    case 'bridge':return '看看桥边的路标'
    default:return ''
  }
})
const fieldGuide = computed(() => valleyFieldGuide(trip.value))
const guidePoint = shallowRef<readonly [number, number] | null>(null)
const guideMarker = shallowRef({visible:false,x:0,y:0})
let guideTime = 0
const goal = computed(() => {
  if (!trip.value.letter || canPost.value) return places.gate
  if (!trip.value.branch) return places.rear
  return places.view
})
// "Nearby" is not "in range": let the same gate as the interaction decide.
const atGoal=computed(()=>station.value===(goal.value===places.rear?'rear':goal.value===places.view?'view':'gate'))
const aim = computed(() => {
  const point = guidePoint.value
  const dx = goal.value[0]-pose.value.x, dz = goal.value[1]-pose.value.z
  const bearing = point ? Math.atan2(point[0]-pose.value.x,-(point[1]-pose.value.z))-pose.value.yaw : NaN
  return {distance: Math.round(Math.hypot(dx,dz)), angle: Math.atan2(Math.sin(bearing),Math.cos(bearing))}
})
function refreshFieldGuide(p:ValleyPose){
  const now=performance.now()
  if(mode.value!=='walk'||dialogue.value||overlay.value){
    if(guideMarker.value.visible)guideMarker.value={visible:false,x:0,y:0}
    return
  }
  if(now-guideTime<100)return
  guideTime=now
  const point=nextGuideWaypoint(p,goal.value)
  guidePoint.value=point
  const projection=point&&world.value?.projectGuide(...point)
  guideMarker.value=projection&&projection.x>8&&projection.x<92&&projection.y>24&&projection.y<74 ? projection : {visible:false,x:0,y:0}
}
watch([goal,mode,dialogue,overlay],()=>{guideTime=0;refreshFieldGuide(pose.value)})
const directionNames = ['北','东北','东','东南','南','西南','西','西北']
const heading = computed(() => pose.value.yaw * 4 / Math.PI)
const bearings = computed(() => {
  const tick = Math.round(heading.value)
  return [-2,-1,0,1,2].map(i => ({
    label: directionNames[(tick+i+8)%8],
    left: 50+(tick+i-heading.value)*35,
  }))
})
const qualities = [
  {id:'auto', title:'自动', desc:'根据帧率调整画质'},
  {id:'cinema', title:'精细', desc:'高分辨率与林间光束'},
  {id:'school', title:'机房省电', desc:'720p · 约 30 帧上限'},
] as const
const notes = [
  ['W A S D', '移动'], ['Shift', '快跑'], ['鼠标拖动', '环顾'], ['E', '调查或收起'],
  ['F', '举起或收起相机'], ['空格', '拍照'], ['M', '山径手记'], ['Esc', '返回'],
]
function checkFullscreen() { fullscreen.value = !!document.fullscreenElement }
async function toggleFullscreen() {
  try {
    if(document.fullscreenElement) await document.exitFullscreen()
    else await root.value?.requestFullscreen()
  } catch { notify('请用浏览器的全屏键进入全屏。') }
}
const mapLabels=[['gate','山口'],['tea','茶棚'],['bridge','溪桥'],['king','老树']] as const
const mapX=(x:number)=>34+(x-bounds.west)*7.3
const mapZ=(z:number)=>15+(z-bounds.north)*4.15
const riverLine=Array.from({length:56},(_,i)=>{const z=bounds.north+i;return mapX(riverX(z))+','+mapZ(z)}).join(' ')
const routeLines=paths.map(path=>path.map(([x,z])=>mapX(x)+','+mapZ(z)).join(' '))
const suggestedRoute=computed(()=>{
  if(overlay.value!=='map'||atGoal.value)return ''
  const route=guideRoute(pose.value,goal.value)
  return route.length ? [mapX(pose.value.x)+','+mapZ(pose.value.z),...route.map(([x,z])=>mapX(x)+','+mapZ(z))].join(' ') : ''
})
// The paper map has different X and Z scales. Transform its arrow with
// the same scales, or diagonal headings disagree with the highlighted path.
const mapYaw=computed(()=>Math.atan2(7.3*Math.sin(pose.value.yaw),4.15*Math.cos(pose.value.yaw))*180/Math.PI)
function save(){
  if(!dirty)return
  trip.value.pose={...pose.value}
  try{localStorage.setItem(saveKey,JSON.stringify(trip.value));dirty=false;storageFailure.value=false}
  catch{storageFailure.value=true}
  lastSave=performance.now()
}
function changed(){dirty=true;save()}
function speak(speaker:string,text:string,image=false){status.value='';dialogue.value={speaker,text,image}}
function notify(text:string,ms=5200){status.value=text;clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>{status.value=''},ms)}
function advanceBird(){world.value?.cue(!trip.value.letter?'gate':!trip.value.branch?'fork':!trip.value.film?'view':'gate')}
const framed=ref(false)
let retryHint=''
function onMove(p:ValleyPose){
  refreshFieldGuide(p)
  if(mode.value==='photo'){
    framed.value=!!world.value?.aligned()
    if(framed.value && retryHint && status.value===retryHint)status.value=''
  }
  const old=pose.value;pose.value=p
  const moved=Math.hypot(p.x-old.x,p.z-old.z)>.004
  if(moved || Math.abs(old.yaw-p.yaw)>.012 || Math.abs(old.pitch-p.pitch)>.012)dirty=true
  if(Math.hypot(p.x-places.gate[0],p.z-places.gate[1])>3.15)walked.value=true
  if(!trip.value.bridge && dist('bridge')<1.45){trip.value.bridge=true;dirty=true}
  if(!trip.value.ford && Math.hypot(p.x-riverX(-8.5),p.z+8.5)<1.35){trip.value.ford=true;dirty=true}
  if(dirty && performance.now()-lastSave>1800)save()
}
function paused(){world.value?.setEnabled(!overlay.value&&!dialogue.value&&running.value)}
watch([overlay,dialogue,mode],paused,{flush:'sync'})
async function boot(){
  if(!canvas.value || world.value || loading || !running.value || !alive)return
  const run=++generation;loading=true;failed.value=false
  try{
    const {createValleyWorld}=await import('../course/valleyWorld')
    if(!alive || !canvas.value || run!==generation)return
    world.value=createValleyWorld(canvas.value,pose.value,onMove,quality.value,currentLight.value)
    world.value.setSound(sound.value)
    world.value.setPhoto(mode.value==='photo')
    world.value.setEnabled(false)
    await world.value.ready
    if (!alive || run!==generation || !world.value) return
    ready.value=true
    paused()
    advanceBird()
  }catch(error){if(run===generation){disposeWorld();failed.value=true;console.warn('山径暂时无法绘制。',error)}}
  finally{if(run===generation)loading=false}
}
function disposeWorld(){generation++;loading=false;ready.value=false;world.value?.dispose();world.value=undefined}
async function enter(){
  mode.value='walk';trip.value.begun=true;changed();await nextTick();await boot();canvas.value?.focus({preventScroll:true})
}
function lose(){if(world.value)onMove(world.value.getPose());dirty=true;save();dismiss();disposeWorld();failed.value=true;surfaceKey.value++}
function dismiss(){world.value?.leaveBranch();dialogue.value=null;overlay.value=null;reference.value=false;void nextTick(()=>canvas.value?.focus({preventScroll:true}))}
function openMap(which:'map'|'journal'='map'){world.value?.leaveBranch();dialogue.value=null;tab.value=which;overlay.value='map'}
function showHelp(){world.value?.leaveBranch();dialogue.value=null;overlay.value='help'}
function steer(right:number,ahead:number){world.value?.setStick(right,ahead)}
function togglePhoto(){
  if(!running.value||!ready.value||overlay.value||dialogue.value)return
  mode.value=mode.value==='photo'?'walk':'photo';framed.value=false;reference.value=false;status.value=''
  world.value?.setPhoto(mode.value==='photo');canvas.value?.focus({preventScroll:true})
}
function shutter(){
  if(mode.value!=='photo'||!ready.value||dialogue.value||overlay.value)return
  const film=world.value?.expose();if(!film)return
  if(film.aligned){trip.value.film=film.url;advanceBird()}
  else trip.value.trial=film.url
  changed();exposure.value++;clearTimeout(shotTimer)
  shotTimer=window.setTimeout(()=>{exposure.value=0},300)
  retryHint=film.aligned?'':film.hint
  notify(film.hint)
}
function act(){
  if(dialogue.value){dismiss();return}
  if(!ready.value||overlay.value||mode.value!=='walk')return
  switch(station.value){
    case 'gate':
      if(canPost.value){trip.value.posted=true;mode.value='ending';changed();disposeWorld();break}
      trip.value.letter=true;speak('阿芜的信','我找到一张老树的旧照。一枝绿叶横在它胸前，可我一直没弄清那枝叶长在哪里。你愿意去树的另一面看看，再站回围栏外，寄给我一张今天的照片吗？',true);break
    case 'tea':
      trip.value.tea=true;speak('茶棚 · 山姨',trip.value.branch?'你发现枝叶是从旁树伸过来的了？那就把老树和石栏一起拍进照片。阿芜才认得出你站在哪里。':'我认得那道矮石栏。从这里回溪桥，或者沿茶棚后的路踏石过溪，都到得了。过了栏别急着拍，绕到树背面，那枝叶子就不会骗你的眼睛。');break
    case 'rear':
      speak('树后 · 枝条的来路','抬头，从枝梢顺着木质分叉往回看。')
      world.value?.inspectBranch(()=>{
        trip.value.branch=true;changed();advanceBird()
        speak('树后 · 枝条的来路','绿枝和枯干之间露出了一线天空。顺着枝条往回，它接在旁边那棵活树上。这是模型里看到的。只凭旧照，没法确定枝条的归属。')
      });break
    case 'king':speak('树下 · 小目','从这里看，绿枝正好和树干重叠。小目飞向石栏的另一侧，那里能看清枝条连着哪里。');world.value?.cue('rear');break
    case 'view':speak('围栏外 · 岩台','向着老树，把右端那根栏柱留在前景。举起相机，拖动画面调整方向，按快门拍照。');break
    case 'bridge':speak('溪桥 · 路标','桥西的石径通向老树。沿水向上游走，还有一排汀步通往茶棚。');break
    default:notify('走近信匣、茶棚或老树后可以调查。',2100);return
  }
  if(trip.value.posted)return
  changed();if(station.value!=='king')advanceBird()
}
function toggleSound(){sound.value=!sound.value;world.value?.setSound(sound.value);try{localStorage.setItem('geovoya:valley-audio',sound.value?'on':'off')}catch{}}
function setLook(name:LookName|'studio') {
  look.value=name
  world.value?.setLook(currentLight.value)
  if(sharedLight||host.lighting) {
    const lighting=name==='studio'?JSON.stringify(sharedLight):undefined
    host.lightChanged(lighting)
  }
  if(name==='studio')return
  try { localStorage.setItem('geovoya:valley-look',name) } catch { /* Optional. */ }
}
function setQuality(q:ValleyQuality){quality.value=q;world.value?.setQuality(q);try{localStorage.setItem('geovoya:valley-quality',q)}catch{}}
function replay(){trip.value=fresh();pose.value={...trip.value.pose};walked.value=false;reference.value=false;dismiss();void enter()}
function exit(){
  stash()
  if(!standalone){host.home();return}
  dismiss();disposeWorld();mode.value='cover';status.value='';failed.value=false
}
function resume(){
  if(standalone && trip.value.posted){mode.value='ending';return}
  void enter()
}
function keys(e:KeyboardEvent){
  if(e.defaultPrevented || e.ctrlKey||e.metaKey||e.altKey)return
  if(e.code==='Escape'){if(dialogue.value||overlay.value||reference.value)dismiss();else if(mode.value==='photo')togglePhoto();return}
  if(!running.value || !ready.value || e.repeat || (e.target instanceof HTMLElement && /INPUT|TEXTAREA/.test(e.target.tagName)))return
  if(e.code==='KeyM'){e.preventDefault();if(overlay.value)dismiss();else openMap();return}
  if(overlay.value)return
  if(e.code==='KeyE'){e.preventDefault();act();return}
  if(dialogue.value)return
  if(e.code==='KeyF'){e.preventDefault();togglePhoto()}
  if(e.code==='Space'&&mode.value==='photo'){e.preventDefault();shutter()}
}
function stash(){if(world.value)onMove(world.value.getPose());save()}
onMounted(()=>{document.addEventListener('fullscreenchange',checkFullscreen);document.title='溪桥旧影 · 天目寻境';window.addEventListener('keydown',keys);window.addEventListener('pagehide',stash)
  if (mode.value === 'cover') {
    // Fetch the renderer in parallel with the opening illustration. Construct it on entry.
    void import('../course/valleyWorld').catch(() => {})
  } else void boot()
})
onBeforeUnmount(()=>{document.removeEventListener('fullscreenchange',checkFullscreen);alive=false;stash();disposeWorld();clearTimeout(toastTimer);clearTimeout(shotTimer);window.removeEventListener('keydown',keys);window.removeEventListener('pagehide',stash)})
</script>

<template>
  <div ref="root" class="valley-app" :data-quality="quality" :data-look="look" :data-mode="mode" :data-ready="ready" :data-player-x="pose.x.toFixed(2)" :data-player-z="pose.z.toFixed(2)" :data-yaw="pose.yaw.toFixed(4)" :data-pitch="pose.pitch.toFixed(4)" :data-letter="trip.letter" :data-tea="trip.tea" :data-branch="trip.branch" :data-photo="!!trip.film" :data-posted="trip.posted">
    <div class="valley-back"></div>
    <canvas v-if="running" ref="canvas" :key="surfaceKey" class="valley-canvas" :class="{live:ready}" tabindex="0" aria-label="西天目山可步行的三维溪谷，WASD移动，拖动环顾，E调查，F举相机。" @webglcontextlost.prevent="lose"></canvas>
    <div class="valley-wash"></div>
    <div v-if="mode==='cover' || mode==='ending'" class="valley-dust" aria-hidden="true">
      <i v-for="i in 26" :key="i" :style="{left: ((i*37)%95+2)+'%',top: ((i*29)%76+22)+'%',animationDelay: -i*1.37+'s',animationDuration:(8+i%6)+'s'}"></i>
    </div>
    <header class="valley-header">
      <p v-if="ready && mode==='photo' && !overlay" role="status" class="valley-camera-brief" :class="{'valley-message':!!status}">
        {{status || (framed ? '构图吻合，按下快门。' : fieldGuide.phase==='repeat'?'枯干居中，右边栏柱留在框内。':'自由试拍，收起相机可继续调查。')}}
      </p>
      <button class="valley-brand" :aria-label="standalone?'返回溪谷封面':'返回十三站山行'" :title="standalone?'返回溪谷封面':'返回十三站山行'" :disabled="standalone && mode==='cover'" @click="exit">
        <img v-if="brand" :src="brand" alt="GeoVoya"/><Mountain v-else/> <em></em> <span>天目 · 寻境</span>
      </button>
      <div v-if="running && ready && mode==='walk'" class="valley-orientation" aria-label="当前朝向">
        <div><span v-for="tick in bearings" :key="tick.label" :style="{left:tick.left+'%'}">{{tick.label}}</span></div>
        <small v-if="!atGoal && Number.isFinite(aim.angle)" :style="{left: (50+Math.max(-46, Math.min(46,aim.angle*140/Math.PI)))+'%'}">◆</small>
      </div>
      <nav>
        <button v-if="running && ready" class="map-control" title="山径手记（M）" @click="openMap()">
          <MapIcon/>山径手记<kbd>M</kbd>
        </button>
        <button v-if="!running" :title="sound?'关闭环境声':'开启环境声'" :aria-label="sound?'关闭环境声':'开启环境声'" :aria-pressed="sound" @click="toggleSound">
          <AudioLines v-if="sound"/><VolumeX v-else/>
        </button>
        <button title="操作与画质" aria-label="操作与画质" @click="showHelp"><Settings/></button>
        <button v-if="!running" :title="fullscreen?'退出全屏':'全屏'" :aria-label="fullscreen?'退出全屏':'全屏'" @click="toggleFullscreen">
          <Minimize v-if="fullscreen"/><Maximize v-else/>
        </button>
      </nav>
    </header>
    <section v-if="mode==='cover'" class="valley-cover">
      <div class="valley-label"><i></i>西天目山　·　山野调查</div>
      <h1><img v-if="ink" :src="ink" alt="溪桥旧影"/><template v-else>溪桥旧影</template></h1>
      <p>旧照片里，绿枝真长在枯树上吗？<br/>沿溪入林，去树的另一面看看。</p>
      <button class="valley-start" @click="resume"><Footprints/>{{standalone && trip.posted?'查看回信':standalone && trip.begun?'继续山行':'走进山谷'}}</button>
      <a v-if="host.trail" class="public-trail" href="./trail/index.html" :target="storageFailure && trip.begun?'_blank':undefined" rel="noopener" title="十三站山行 · 消失的树荫"><MapIcon/>十三站山行</a>
      <p v-if="standalone && storageFailure" class="standalone-notice" role="status">{{trip.begun?'本页进度未保存，山行将在新页打开。':'浏览器未开放存储，离开本页会丢失进度。'}}</p>
      <p v-else-if="standalone" class="standalone-notice">{{host.trail?'两条路线分别存档':'独立教学样章'}} · 进度只保存在本浏览器</p>
    </section>
    <footer v-if="mode==='cover'" class="valley-foot">
      <a v-if="standalone" href="./credits.txt" target="_blank" rel="noopener noreferrer"><BookOpen/>素材与署名</a>
      <button v-else @click="exit"><Mountain/> 十三站山行</button>
      <span class="desk-guide"><kbd>W A S D</kbd> 行走 <i></i> 拖动鼠标环顾</span>
      <span class="touch-guide">左手移动 · 右手环顾</span>
    </footer>
    <template v-if="running && ready">
      <ValleyStick v-if="!dialogue && !overlay" @move="steer" />
      <div v-if="mode==='walk' && !dialogue && !overlay" class="valley-field-slot">
        <ValleyFieldGuideCard :guide="fieldGuide" :arrived="atGoal" :distance="aim.distance" :angle="aim.angle"
          @map="openMap()" />
      </div>
      <div v-if="mode==='walk' && !dialogue && !overlay && guideMarker.visible" class="valley-waypoint"
        aria-hidden="true" :class="{'by-box':goal===places.gate&&aim.distance<4,'west':guideMarker.x>74}"
        :style="{left:guideMarker.x+'%',top:guideMarker.y+'%'}">
        <span>{{fieldGuide.index}}</span><small>{{ atGoal ? fieldGuide.landmark : '沿步道' }}</small>
      </div>
      <div v-if="mode==='photo'" class="valley-finder" :class="{framed}">
        <div class="valley-crop"><i></i><i></i><i></i><i></i><Focus/>
          <span><Aperture/> 3∶2</span><strong v-if="framed"><Check/> 构图吻合</strong>
        </div>
      </div>
      <figure v-if="reference && mode==='photo'" class="valley-reference"><img :src="historic" alt="2010年的老大树王历史照片"/><figcaption>随信旧照 · 2010.04</figcaption></figure>
      <div v-if="exposure" :key="exposure" class="valley-flash"></div>
      <div v-if="!dialogue && !overlay" class="valley-bottom">
        <p v-if="status && mode!=='photo'" role="status" class="valley-message">{{status}}</p>
        <button v-if="action && mode==='walk'" :key="action" class="valley-action" @click="act"><kbd>E</kbd>{{action}}</button>
        <div v-if="mode==='photo'" class="valley-camera-controls"><button @click="reference=!reference"><BookOpen/>{{reference?'收起旧照':'对照旧照'}}</button><button class="valley-action" @click="shutter"><Camera/>拍照 <kbd>空格</kbd></button><button @click="togglePhoto">收起相机 <kbd>F</kbd></button></div>
      </div>
      <aside v-if="mode==='walk' && !dialogue && !overlay" class="valley-controls"><span v-if="!walked" class="desk-guide"><kbd>W A S D</kbd> 移动　拖动环顾</span><span v-if="!walked" class="touch-guide">拖动画面环顾</span><button @click="togglePhoto"><Camera/> 举相机 <kbd>F</kbd></button></aside>
      <div v-if="dialogue && !overlay" class="valley-dialogue" :class="{'branch-reading':dialogue.speaker==='树后 · 枝条的来路'}" role="dialog" :aria-label="dialogue.speaker">
        <img v-if="dialogue.image" :src="historic" alt="阿芜信中附上的老树旧照"/>
        <div><small><MailOpen v-if="dialogue.image"/><Feather v-else/>{{dialogue.speaker}}</small><p>{{dialogue.text}}</p><button @click="dismiss">收起 <kbd>E</kbd></button></div>
      </div>
    </template>
    <section v-if="mode==='ending'" class="valley-ending">
      <div class="valley-label"><i></i>山口信匣 · 投递完成</div><h1>山里有回音</h1>
      <figure><img :src="trip.film" data-player-film alt="你亲手在溪谷中复拍的老树"/><figcaption>老树与石栏 · 你的复拍底片</figcaption></figure>
      <p>阿芜，我绕去了树背。在复原的溪谷里，绿枝连着邻树。只看那张旧照，我还不能下结论。{{trip.tea?'茶棚的山姨还记得你问过的那条路。':'我顺着溪谷，自己找到了石栏外的机位。'}}</p>
      <div><button class="valley-start" @click="replay"><RotateCcw/>再走一趟</button><button class="valley-text" @click="exit">{{standalone?'返回封面':'回到十三站山行'}}</button></div>
    </section>
    <div v-if="running && !ready" class="valley-loading" role="status"><template v-if="failed"><Mountain/><h2>三维山径暂时无法绘制</h2><p>{{storageFailure?'请保持本页打开，避免丢失线索。':'已取得的线索保存在此浏览器。'}}</p><button @click="boot">重新进入三维</button><button v-if="standalone" @click="exit">返回封面</button><button v-else @click="host.reader">打开实景图文调查</button></template><template v-else><Compass/> 正在展开溪谷…</template></div>
    <div v-if="overlay" class="valley-curtain" @click.self="dismiss">
      <section class="valley-notebook" role="dialog" aria-modal="true" :aria-label="overlay==='map'?'山径手记':'操作与画质'">
        <header><small><Compass/>{{overlay==='map'?'山径手记':'操作与画质'}}</small><button aria-label="关闭" @click="dismiss"><X/></button></header>
        <template v-if="overlay==='map'">
          <nav class="guide-pages"><button :aria-pressed="tab==='map'" @click="tab='map'">手绘山径</button><button :aria-pressed="tab==='journal'" @click="tab='journal'">调查记录</button><button :aria-pressed="tab==='flora'" @click="tab='flora'">辨树</button></nav>
          <template v-if="tab==='map'"><svg viewBox="0 0 397 260" role="img" aria-label="包含当前位置、茶棚、溪桥与老树的路线示意图">
            <defs><pattern id="paperGrid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#a79269" stroke-opacity=".26" /></pattern></defs>
            <rect width="397" height="260" fill="url(#paperGrid)"/>
            <g transform="translate(367 29)"><path d="M0 -17L4 0 0 -3 -4 0Z" fill="#684d32"/><text x="-6" y="15">北</text></g>
            <polyline :points="riverLine" fill="none" stroke="#80aca9" stroke-width="12"/><polyline v-for="line of routeLines" :key="line" :points="line" fill="none" stroke="#987855" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
            <g v-if="suggestedRoute" class="valley-map-path" stroke-linecap="round" stroke-linejoin="round" fill="none">
              <polyline :points="suggestedRoute" stroke="#fff7d8" stroke-width="6.4"/>
              <polyline :points="suggestedRoute" stroke="#1b6553" stroke-width="4.4"/>
              <polyline :points="suggestedRoute" stroke="#ffe9a4" stroke-dasharray="1 7" stroke-width="2"/>
            </g>
            <g v-for="[id,label] in mapLabels" :key="id" :transform="'translate('+mapX(places[id][0])+' '+mapZ(places[id][1])+')'"><circle r="4" fill="#304c38"/><text x="7" y="-6">{{label}}</text></g>
            <text :x="mapX(riverX(-8.5))+4" :y="mapZ(-8.5)-4">石渡</text>
            <g :transform="'translate('+mapX(goal[0])+' '+mapZ(goal[1])+')'"><path d="M0 -9L7 0 0 9 -7 0Z" fill="#dfa242" stroke="#79512b" stroke-width="1.5"/></g>
            <g :transform="'translate('+mapX(pose.x)+' '+mapZ(pose.z)+') rotate('+mapYaw+')'"><circle r="9" fill="#fbf4da"/><path d="M0 -7 L5 5 0 3 -5 5Z" fill="#a54d35"/></g>
          </svg>
          <p class="route-key"><b>{{fieldGuide.index}} · {{fieldGuide.landmark}}</b>
            {{atGoal?'已在调查点附近，收起手记即可操作。':suggestedRoute?'从红箭头出发，沿绿色点线走到金色菱形。':'暂时接不上步道。先回到棕色山径，再看路线。'}}</p></template>
          <ValleyLeafLens v-else-if="tab==='flora'"/>
          <template v-else><ul><li v-if="trip.letter"><Check/>收到阿芜的旧照</li><li v-if="trip.tea"><Check/>在茶棚问过路</li><li v-if="trip.bridge"><Check/>走过木桥</li><li v-if="trip.ford"><Check/>踏过上游汀步</li><li v-if="trip.branch"><Check/>在复原场景中确认绿枝来自邻树</li><li v-if="trip.film"><Check/>找回石栏外的机位</li></ul><p v-if="!trip.letter&&!trip.tea&&!trip.branch">沿途的发现会记在这里。</p><div class="valley-album"><figure v-if="trip.film"><img :src="trip.film" alt="已对位的复拍"/><figcaption>对位的复拍</figcaption></figure><figure v-if="trip.trial"><img :src="trip.trial" alt="最近一次自由试拍"/><figcaption>最近一次试拍</figcaption></figure></div></template>
          <small class="valley-source">溪谷为教学建模。历史照片由 <a :href="oldSource" target="_blank" rel="noopener noreferrer">rheins 拍摄 · CC BY 3.0</a>。</small>
        </template>
        <template v-else>
          <h2 class="valley-picture">画面<a v-if="studioLink" :href="studioLink">山林光影室</a></h2>
          <div class="valley-options">
            <button v-for="q in qualities" :key="q.id" :disabled="q.id==='cinema'&&world?.supportsFine===false" :aria-pressed="quality===q.id" @click="setQuality(q.id)">
              {{q.title}}<span>{{q.desc}}</span>
            </button>
          </div>
          <p v-if="world?.supportsFine===false">此浏览器不支持浮点画面缓冲，当前按机房省电档渲染。</p>
          <div class="valley-mood" :class="{shared:sharedLight}" role="group" aria-label="场景光照">
            <button v-for="name of lightingOptions" :key="name" :aria-pressed="name===look" @click="setLook(name)">
              <i :class="name" aria-hidden="true"></i>{{lookNames[name]}}
            </button>
            <button v-if="sharedLight" :aria-pressed="look==='studio'" @click="setLook('studio')">
              <i class="custom" aria-hidden="true"></i>自定义
            </button>
          </div>
          <div class="valley-tools">
            <button @click="toggleSound"><AudioLines v-if="sound"/><VolumeX v-else/>环境声{{sound?'开':'关'}}</button>
            <button @click="toggleFullscreen"><Maximize/>{{fullscreen?'退出全屏':'全屏'}}</button>
          </div>
          <p class="touch-guide">左手拖动摇杆行走，松开停下。右手拖动画面环顾。靠近线索后轻触调查按钮。</p>
          <p v-if="standalone">本章是教学复原，非实测路线。底片和投递记录只存于本浏览器。<a class="terms" href="./credits.txt" target="_blank" rel="noopener noreferrer">查看素材署名与许可</a></p>
          <h2>键鼠操作</h2>
          <div class="valley-keymap"><span v-for="[key,desc] in notes" :key="key"><kbd>{{key}}</kbd>{{desc}}</span></div>
          <p>也可用 Z / X 转头，PageUp / PageDown 抬头、低头。</p>
        </template>
      </section>
    </div>
    <small v-if="storageFailure && !(standalone && mode==='cover')" class="valley-save-error" role="alert">浏览器未能保存这次进度，请保持页面打开。</small>
  </div>
</template>

<style scoped>
.valley-field-slot { position:absolute; top:65px; left:21px; z-index:8; pointer-events:auto; width: min(415px, calc(100% - 42px)); }
.valley-waypoint { position:absolute; transform:translate(-50%,-80%); pointer-events:none; z-index:4;
  display:grid; justify-items:center; gap:3px; color:#fff5d0; text-shadow:0 2px 5px #101a16; }
.valley-waypoint span { display:grid; place-items:center; width:34px; height:34px; border-radius:100%;
  border:2px solid #fff2b9; background:#22372d; color:#fff3bd; font:700 17px/1 system-ui;
  box-shadow:0 0 7px 2px #ffeea999, 0 0 20px 4px #ffcd5866; }
.valley-waypoint small { background:#10271fc9; border-radius:5px; padding:2px 5px; font-size:11px; }
@media (max-width:700px) {
 .valley-field-slot { top:62px; left:8px; width: min(400px, calc(100% - 16px)); }
}
@media (orientation:landscape) and (max-height:470px) {
 .valley-field-slot { top:52px; width:min(360px,70%); }
}
.valley-waypoint.by-box { --link:42px; transform:translate(var(--link),-76%); }
.valley-waypoint.by-box.west { transform:translate(calc(-100% - var(--link)),-76%); }
.valley-waypoint.by-box:before { content:''; position:absolute; left:calc(0px - var(--link)); top:76%;
  width:calc(var(--link) + 3px); border-top:2px solid #ffeaac; transform-origin:left; transform:rotate(-16deg);
  filter:drop-shadow(0 1px 1px #263329); }
.valley-waypoint.by-box.west:before { left:auto;right:calc(0px - var(--link));transform-origin:right;transform:rotate(16deg) }
.valley-waypoint.by-box:after { content:''; position:absolute; top:calc(76% - 3px); left:calc(0px - var(--link));
  width:6px;height:6px;border-radius:50%;box-shadow:0 0 8px #ffcd58;background:#fff5c3 }
.valley-waypoint.by-box.west:after{left:auto;right:calc(0px - var(--link))}
.valley-waypoint small { white-space:nowrap }
.valley-field-slot{width:min(348px,calc(100% - 42px));top:80px;left:3.7vw}
.route-key b { color:#205443; display:block; font-weight:700; }
@media(max-width:700px){.valley-field-slot{width:calc(100% - 24px);left:12px;top:62px}
  .valley-waypoint.by-box { --link:25px }}
@media(max-height:500px){.valley-field-slot{left:16px;top:52px}
  .valley-waypoint.by-box { --link:27px }}
</style>
