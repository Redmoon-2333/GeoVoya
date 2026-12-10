<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, BookOpen, Check, ChevronRight, Compass, Feather, Focus, Image as Photo, MapPin, MousePointer2, RotateCw, X } from 'lucide-vue-next'
import { trail, emptyTrail, judge, nextUnsolved, recordMethod, type TrailLog } from '../course/trailCampaign'
import { stops, sectionOf, sections } from '../course/atlasStory'
import { methods } from '../course/methods'
import { expeditionGuideQuestion } from '../companion'
import { localState } from '../localState'
import { useFieldworkStore } from '../stores/fieldwork'
import type { createAtlasWorld } from '../course/atlasWorld'
import type { WorldPoint } from '../course/trailPlayfield'
import '../trail-game.css'

const route=useRoute(),router=useRouter(),store=useFieldworkStore()
const save=localState<TrailLog>('lost-shade-trail-v1',emptyTrail())
if(!save.value?.solved || !save.value.partial)save.value=emptyTrail()
const firstOpen=computed(()=>nextUnsolved(save.value))
const started=computed(()=>route.query.play==='1' || !!route.query.stop || !!route.query.mission || !!route.query.question)
const ending=computed(()=>started.value && save.value.posted && firstOpen.value===trail.length && route.query.ending==='1')
const index=computed(()=>{
  const named=trail.findIndex(row=>row.beat.id===route.query.step)
  const requested=typeof route.query.stop==='string'?trail.findIndex(row=>stops[row.station]!.code===route.query.stop):-1
  const wanted=named>=0?named:requested>=0?requested:firstOpen.value
  return Math.min(Math.max(0,wanted),firstOpen.value,trail.length-1)
})
const encounter=computed(()=>trail[index.value]!)
const beat=computed(()=>encounter.value.beat)
const station=computed(()=>stops[encounter.value.station]!)
const chapter=computed(()=>sections[sectionOf(encounter.value.station)]!)
const partial=computed(()=>save.value.partial[beat.value.id]??[])
const evidence=computed(()=>trail.filter(row=>save.value.solved[row.beat.id] && row.beat.evidence))
const chosenPrint=computed(()=>store.resources.find(item=>item.id===save.value.solved['personal-print']?.[0]))
const canvas=ref<HTMLCanvasElement>()
const surfaceKey=ref(0)
const world=shallowRef<ReturnType<typeof createAtlasWorld>>()
const points=shallowRef<Record<string,WorldPoint>>({})
const modal=ref<HTMLDialogElement>()
const openLog=ref(false),writing=ref(false),hints=ref(true),equipped=ref(false),ready=ref(false),failure=ref(false)
const hover=ref<string|null>(null),held=ref(0),outcome=ref<''|'miss'|'win'|'partial'>(''),feedback=ref(''),filing=ref(false),filingError=ref('')
const keyFocused=ref<string|null>(null)
const target=computed(()=>beat.value.objects.find(o=>o.id===hover.value))
const last=computed(()=>index.value===trail.length-1)
const controlsText=computed(()=>({pick:'点击物件',order:'按线索依次点击',multi:'收集所需物件',drag:'按住物件拖到现场目标',frame:'在观察位置按住鼠标取景'})[beat.value.verb])
let generation=0,loading=false,alive=true,timer=0
const base=()=>route.query.demo?{demo:route.query.demo}:{}
function go(i:number,replace=true) {
  const dest=trail[Math.max(0,Math.min(i,trail.length-1))]!
  return router[replace?'replace':'push']({path:'/',query:{...base(),play:'1',stop:stops[dest.station]!.code,step:dest.beat.id}})
}
function start(){
  if(firstOpen.value===trail.length)return save.value.posted?showEnding():go(trail.length-1,false)
  return go(firstOpen.value,false)
}
function showEnding(){return router.replace({path:'/',query:{...base(),play:'1',ending:'1'}})}
function backCover(){return router.push({path:'/',query:base()})}
async function replay(){
  if(!save.value.posted)return
  await backCover()
  save.value=emptyTrail();equipped.value=false
  await go(0,false)
}
function reader(){return router.push({path:'/',query:{...base(),mode:'reader',stop:station.value.code,inspect:'1'}})}
function showLog(edit=false){writing.value=edit;modal.value?.showModal();openLog.value=true;if(edit)nextTick(()=>document.getElementById('trail-message')?.focus())}
function closeLog(){modal.value?.close()}
function togglePhoto(){if(!save.value.solved['windfall-letter'])return;equipped.value=!equipped.value;world.value?.equipPhoto(equipped.value)}
function askBird(){document.querySelector<HTMLButtonElement>('.xiaomu-launcher')?.click()}
function resetUi(){
  window.clearTimeout(timer);hover.value=null;held.value=0;outcome.value='';feedback.value='';keyFocused.value=null;points.value={}
}
function positionScene(instant=false){
  if(!world.value || !started.value || ending.value)return
  world.value.setTrail(encounter.value.station,beat.value,instant)
  for(const id of partial.value)world.value.trailFeedback(id,true)
  expeditionGuideQuestion.value=beat.value.question?methods.default_route[beat.value.question.index]:undefined
}
function loseScene(){
  ++generation;loading=false;ready.value=false;world.value?.dispose();world.value=undefined;points.value={};held.value=0
}
function contextLost(){failure.value=true;loseScene();surfaceKey.value++}
async function boot(){
  if(loading || world.value || !alive || !started.value || ending.value || !canvas.value)return
  const token=++generation;loading=true;failure.value=false
  try{
    const {createAtlasWorld}=await import('../course/atlasWorld')
    if(!alive || token!==generation || !canvas.value)return
    world.value=createAtlasWorld(canvas.value,()=>{},()=>{},undefined,{
      use:interact,aim:id=>{hover.value=id},shutter:value=>{held.value=value},points:v=>{points.value=v},
    })
    ready.value=true;positionScene(true);world.value.equipPhoto(equipped.value)
  }catch(err){if(token===generation){console.warn('三维山径未能打开',err);failure.value=true;loseScene()}}
  finally{if(token===generation)loading=false}
}
async function archive(){
  if(filing.value)return
  if(save.value.posted){await showEnding();return}
  filing.value=true;filingError.value=''
  try{
    const {archiveTrail}=await import('../course/trailReport')
    await archiveTrail(store,save.value)
    save.value.posted=true
    await showEnding()
  }catch(err){filingError.value=err instanceof Error?err.message:'寄件尚未保存。'}
  finally{filing.value=false}
}
function advance(){
  if(openLog.value){timer=window.setTimeout(advance,300);return}
  if(last.value){void archive();return}
  void go(index.value+1)
}
function interact(ids:string[]){
  if(!ready.value || openLog.value || ending.value || outcome.value==='win' || filing.value || filingError.value)return
  const here=beat.value
  const result=judge(here,partial.value,ids)
  let ok=result.ok
  if(!ok || result.done){
    const response=result.done?result.selection:[...partial.value,...ids]
    ok=recordMethod(here,save.value.solved,response,ok)
  }
  const id=ids[ids.length-1]!
  if(ok && result.done && here.verb==='frame' && (here.id==='reshoot-king' || here.id==='notch-bearing')){
    const exposed=world.value?.exposeFilm(id)
    if(exposed){save.value.photos??={};save.value.photos[here.id]=exposed}
  }
  world.value?.trailFeedback(id,ok,ok?here.effect:undefined)
  if(!ok){outcome.value='miss';feedback.value=here.miss;return}
  if(!result.done){
    save.value.partial[here.id]=result.selection
    outcome.value='partial'
    feedback.value=(here.objects.find(o=>o.id===id)?.label||'线索')+' · 已记录 '+result.selection.length+' / '+here.answer.length
    return
  }
  save.value.solved[here.id]=result.selection
  delete save.value.partial[here.id]
  outcome.value='win';feedback.value=here.freePick?'你把「'+here.objects.find(o=>o.id===id)?.label+'」夹进了信封。':here.success
  // Remain on the same committed route while the world reacts and the reply is read.
  const delay=window.matchMedia('(prefers-reduced-motion: reduce)').matches?1350:Math.max(2100,Math.min(4300,feedback.value.length*74))
  timer=window.setTimeout(advance,delay)
}
function keyDown(e:KeyboardEvent){
  if(!started.value || ending.value || openLog.value || document.querySelector('.guide-panel') ||
      (e.target instanceof HTMLElement && /INPUT|TEXTAREA|BUTTON|A/.test(e.target.tagName)))return
  if(e.key.toLowerCase()==='j'){e.preventDefault();showLog();return}
  if(e.key.toLowerCase()==='f'){e.preventDefault();togglePhoto();return}
  if(e.key.toLowerCase()==='h'){hints.value=!hints.value;return}
  if(ready.value && ['w','s'].includes(e.key.toLowerCase())){e.preventDefault();world.value?.trailStep(e.key.toLowerCase()==='w'?.32:-.32);return}
  if(!ready.value || !['ArrowLeft','ArrowRight','Enter',' '].includes(e.key))return
  e.preventDefault()
  const objects=beat.value.objects
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    const i=objects.findIndex(o=>o.id===keyFocused.value)
    keyFocused.value=objects[(i+(e.key==='ArrowLeft'?-1:1)+objects.length)%objects.length]!.id
    world.value?.trailAim(keyFocused.value)
  }else if(!e.repeat){const id=keyFocused.value||hover.value;if(id)world.value?.trailKey(id,true)}
}
function keyUp(e:KeyboardEvent){if([' ','Enter'].includes(e.key) && keyFocused.value)world.value?.trailKey(keyFocused.value,false)}
watch([started,ending,()=>beat.value.id],async()=>{
  resetUi()
  document.title=(started.value?(ending.value?'回信已寄出':beat.value.title):'消失的树荫')+' · 天目寻境'
  if(!started.value || ending.value){expeditionGuideQuestion.value=undefined;loseScene();return}
  await nextTick()
  if(world.value)positionScene();else await boot()
},{flush:'post',immediate:true})
onMounted(()=>{
  if(started.value && !ending.value && save.value.solved[beat.value.id] && firstOpen.value<trail.length)void go(firstOpen.value)
  else if(started.value && save.value.posted && firstOpen.value===trail.length && !ending.value)void showEnding()
  else void boot()
  window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp)
})
onBeforeUnmount(()=>{alive=false;window.clearTimeout(timer);loseScene();expeditionGuideQuestion.value=undefined;window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp)})
</script>

