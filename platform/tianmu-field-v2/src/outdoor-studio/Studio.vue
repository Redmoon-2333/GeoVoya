<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { Camera, Check, ChevronLeft, ChevronRight, CloudRain, Download, EyeOff, Footprints, Mouse, Mountain, RotateCcw, ScanSearch, SlidersHorizontal, Sun, Sunset, Upload } from 'lucide-vue-next'
import { decodeLook } from '../rendering/outdoor/looks'
import { createStudio, maps, studies, type MapName } from './controller'
import { copyLook, isLookName, looks, readLook, type LookName, type OutdoorLook } from '../rendering/outdoor'
import dusk from '../rendering/presets/dusk.json'
import mist from '../rendering/presets/mist.json'
import honey from '../rendering/presets/honey.json'

const args=new URLSearchParams(location.search)
const scene=ref<MapName>(args.get('scene')==='valley'?'valley':'pond')
const initial=args.get('look')
const preset=ref<LookName>(isLookName(initial)?initial:'dawn')
const panoramaCount=computed(()=>maps[scene.value].shots.length)
const last=panoramaCount.value+studies[scene.value].length-1
const index=ref(Math.min(last,Math.max(0,parseInt(args.get('shot')||'0',10)||0)))
const detail=computed(()=>index.value>=panoramaCount.value)
const poses=computed(()=>detail.value?studies[scene.value]:maps[scene.value].shots)
const slot=computed(()=>detail.value?index.value-panoramaCount.value:index.value)
let landscape=detail.value?0:index.value, study=detail.value?slot.value:0
const canvas=ref<HTMLCanvasElement>(),file=ref<HTMLInputElement>()
const ready=ref(false),failed=ref(false),eco=ref(args.get('quality')==='school'),enhanced=ref(false)
const recipe=decodeLook(args.get('recipe'))
const hidden=ref(false),tip=ref(''),custom=ref(!!recipe)
const look=shallowRef<OutdoorLook>(recipe??copyLook(looks[preset.value]))
const gameLink=computed(()=>{
  const url=new URL('./index.html',location.href)
  url.searchParams.set('lighting',custom.value?JSON.stringify(look.value):preset.value)
  return url.href
})
const options=[
  {id:'dawn',label:'晨光',icon:Sun},
  {id:'rain',label:'雨后',icon:CloudRain},
  {id:'sunset',label:'夕照',icon:Sunset},
] as const
const recipes=[
  {id:'dusk',label:'暮色灯影',light:readLook(dusk)},
  {id:'mist',label:'薄雾凝翠',light:readLook(mist)},
  {id:'honey',label:'金色斜阳',light:readLook(honey)},
]
const selectedRecipe=computed(()=>custom.value
  ? recipes.find(item=>JSON.stringify(item.light)===JSON.stringify(look.value))
  : undefined)
let control:ReturnType<typeof createStudio> | undefined
let timeout=0
function notify(msg:string){
  tip.value=msg
  window.clearTimeout(timeout)
  timeout=window.setTimeout(()=>{tip.value=''},3100)
}

