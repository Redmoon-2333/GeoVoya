<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Camera, Footprints, Map, Mountain, Sun } from 'lucide-vue-next'
import { surveyTrees, type SurveyPoint } from '../course/quadratGeometry'
import type { ForestView, ForestState, createQuadratScene } from '../course/quadratScene'

const props=defineProps<ForestState>()
const emit=defineEmits<{ground:[p:SurveyPoint];tree:[id:number];cell:[x:number,y:number]}>()
const canvas=ref<HTMLCanvasElement>()
const ready=ref(false),fallback=ref(false),view=ref<ForestView>('ridge'),late=ref(false),full=ref(false)
const shell=ref<HTMLElement>(),plan=ref<SVGSVGElement>(),cursor=ref<SurveyPoint>({x:5,z:5}),keys=ref(false)
let scene:ReturnType<typeof createQuadratScene>|undefined,alive=true
const views=[{id:'ridge',text:'全景',icon:Mountain},{id:'walk',text:'入林',icon:Footprints},{id:'plan',text:'俯视',icon:Map}] as const
const subplots=Array.from({length:16},(_,i)=>({x:i%4+1,z:Math.floor(i/4)+1}))
const points=computed(()=>props.corners.map(p=>p.x+','+p.z).join(' '))
const state=():ForestState=>({...props,cursor:keys.value&&Number.isFinite(cursor.value.x)&&Number.isFinite(cursor.value.z)?cursor.value:null})
watch(()=>[props.corners,props.closed,props.counted,props.active,props.mode,props.layer,props.side,props.canopyPoint,props.editingCorner,cursor.value,keys.value],()=>scene?.sync(state()),{deep:true,flush:'post'})
watch(()=>props.editingCorner,i=>{
  if(i==null || !props.corners[i])return
  cursor.value={...props.corners[i]!}
  if(!fallback.value)setView('plan')
})
onMounted(async()=>{
  document.addEventListener('fullscreenchange',fullscreenChanged)
  try{
    const {createQuadratScene:mount}=await import('../course/quadratScene')
    if(!alive||!canvas.value)return
    scene=mount(canvas.value,p=>emit('ground',p),id=>emit('tree',id),(x,z)=>emit('cell',x,z))
    scene.sync(state());ready.value=true
  }catch{if(alive)fallback.value=true}
})
onBeforeUnmount(()=>{
  alive=false;document.removeEventListener('fullscreenchange',fullscreenChanged);scene?.dispose()
})
function setView(mode:ForestView){view.value=mode;scene?.aim(mode);canvas.value?.focus({preventScroll:true})}
function changeSun(){late.value=!late.value;scene?.setSun(late.value)}
function lost(e:Event){if(alive){e.preventDefault();fallback.value=true}}
function fullscreenChanged(){full.value=document.fullscreenElement===shell.value}
async function toggleSize(){
  if(document.fullscreenElement)await document.exitFullscreen()
  else if(shell.value?.requestFullscreen)await shell.value.requestFullscreen().catch(()=>{})
}
function moveCursor(dx:number,dz:number){cursor.value={x:Math.max(-4,Math.min(25,cursor.value.x+dx)),z:Math.max(-4,Math.min(25,cursor.value.z+dz))}}
function planClick(e:MouseEvent){
  const target=plan.value
  if(!target)return
  const matrix=target.getScreenCTM()
  if(!matrix)return
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
  if(props.mode==='draw')emit('ground',{x:Math.round(p.x*10)/10,z:Math.round(p.y*10)/10})
  if(props.mode==='area'&&p.x>=0&&p.y>=0&&p.x<20&&p.y<20)emit('cell',Math.floor(p.x/5)+1,Math.floor(p.y/5)+1)
}
function keyDown(e:KeyboardEvent){
  const moves:Record<string,[number,number]>={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
  if(props.mode!=='draw')return
  if(moves[e.key]){e.preventDefault();moveCursor(...moves[e.key]!)}
  if(e.key==='Enter'||e.key===' '){e.preventDefault();emit('ground',{...cursor.value})}
}
function toggleKeys(open:boolean){
  keys.value=open
  if(open && props.mode==='draw' && !fallback.value)setView('plan')
}
</script>
<template>
<figure ref="shell" class="quadrat-forest">
  <div class="forest-tools">
    <div class="forest-views" aria-label="观察视角" v-if="!fallback"><button v-for="v in views" :key="v.id" :aria-pressed="view===v.id" :disabled="canopyPoint!=null" @click="setView(v.id)"><component :is="v.icon" :size="15"/>{{v.text}}</button></div>
    <b v-else>样地平面图</b>
    <button v-if="!fallback" :title="late?'切换晨光':'切换暮光'" :aria-label="late?'切换晨光':'切换暮光'" @click="changeSun"><Sun :size="16"/>{{late?'暮光':'晨光'}}</button>
    <button :aria-label="full?'退出全屏':'全屏观察'" @click="toggleSize"><Camera :size="16"/>{{full?'还原':'全屏'}}</button>
  </div>
  <div class="forest-viewport" :class="{'map-mode':fallback}">
    <canvas ref="canvas" v-show="!fallback" tabindex="0" @webglcontextlost="lost" aria-label="三里亭林地三维调查场。点击地表放置角桩，计数时点击树干或树冠。"/>
    <p v-if="!ready&&!fallback" class="forest-loading" role="status">正在载入林地…</p>
    <template v-if="fallback">
      <svg ref="plan" viewBox="-5 -5 30 30" preserveAspectRatio="xMidYMid meet" role="group" tabindex="0" aria-label="样地平面，点击定界。方向键移动光标，回车落桩。" @click="planClick" @keydown="keyDown">
        <defs><pattern id="survey-forest-grid" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M5 0H0V5" fill="none" stroke="#e4d29a" stroke-width=".09"/></pattern></defs>
        <rect x="-5" y="-5" width="30" height="30" fill="#34503c"/><path d="M-3 -5 Q-4 6 -3 10 T-3 26" fill="none" stroke="#9c8960" stroke-width="1.8"/><path d="M24 -5 Q22 5 24 12 T23.8 26" fill="none" stroke="#759b9a" stroke-width="1.7"/>
        <rect width="20" height="20" fill="url(#survey-forest-grid)" stroke="#b39c72" stroke-width=".09"/>
        <g v-if="mode==='area'" fill="#c2bd5c44" stroke="#c5a66c" stroke-width=".055"><rect v-for="p in subplots.filter(p=>p.x<=side&&p.z<=side)" :key="p.x+'-'+p.z" :x="(p.x-1)*5" :y="(p.z-1)*5" width="5" height="5"/></g>
        <g v-for="t in surveyTrees" :key="t.id" :transform="'translate('+t.position.x+' '+t.position.z+')'" :role="mode==='count'||mode==='inspect'?'button':undefined" :tabindex="mode==='count'||mode==='inspect'?0:undefined" :aria-label="'调查树木'+t.id" @click="(mode==='count'||mode==='inspect')&&($event.stopPropagation(),emit('tree',t.id))" @keydown.enter.stop="(mode==='count'||mode==='inspect')&&emit('tree',t.id)" @keydown.space.stop.prevent="(mode==='count'||mode==='inspect')&&emit('tree',t.id)">
          <circle r=".47" :fill="counted.includes(t.id)?'#f0ba5c':t.id===active?'#ffde9b':'#acc18b'" stroke="#1a342a" stroke-width=".08"/><circle r=".13" fill="#425545"/>
        </g>
        <g pointer-events="none">
          <polyline v-if="!closed" :points="points" fill="none" stroke="#ffca6b" stroke-width=".16"/><polygon v-else :points="points" fill="#ffd49122" stroke="#ffca6b" stroke-width=".16"/>
          <circle v-for="(p,i) in corners" :key="i" :cx="p.x" :cy="p.z" r=".23" fill="#ffd189"/>
          <path v-if="mode==='draw'" :d="'M'+(cursor.x-.35)+' '+cursor.z+'h.7M'+cursor.x+' '+(cursor.z-.35)+'v.7'" stroke="white" stroke-width=".1"/>
        </g>
      </svg>
    </template>
    <div v-if="ready&&!fallback&&view==='walk'&&canopyPoint==null" class="forest-move" role="group" aria-label="按当前视线行走">
      <button class="forward" aria-label="前进" @click="scene?.move(0,1)">↑ 前进</button><button aria-label="向左走" @click="scene?.move(-1,0)">← 左移</button><button aria-label="后退" @click="scene?.move(0,-1)">↓ 后退</button><button aria-label="向右走" @click="scene?.move(1,0)">右移 →</button>
    </div>
  </div>
  <figcaption><span v-if="fallback">三维林地暂时无法显示。可在平面图上点选位置，圆点代表树木。</span><span v-else-if="canopyPoint!=null">拖动画面，观察树冠之间露出的天空。</span><span v-else-if="view==='walk'">拖动环顾，W / ↑ 向前，S / ↓ 后退，A / ← 左移，D / → 右移。</span><span v-else-if="view==='plan'">向右，X 增大。向下，Z 增大。可用滚轮或双指缩放。</span><span v-else>拖动切换视角，滚轮或双指缩放。</span> 树高、胸径和格号来自调查表，格内树位与光影为教学模拟。</figcaption>
  <details v-if="mode==='draw'||mode==='count'||mode==='inspect'" class="forest-keyboard" @toggle="toggleKeys(($event.currentTarget as HTMLDetailsElement).open)">
    <summary>{{mode==='draw'?'坐标落桩 · 精确定位角点':'按树号选取'}}</summary>
    <form v-if="keys&&mode==='draw'" class="forest-coordinates" @submit.prevent="emit('ground',{...cursor})">
      <label>X / m<input v-model.number="cursor.x" type="number" min="-4" max="25" step="0.1" required></label>
      <label>Z / m<input v-model.number="cursor.z" type="number" min="-4" max="25" step="0.1" required></label>
      <button type="submit">{{editingCorner==null?'在此落桩':'移动 '+String.fromCharCode(65+editingCorner)+' 角'}}</button>
    </form>
    <div v-else-if="keys"><button v-for="t in surveyTrees" :key="t.id" @click="emit('tree',t.id)">{{t.id}} 号</button></div>
  </details>
</figure>
</template>
<style scoped>
.quadrat-forest{min-width:0;margin:0;align-self:start;background:#142a22;border:1px solid #a899705e;color:#efe8d1;overflow:hidden}
.forest-tools{display:flex;align-items:center;gap:6px;padding:8px 10px;background:#20382f;flex-wrap:wrap}.forest-views{display:flex;align-items:center;gap:4px;margin-right:auto}
.quadrat-forest .forest-tools button,.quadrat-forest .forest-move button,.quadrat-forest .forest-keyboard button{display:inline-flex;align-items:center;gap:5px;color:#eee7d2;background:transparent;border:1px solid #acb0975c;border-radius:3px;font:inherit;font-size:14px;line-height:1.3;min-height:34px;padding:5px 9px;cursor:pointer}
.quadrat-forest .forest-tools button[aria-pressed=true],.quadrat-forest button:focus-visible{background:#e6d1a6;color:#193629;outline:1px solid #dbc997}
.forest-viewport{position:relative;height:clamp(370px,59vh,720px);background:#49634f}.forest-viewport canvas,.forest-viewport svg{display:block;width:100%;height:100%;touch-action:none}.forest-viewport canvas{cursor:crosshair}
.forest-loading{position:absolute;inset:40% 0 auto;text-align:center;color:#faf1d8}
.forest-move{position:absolute;bottom:12px;left:12px;display:grid;grid-template-columns:repeat(3,auto);gap:3px;padding:4px}
.forest-move .forward{grid-column:2;grid-row:1}.forest-move button:not(.forward){grid-row:2}
.quadrat-forest .forest-move button{min-height:40px;justify-content:center;background:#183428ed;}
.forest-coordinates{display:flex;flex-wrap:wrap;gap:8px;align-items:end;padding-top:8px}
.forest-coordinates input{display:block;width:5.5em;padding:6px;font:inherit;color:#244030;background:#f4ead2;border:1px solid #aba28d;}
.quadrat-forest figcaption,.forest-keyboard{padding:8px 12px;font:13px/1.55 var(--kai,serif);color:#d1d4c2}.forest-keyboard{border-top:1px solid #98a68850}.forest-keyboard summary{cursor:pointer}.forest-keyboard div{display:flex;flex-wrap:wrap;gap:5px;align-items:center;padding-top:8px}
.quadrat-forest:fullscreen{display:flex;flex-direction:column;width:100vw;height:100vh}.quadrat-forest:fullscreen .forest-viewport{flex:1;min-height:0}
@media(max-width:620px){.forest-viewport{height:clamp(330px,56vh,540px)}.forest-tools{gap:4px;padding:6px}.quadrat-forest .forest-tools button{min-height:40px;padding:5px 7px}}
</style>