<template>
  <div class="trail-game" :data-beat="beat.id" :data-station="station.code" :data-ready="ready" :data-solved="Object.keys(save.solved).length" :data-state="outcome">
    <div class="trail-matte"></div>
    <canvas v-if="started && !ending" :key="surfaceKey" ref="canvas" class="trail-canvas" :class="{live:ready}" tabindex="0" aria-label="可操作的三维山径，滚轮走近，左右键寻找物件，空格操作；拖放时分别选中起点和终点。" @wheel.prevent="world?.trailStep($event.deltaY<0?.35:-.35)" @webglcontextlost.prevent="contextLost"/>
    <div class="trail-vignette" :class="{playing:started}"></div>
    <header class="trail-top">
      <button class="trail-brand" aria-label="返回封面" @click="backCover"><img src="/story/brand-ivory.webp" alt="GeoVoya"/><i></i><span>天目 · 寻境</span></button>
      <nav><button v-if="started && !ending" title="给小目提问" @click="askBird"><Feather/>问小目</button><button @click="showLog()"><BookOpen/>行囊</button></nav>
    </header>
    <section v-if="!started" class="trail-title">
      <div class="trail-eyebrow"><i></i>西天目山 · 山野调查故事</div>
      <h1>消失的树荫<span>天目</span></h1>
      <p>“你能回到老照片里的位置，<br/>替我看看那棵树吗？”</p>
      <button class="trail-primary" @click="start">{{firstOpen===trail.length?'查看已寄回信':firstOpen?'接着上回走':'进入山谷'}}<ArrowRight/></button>
      <RouterLink class="trail-walk-link" :to="{path:'/',query:{...base(),walk:'1'}}">自由行走样章 · 溪桥旧影</RouterLink>
    </section>
    <template v-else-if="ending">
      <section class="trail-ending"><div class="trail-eyebrow"><Feather/> 山口 · 回程</div><h1>回信已寄出</h1>
        <p>小目沿着来时的溪谷飞走了。阿芜拆开信，会先看到你选的那张照片。</p>
        <div class="trail-film-pair"><figure v-if="save.photos?.['reshoot-king']"><img :src="save.photos['reshoot-king']" alt="玩家在三维场景中拍摄的老大树王"/><figcaption>你的复拍<br/><strong>围栏里的老树</strong></figcaption></figure>
        <figure v-if="chosenPrint"><img :src="chosenPrint.thumbnail" :alt="chosenPrint.title"/><figcaption>随信实拍<br/><strong>{{chosenPrint.title}}</strong></figcaption></figure></div>
        <blockquote v-if="save.message">{{save.message}}</blockquote>
        <button class="trail-primary" @click="showLog()">翻看一路的发现 <BookOpen/></button>
        <button class="trail-replay" @click="replay">重走山径 <RotateCw :size="14"/></button>
      </section>
    </template>
    <template v-else>
      <section class="trail-objective" :key="beat.id">
        <div class="trail-eyebrow"><MapPin/>{{chapter.label}}　/　{{station.name}}</div>
        <h1>{{beat.title}}</h1><p>{{beat.task}}</p>
        <div v-if="beat.verb==='order'||beat.verb==='multi'" class="trail-counter" :aria-label="'收集进度 '+partial.length+' / '+beat.answer.length"><i v-for="n in beat.answer.length" :key="n" :class="{filled:outcome==='win'||n<=partial.length}"></i></div>
      </section>
      <div v-if="ready" class="trail-marks" aria-hidden="true">
        <template v-for="obj in beat.objects" :key="obj.id">
          <i v-if="points[obj.id]?.visible" :data-prop="obj.id" :class="{hot:hover===obj.id,used:partial.includes(obj.id),muted:!hints}" :style="{left:points[obj.id]!.x+'%',top:points[obj.id]!.y+'%'}"></i>
        </template>
      </div>
      <div v-if="held>0" class="trail-shutter" :style="{left:(points[hover||'']?.x??50)+'%',top:(points[hover||'']?.y??50)+'%','--fill':(360*held)+'deg'}"><Focus/></div>
      <div v-if="hover && target && ready && !outcome.match(/win/) && points[hover]?.visible" class="trail-object-name" :style="{left:points[hover]!.x+'%',top:points[hover]!.y+'%'}"><span>{{target.label}}</span><small v-if="target.detail">{{target.detail}}</small></div>
      <div class="trail-subtitle" role="status" aria-live="polite" :data-result="outcome">
        <div><i></i>{{ outcome==='win'?'山中回音':outcome==='miss'?'小目的提醒':outcome==='partial'?'随身手记':(beat.speaker||'小目') }}</div>
        <p>{{feedback||beat.voice}}</p>
      </div>
      <div class="trail-kit" v-if="ready">
        <button v-if="save.solved['windfall-letter']" title="抬起或放下手中的老照片 (F)" :aria-pressed="equipped" @click="togglePhoto"><Photo/>{{equipped?'放下旧照':'举起旧照'}}<kbd>F</kbd></button>
        <button v-if="last && outcome!=='win'" data-write-letter @click="showLog(true)"><Feather/>给阿芜留言</button>
        <small><MousePointer2/>{{controlsText}}</small>
      </div>
      <div v-if="equipped && ready" class="trail-credit">老大树王 · 2010.04　rheins / CC BY 3.0</div>
      <div v-if="!ready || filingError" class="trail-loading" role="status">
        <template v-if="filingError"><h2>回信还在行囊里</h2><p>{{filingError}}</p><button @click="archive">再次投递</button></template>
        <template v-else-if="failure"><h2>此时无法绘制三维山径</h2><p>已取得的线索保存在这台电脑上。</p><button @click="boot"><RotateCw/>重新进入三维</button><button @click="reader">进入实景图文调查</button></template>
        <template v-else><Compass class="trail-compass"/>正在进入山谷…</template>
      </div>
    </template>
    <dialog ref="modal" class="trail-log" @close="openLog=false" @click="$event.target===modal && closeLog()">
      <section><header><div><div class="trail-eyebrow">西天目山 · 随身手记</div><h2>{{writing?'给阿芜留一句话':'我的行囊'}}</h2></div><button data-close-log aria-label="收起行囊" @click="closeLog"><X/></button></header>
        <div v-if="writing"><label for="trail-message">这一路上，你想让她回来再看什么？</label><textarea id="trail-message" v-model="save.message" maxlength="700" rows="4" placeholder="写下自己的发现或仍想追问的事……"></textarea><button class="trail-primary" @click="closeLog">把留言折进信里 <Check/></button></div>
        <template v-else><p v-if="!evidence.length">山口捡到的第一封信，会成为这次调查的起点。</p>
          <ol v-else><li v-for="item in evidence" :key="item.beat.id"><ChevronRight/>{{item.beat.evidence}}</li></ol>
          <div v-if="save.photos?.['reshoot-king']" class="trail-film-proof"><figure><img src="/lessons/tianmu/landmarks/dashuwang-2010.webp" alt="2010年4月历史照片"/><figcaption>阿芜寄来的旧照 · 2010</figcaption></figure><figure><img :src="save.photos['reshoot-king']" alt="自己的虚拟现场复拍底片"/><figcaption>你的复拍 · 虚拟现场</figcaption></figure></div>
          <p v-if="chosenPrint">随信照片 · {{chosenPrint.title}}</p><p v-if="save.message">「{{save.message}}」</p>
          <div v-if="started && !ending && ready" class="trail-log-tools"><button @click="hints=!hints"><Focus/>{{hints?'隐藏':'标出'}}可触碰的位置</button><button v-if="!save.posted" @click="writing=true"><Feather/>写一句随信留言</button></div>
          <div class="trail-key-guide">拖动空地环顾，滚轮或 <kbd>W</kbd><kbd>S</kbd> 走近与退后。<br/><kbd>←</kbd><kbd>→</kbd> 寻找物件　<kbd>空格</kbd> 操作或按住取景　<kbd>J</kbd> 行囊</div>
          <p class="trail-sources">地形为教学场景。随信历史影像来自 <a href="https://commons.wikimedia.org/wiki/File:%E6%AD%BB%E5%8E%BB%E7%9A%84%E5%A4%A7%E6%A0%91%E7%8E%8B_-_King_of_Cryptomeria(Dead)_-_2010.04_-_panoramio.jpg" target="_blank" rel="noopener">rheins / CC BY 3.0</a>，当代照片由项目组提供。</p>
          <button class="trail-secondary" @click="closeLog();reader()">进入实景调查与课程资料 <ArrowRight/></button>
        </template>
      </section>
    </dialog>
  </div>
</template>