const ranges=[
  {id:'azimuth',title:'太阳方向',min:-180,max:180},
  {id:'altitude',title:'太阳高度',min:7,max:89},
  {id:'exposure',title:'曝光',min:45,max:180},
  {id:'mist',title:'低雾',min:0,max:200},
  {id:'shafts',title:'林间光束',min:0,max:200},
  {id:'wetness',title:'表面湿度',min:0,max:100},
  {id:'bloom',title:'柔光',min:0,max:200},
] as const
type Dial=typeof ranges[number]['id']
const rad=Math.PI/180
const angles=computed(()=>{
  const [x,y,z]=look.value.sun
  return {azimuth:Math.atan2(x,-z)/rad,altitude:Math.atan2(y,Math.hypot(x,z))/rad}
})
function value(key:Dial) {
  return Math.round(key==='azimuth'||key==='altitude'?angles.value[key]:look.value[key]*100)
}
function apply(next:OutdoorLook,edited=true){
  custom.value=edited
  look.value=next
  control?.apply(next)
}
function tune(key:Dial,e:Event) {
  const t=Number((e.target as HTMLInputElement).value)
  const next=copyLook(look.value)
  if(key==='azimuth'||key==='altitude'){
    const a=(key==='azimuth'?t:angles.value.azimuth)*rad
    const b=(key==='altitude'?t:angles.value.altitude)*rad
    next.sun=[Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)]
  } else next[key]=t/100
  apply(next)
}
function pick(id:LookName) {
  preset.value=id
  apply(copyLook(looks[id]),false)
  link()
}
function pickRecipe(light:OutdoorLook) {
  apply(copyLook(light))
  link()
}
function link() {
  const url=new URL(location.href)
  url.searchParams.set('scene',scene.value)
  url.searchParams.set('look',preset.value)
  url.searchParams.set('shot',String(index.value))
  if(custom.value)url.searchParams.set('recipe',JSON.stringify(look.value))
  else url.searchParams.delete('recipe')
  if(eco.value)url.searchParams.set('quality','school')
  else url.searchParams.delete('quality')
  history.replaceState(null,'',url)
}
function selectShot(i:number){
  const local=(i+poses.value.length)%poses.value.length
  if(detail.value)study=local
  else landscape=local
  index.value=(detail.value?panoramaCount.value:0)+local
  control?.shot(index.value)
  link()
}
function toggleStudies(){
  index.value=detail.value?landscape:panoramaCount.value+study
  control?.shot(index.value)
  link()
}
function quality(enable:boolean){
  eco.value=enable
  control?.economy(enable)
  link()
}
async function changeMap(name:MapName) {
  if(!control)return
  ready.value=false
  if(scene.value!==name){
    landscape=study=0
    index.value=detail.value?maps[name].shots.length:0
  }
  scene.value=name
  link()
  try{
    if(await control.mount(name,look.value,index.value))ready.value=true
  }catch(error){failed.value=true;console.error(error)}
}
function download(blob:Blob|null,name:string) {
  if(!blob)return notify('保存失败，请重试')
  const a=document.createElement('a')
  a.download=name
  a.href=URL.createObjectURL(blob)
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function exportLook(){
  download(new Blob([JSON.stringify(look.value,null,2)],{type:'application/json'}),'tianmu-'+(selectedRecipe.value?.id??preset.value)+'.json')
}
function saveImage() {
  control?.capture(blob=>download(blob,scene.value+'-'+preset.value+'-'+(index.value+1)+'.png'))
}
async function importLook(){
  const f=file.value?.files?.[0]
  if(!f)return
  try{
    if(f.size>16384)throw Error()
    apply(readLook(JSON.parse(await f.text())))
    link()
    notify('已载入光照参数')
  }catch{notify('无法读取，请选择光影室导出的 JSON 文件')}
  finally{if(file.value)file.value.value=''}
}
function key(e:KeyboardEvent){
  if(e.altKey||e.metaKey||e.ctrlKey)return
  if(e.key.toLowerCase()==='h')hidden.value=!hidden.value
  if(e.key==='Escape')hidden.value=false
  if(e.target instanceof HTMLInputElement)return
  if(e.key==='ArrowLeft')selectShot(slot.value-1)
  if(e.key==='ArrowRight')selectShot(slot.value+1)
}
function lost(e:Event){e.preventDefault();failed.value=true;control?.dispose();control=undefined}
onMounted(()=>{
  try{
    const element=canvas.value!
    element.addEventListener('webglcontextlost',lost)
    control=createStudio(element,active=>{enhanced.value=active})
    control.economy(eco.value)
    void changeMap(scene.value)
    window.addEventListener('keydown',key)
  }catch(error){failed.value=true;console.error(error)}
})
onBeforeUnmount(()=>{
  clearTimeout(timeout)
  canvas.value?.removeEventListener('webglcontextlost',lost)
  window.removeEventListener('keydown',key)
  control?.dispose()
})
function retry(){location.reload()}
</script>

<template>
  <main :data-scene="scene" :data-enhanced="enhanced" :data-ready="ready&&!failed" :class="{clean:hidden}">
    <section class="viewport" aria-label="三维场景预览">
      <canvas ref="canvas" aria-label="拖动旋转视角，滚轮缩放"></canvas>
      <template v-if="!hidden">
        <header>
          <span class="brand">天目寻境</span>
          <h1>山林光影室</h1>
        </header>
        <div class="actions">
          <button class="study" :disabled="!ready" @click="toggleStudies">
            <Mountain v-if="detail" /><ScanSearch v-else />
            {{ detail?'返回全景':'模型近看' }}
          </button>
          <button title="保存无界面画面" aria-label="保存画面" :disabled="!ready" @click="saveImage"><Camera /></button>
          <button title="隐藏面板 (H)" aria-label="隐藏面板" @click="hidden=true"><EyeOff /></button>
        </div>
        <footer>
          <div class="camera-bar" role="group" :aria-label="detail?'模型近景机位':'全景机位'">
            <button aria-label="上一个机位" @click="selectShot(slot-1)"><ChevronLeft /></button>
            <button v-for="(pose,i) in poses" :key="pose.title" :aria-pressed="i===slot" @click="selectShot(i)">
              {{ pose.title }}
            </button>
            <button aria-label="下一个机位" @click="selectShot(slot+1)"><ChevronRight /></button>
          </div>
          <span class="help"><Mouse />拖动旋转　滚轮缩放　点击水面</span>
        </footer>
      </template>
      <button v-else class="restore" title="显示面板 (H)" aria-label="显示面板" @click="hidden=false"><SlidersHorizontal /> H</button>
      <div v-if="failed" class="loading"><p>三维画面暂时不可用，请检查浏览器的 WebGL 2 和硬件加速。</p><button @click="retry">重新加载</button></div>
      <div v-else-if="!ready" class="loading" role="status"><i></i>正在绘制{{maps[scene].label}}</div>
      <div v-if="tip" role="status" class="tip">{{ tip }}</div>
    </section>
    <aside v-show="!hidden">
      <div class="panel-head"><h2>场景</h2>
        <div class="quality">
          <button :aria-pressed="enhanced" :disabled="ready&&!eco&&!enhanced" @click="quality(false)">精细</button>
          <button :aria-pressed="!enhanced" @click="quality(true)">省电</button>
        </div>
      </div>
      <div class="scenes">
        <button v-for="(map,id) of maps" :key="id" :aria-pressed="id===scene" :disabled="!ready" @click="changeMap(id)">
          <Check v-if="id===scene" />{{map.label}}
        </button>
      </div>
      <div class="panel-head"><h2>光照</h2><button class="reset" title="恢复当前预设" @click="pick(preset)"><RotateCcw />重置</button></div>
      <div class="looks">
        <button v-for="opt in options" :key="opt.id" :aria-pressed="preset===opt.id&&!custom" @click="pick(opt.id)">
          <component :is="opt.icon"/>{{opt.label}}
        </button>
      </div>
      <div class="looks recipes" role="group" aria-label="光照配方">
        <button v-for="opt in recipes" :key="opt.id" :aria-pressed="selectedRecipe===opt" @click="pickRecipe(opt.light)">
          {{opt.label}}
        </button>
      </div>
      <div class="adjustments">
        <label v-for="r in ranges" :key="r.id">
          <span>{{r.title}}</span>
          <input type="range" :aria-label="r.title" :min="r.min" :max="r.max" :value="value(r.id)"
            :disabled="!enhanced&&['mist','shafts','bloom'].includes(r.id)"
            :style="{'--progress':(value(r.id)-r.min)*100/(r.max-r.min)+'%'}" @input="tune(r.id,$event)" @change="link" />
          <output>{{value(r.id)}}{{r.id==='azimuth'||r.id==='altitude'?'°':'%'}}</output>
        </label>
      </div>
      <p v-if="ready&&!enhanced" class="lite">{{eco?'省电模式':'此设备已使用兼容模式'}}下省略镜面倒影、低雾、光束与柔光。</p>
      <div class="files">
        <button @click="file?.click()"><Upload />导入</button>
        <button class="export" @click="exportLook"><Download />导出光照参数</button>
        <input ref="file" type="file" accept=".json,application/json" hidden @change="importLook">
      </div>
      <a class="walk" :href="gameLink"><Footprints />用当前光照走进溪谷</a>
    </aside>
  </main>
</template>
