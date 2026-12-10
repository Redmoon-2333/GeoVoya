<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AudioLines, BookOpen, Camera, Check, Compass, Feather, FoldVertical, Map as MapIcon, Maximize, Mountain, RotateCcw, VolumeX, X } from 'lucide-vue-next'
import { bounds, canStand, paths, places, riverX } from '../course/valleyLayout'
import type { ValleyPose, ValleyQuality, createValleyWorld } from '../course/valleyWorld'
import '../valley-walk.css'

interface Visit {
  begun:boolean;posted:boolean;letter:boolean;tea:boolean;branch:boolean;bridge:boolean;ford:boolean
  film:string;trial:string;pose:ValleyPose;name:string
}
const saveKey='geovoya:valley-bridge-letter-v1'
const fresh=():Visit=>({begun:false,posted:false,letter:false,tea:false,branch:false,bridge:false,ford:false,film:'',trial:'',pose:{x:0,z:25,yaw:0,pitch:-.10},name:''})
function read(){
  const blank=fresh()
  try{
    const data=JSON.parse(localStorage.getItem(saveKey)||'null') as Partial<Visit>|null
    if(data && typeof data==='object'){
      const flags=['begun','posted','letter','tea','branch','bridge','ford'] as const
      flags.forEach(key=>{blank[key]=data[key]===true})
      for(const key of ['film','trial'] as const){if(typeof data[key]==='string' && /^data:image\/(webp|png);base64,/.test(data[key]!))blank[key]=data[key]!}
      if(blank.posted && (!blank.film||!blank.letter||!blank.branch))blank.posted=false
      if(data.pose && canStand(data.pose.x,data.pose.z)&&Number.isFinite(data.pose.yaw)&&Number.isFinite(data.pose.pitch))blank.pose=data.pose
      blank.name=typeof data.name==='string'?data.name.slice(0,260):''
    }
  }catch{/* A new game can start even if browser storage is unavailable. */}
  return blank
}
const route=useRoute(),router=useRouter(),trip=ref<Visit>(read())
const mode=ref<'cover'|'walk'|'photo'|'ending'>(trip.value.posted?'ending':trip.value.begun?'walk':'cover')
const canvas=ref<HTMLCanvasElement>(),surfaceKey=ref(0),world=shallowRef<ReturnType<typeof createValleyWorld>>()
const ready=ref(false),failed=ref(false),storageFailure=ref(false),sound=ref(false),quality=ref<ValleyQuality>('auto')
try{sound.value=localStorage.getItem('geovoya:valley-audio')==='on';quality.value=localStorage.getItem('geovoya:valley-quality')==='school'?'school':'auto'}catch{/* Optional settings. */}
const pose=shallowRef<ValleyPose>({...trip.value.pose})
const overlay=ref<'map'|'help'|null>(null),tab=ref<'map'|'journal'>('map'),reference=ref(false)
const dialogue=ref<{speaker:string;text:string;image?:boolean}|null>(null)
const status=ref(''),exposure=ref(0),walked=ref(false)
let lastSave=0,dirty=false,toastTimer=0,shotTimer=0,generation=0,loading=false,alive=true
const historic='/lessons/tianmu/landmarks/dashuwang-2010.webp'
const oldSource='https://commons.wikimedia.org/wiki/File:%E6%AD%BB%E5%8E%BB%E7%9A%84%E5%A4%A7%E6%A0%91%E7%8E%8B_-_King_of_Cryptomeria(Dead)_-_2010.04_-_panoramio.jpg'
const running=computed(()=>mode.value==='walk'||mode.value==='photo')
const dist=(id:keyof typeof places)=>Math.hypot(pose.value.x-places[id][0],pose.value.z-places[id][1])
const station=computed(()=>{
  if(dist('gate')<2.85)return 'gate'
  if(dist('tea')<2.85)return 'tea'
  if(dist('rear')<2.45)return 'rear'
  if(dist('king')<3.30)return 'king'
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
const mission=computed(()=>!trip.value.letter?'山口的信匣里，有一封写给后来人的信。':!trip.value.branch?'沿溪寻找旧照里的树，绕到背面查清绿枝的来处。':!trip.value.film?'回到围栏外，给阿芜拍下能对照的照片。':'回山口，把你的底片投进信匣。')
const bearing=computed(()=>['北','东北','东','东南','南','西南','西','西北'][(Math.round(pose.value.yaw*4/Math.PI)+8)%8])
const mapLabels=[['gate','山口'],['tea','茶棚'],['bridge','溪桥'],['king','老树']] as const
const mapX=(x:number)=>34+(x-bounds.west)*7.3
const mapZ=(z:number)=>15+(z-bounds.north)*4.15
const riverLine=Array.from({length:56},(_,i)=>{const z=bounds.north+i;return mapX(riverX(z))+','+mapZ(z)}).join(' ')
const routeLines=paths.map(path=>path.map(([x,z])=>mapX(x)+','+mapZ(z)).join(' '))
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
function onMove(p:ValleyPose){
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
    world.value=createValleyWorld(canvas.value,pose.value,onMove,quality.value)
    world.value.setSound(sound.value);world.value.setPhoto(mode.value==='photo');paused();advanceBird();ready.value=true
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
function togglePhoto(){
  if(!running.value||!ready.value||overlay.value||dialogue.value)return
  mode.value=mode.value==='photo'?'walk':'photo';reference.value=false;status.value=''
  world.value?.setPhoto(mode.value==='photo');canvas.value?.focus({preventScroll:true})
}
function shutter(){
  if(mode.value!=='photo'||!ready.value||dialogue.value||overlay.value)return
  const film=world.value?.expose();if(!film)return
  if(film.aligned){trip.value.film=film.url;advanceBird()}
  else trip.value.trial=film.url
  changed();exposure.value++;clearTimeout(shotTimer)
  shotTimer=window.setTimeout(()=>{exposure.value=0},300)
  notify(film.hint)
}
function act(){
  if(dialogue.value){dismiss();return}
  if(!ready.value||overlay.value||mode.value!=='walk')return
  switch(station.value){
    case 'gate':
      if(canPost.value){trip.value.posted=true;mode.value='ending';changed();disposeWorld();break}
      trip.value.letter=true;speak('阿芜的信','我拍过一棵老树。照片里有一枝绿叶横在它胸前，可我一直没弄清那枝叶长在哪里。你愿意去树的另一面看看，再站回围栏外，寄给我一张今天的照片吗？',true);break
    case 'tea':
      trip.value.tea=true;speak('茶棚 · 山姨',trip.value.branch?'你发现枝叶是从旁树伸过来的了？那就把老树和石栏一起拍进照片。阿芜才认得出你站在哪里。':'我认得那道矮石栏。从这里回溪桥，或者沿茶棚后的路踏石过溪，都到得了。过了栏别急着拍，绕到树背面，那枝叶子就不会骗你的眼睛。');break
    case 'rear':
      speak('树后 · 枝条的来路','抬头，从枝梢顺着木质分叉往回看。')
      world.value?.inspectBranch(()=>{
        trip.value.branch=true;changed();advanceBird()
        speak('树后 · 枝条的来路','绿枝和枯干之间露出了一线天空。顺着枝条往回，它接在旁边那棵活树上。旧照中叠在一起的轮廓，原来属于两棵树。')
      });break
    case 'king':speak('树下 · 小目','从这里看，绿枝正好和树干重叠。小目飞向石栏的另一侧，那里能看清枝条连着哪里。');world.value?.cue('rear');break
    case 'view':speak('围栏外 · 岩台','向着老树，把右端那根栏柱留在前景。按 F 举起相机，拖动鼠标调整方向，按空格拍照。');break
    case 'bridge':speak('溪桥 · 路标','桥西的石径通向老树。沿水向上游走，还有一排汀步通往茶棚。');break
    default:notify('走近信匣、茶棚或老树后可以调查。',2100);return
  }
  if(trip.value.posted)return
  changed();if(station.value!=='king')advanceBird()
}
function toggleSound(){sound.value=!sound.value;world.value?.setSound(sound.value);try{localStorage.setItem('geovoya:valley-audio',sound.value?'on':'off')}catch{}}
function setQuality(q:ValleyQuality){quality.value=q;world.value?.setQuality(q);try{localStorage.setItem('geovoya:valley-quality',q)}catch{}}
function replay(){trip.value=fresh();pose.value={...trip.value.pose};walked.value=false;reference.value=false;dismiss();void enter()}
function exit(){if(world.value)onMove(world.value.getPose());save();void router.push({path:'/',query:route.query.demo?{demo:route.query.demo}:{}})}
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
onMounted(()=>{document.title='溪桥旧影 · 天目寻境';window.addEventListener('keydown',keys);window.addEventListener('pagehide',stash);void boot()})
onBeforeUnmount(()=>{alive=false;stash();disposeWorld();clearTimeout(toastTimer);clearTimeout(shotTimer);window.removeEventListener('keydown',keys);window.removeEventListener('pagehide',stash)})
</script>

<template>
  <div class="valley-app" :data-mode="mode" :data-ready="ready" :data-player-x="pose.x.toFixed(2)" :data-player-z="pose.z.toFixed(2)" :data-yaw="pose.yaw.toFixed(4)" :data-pitch="pose.pitch.toFixed(4)" :data-letter="trip.letter" :data-tea="trip.tea" :data-branch="trip.branch" :data-photo="!!trip.film" :data-posted="trip.posted">
    <div class="valley-back"></div>
    <canvas v-if="running" ref="canvas" :key="surfaceKey" class="valley-canvas" :class="{live:ready}" tabindex="0" aria-label="西天目山可步行的三维溪谷，WASD移动，拖动环顾，E调查，F举相机。" @webglcontextlost.prevent="lose"></canvas>
    <div class="valley-wash"></div>
    <header class="valley-header">
      <button class="valley-brand" title="返回十三站山行" @click="exit"><img src="/story/brand-ivory.webp" alt="GeoVoya"/> <em></em> 天目 · 寻境</button>
      <div v-if="running && ready" class="valley-orientation" aria-label="当前朝向"><i></i><Compass :size="15"/>{{bearing}}<i></i></div>
      <nav v-if="running && ready"><button title="山径手记（M）" @click="openMap()"><MapIcon/>山径手记</button><button title="操作与画质" @click="showHelp"><Maximize/></button></nav>
    </header>
    <section v-if="mode==='cover'" class="valley-cover">
      <div class="valley-label"><i></i>西天目山 · 自由探索样章</div><h1>溪桥旧影</h1>
      <p>一封信，两条过溪的路。<br/>走到那棵老树背后，看看照片里藏着什么。</p>
      <button class="valley-start" @click="enter"><Compass/>走进山谷</button>
    </section>
    <template v-if="running && ready">
      <div v-if="mode==='walk'" class="valley-quest"><small><Feather :size="13"/>阿芜的委托</small><p>{{mission}}</p></div>
      <div v-if="mode==='photo'" class="valley-finder"><div class="valley-crop"><i></i><i></i><i></i><i></i><b>＋</b></div><span>山行相机 · 3∶2</span></div>
      <figure v-if="reference && mode==='photo'" class="valley-reference"><img :src="historic" alt="2010年的老大树王历史照片"/><figcaption>随信旧照 · 2010.04</figcaption></figure>
      <div v-if="exposure" :key="exposure" class="valley-flash"></div>
      <div v-if="!dialogue && !overlay" class="valley-bottom">
        <p v-if="status" role="status" class="valley-message">{{status}}</p>
        <button v-if="action && mode==='walk'" class="valley-action" @click="act"><kbd>E</kbd>{{action}}</button>
        <div v-if="mode==='photo'" class="valley-camera-controls"><button @click="reference=!reference"><BookOpen/>{{reference?'收起旧照':'对照旧照'}}</button><button class="valley-action" @click="shutter"><Camera/>拍照 <kbd>空格</kbd></button><button @click="togglePhoto">收起相机 <kbd>F</kbd></button></div>
      </div>
      <aside v-if="mode==='walk' && !dialogue && !overlay" class="valley-controls"><span v-if="!walked"><kbd>W A S D</kbd> 移动　鼠标拖动环顾</span><button @click="togglePhoto"><Camera/> 举相机 <kbd>F</kbd></button></aside>
      <div v-if="dialogue && !overlay" class="valley-dialogue" role="dialog" :aria-label="dialogue.speaker">
        <img v-if="dialogue.image" :src="historic" alt="阿芜信中附上的老树旧照"/>
        <div><small>{{dialogue.speaker}}</small><p>{{dialogue.text}}</p><button @click="dismiss">收起 <kbd>E</kbd></button></div>
      </div>
    </template>
    <section v-if="mode==='ending'" class="valley-ending">
      <div class="valley-label"><i></i>山口信匣 · 投递完成</div><h1>山里有回音</h1>
      <figure><img :src="trip.film" data-player-film alt="你亲手在溪谷中复拍的老树"/><figcaption>老树与石栏 · 你的复拍底片</figcaption></figure>
      <p>阿芜，我绕去了树背。你照片里的那枝绿叶，接在旁边的活树上。{{trip.tea?'茶棚的山姨还记得你问过的那条路。':'我顺着溪谷，自己找到了石栏外的机位。'}}</p>
      <div><button class="valley-start" @click="replay"><RotateCcw/>再走一趟</button><button class="valley-text" @click="exit">回到十三站山行</button></div>
    </section>
    <div v-if="running && !ready" class="valley-loading" role="status"><template v-if="failed"><Mountain/><h2>三维山径暂时无法绘制</h2><p>已取得的线索保存在此浏览器。</p><button @click="boot">重新进入三维</button><button @click="router.push({path:'/',query:{demo:route.query.demo,mode:'reader'}})">打开实景图文调查</button></template><template v-else><Compass/> 正在展开溪谷…</template></div>
    <div v-if="overlay" class="valley-curtain" @click.self="dismiss">
      <section class="valley-notebook" role="dialog" aria-modal="true" aria-label="山径手记" @keydown.esc="dismiss">
        <header><small>西天目山 · 随身手记</small><button aria-label="合起手记" @click="dismiss"><X/></button></header>
        <template v-if="overlay==='map'">
          <nav><button :aria-pressed="tab==='map'" @click="tab='map'">手绘山径</button><button :aria-pressed="tab==='journal'" @click="tab='journal'">调查记录</button></nav>
          <template v-if="tab==='map'"><svg viewBox="0 0 397 260" role="img" aria-label="包含当前位置、茶棚、溪桥与老树的路线示意图">
            <polyline :points="riverLine" fill="none" stroke="#80aca9" stroke-width="12"/><polyline v-for="line of routeLines" :key="line" :points="line" fill="none" stroke="#987855" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
            <g v-for="[id,label] in mapLabels" :key="id" :transform="'translate('+mapX(places[id][0])+' '+mapZ(places[id][1])+')'"><circle r="4" fill="#304c38"/><text x="7" y="-6">{{label}}</text></g>
            <text :x="mapX(riverX(-8.5))+4" :y="mapZ(-8.5)-4">石渡</text>
            <g :transform="'translate('+mapX(pose.x)+' '+mapZ(pose.z)+') rotate('+pose.yaw*180/Math.PI+')'"><circle r="9" fill="#fbf4da"/><path d="M0 -7 L5 5 0 3 -5 5Z" fill="#a54d35"/></g>
          </svg><p>朱红箭头是你。溪桥和上游石渡都能过河。</p></template>
          <template v-else><ul><li v-if="trip.letter"><Check/>收到阿芜的旧照</li><li v-if="trip.tea"><Check/>在茶棚问过路</li><li v-if="trip.bridge"><Check/>走过木桥</li><li v-if="trip.ford"><Check/>踏过上游汀步</li><li v-if="trip.branch"><Check/>确认绿枝来自邻树</li><li v-if="trip.film"><Check/>找回石栏外的机位</li></ul><p v-if="!trip.letter&&!trip.tea&&!trip.branch">沿途的发现会记在这里。</p><div class="valley-album"><figure v-if="trip.film"><img :src="trip.film" alt="已对位的复拍"/><figcaption>对位的复拍</figcaption></figure><figure v-if="trip.trial"><img :src="trip.trial" alt="最近一次自由试拍"/><figcaption>最近一次试拍</figcaption></figure></div></template>
          <small class="valley-source">溪谷为教学建模。历史照片由 <a :href="oldSource" target="_blank" rel="noopener noreferrer">rheins 拍摄 · CC BY 3.0</a>。</small>
        </template>
        <template v-else><h2>操作与画质</h2><p>WASD 或方向键行走，Shift 快跑。拖动鼠标环顾，或用 Z / X 转头、PageUp / PageDown 抬头低头。E 调查，F 切换相机，空格拍照，M 打开手记。</p>
          <div class="valley-options"><button :aria-pressed="quality==='auto'" @click="setQuality('auto')">自动画质</button><button :aria-pressed="quality==='school'" @click="setQuality('school')">机房省电</button><button @click="toggleSound"><AudioLines v-if="sound"/><VolumeX v-else/>环境声{{sound?'开':'关'}}</button></div>
        </template>
        <button class="valley-close-book" @click="dismiss"><FoldVertical/>合起手记</button>
      </section>
    </div>
    <small v-if="storageFailure" class="valley-save-error" role="alert">浏览器未能保存这次进度，请保持页面打开。</small>
  </div>
</template>
