<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import trees from '../course/quadrat-trees.json' with { type: 'json' }
import { localState } from '../localState'
type Reading = {name:string; layer:string; status:string; measure:number; target:number}
const props=defineProps<{id:number; completed:boolean}>()
const emit=defineEmits<{save:[id:number]}>()
const plant=computed(()=>trees.find(t=>t.id===props.id)!)
const form=localState<Record<string,Reading>>('quadrat-measure-v1',{})
const draft=computed(()=>form.value[String(props.id)]!)
const guide=ref(true), feedback=ref('')
watch(()=>props.id,()=>{
  form.value[String(props.id)] ??= {name:'',layer:'',status:'',measure:0,target:0}
  guide.value=true;feedback.value=''
},{immediate:true})
const features:Record<string,string>={
  '杉木':'看针形叶和直立主干，沿树干找到树冠最高处。',
  '榧树':'留意枝条上的条形叶，观察树冠在林层中的位置。',
  '糙叶树':'枝叶和生长状态应分别记录。枯立木也保留树号。',
  '浙江楠':'从主干向上观察常绿阔叶树冠，同时留意上方遮蔽。',
  '壳斗科':'原表只鉴定到科，调查表按“壳斗科”登记。',
}
const tools=[
 {label:'激光测高仪',targets:['树基','树梢'],help:'在同一站位依次瞄准树基和最高点，读取垂直高差。'},
 {label:'胸径尺',targets:['上坡侧 1.3 m','闭合围尺'],help:'从上坡侧地面确定胸高位置，保持围尺垂直于树干。'},
 {label:'冠幅皮尺',targets:['东西向冠缘','南北向冠缘'],help:'沿两个互相垂直的方向分别量取树冠投影宽度。'},
]
const currentTool=computed(()=>tools[draft.value.measure])
const crown=computed(()=>plant.value.crown?.split('×')||[])
function measure(){
  const d=draft.value
  if(d.target===0){d.target=1;return}
  d.measure++;d.target=0
}
function record(){
  const r=plant.value,d=draft.value
  if(d.measure!==3){feedback.value='请完成三件仪器的量测。';return}
  if(d.name!==r.name||Number(d.layer)!==r.layer||d.status!==r.status){
    feedback.value='请复核'+[d.name!==r.name?'类群':'',Number(d.layer)!==r.layer?'亚层':'',d.status!==r.status?'长势':''].filter(Boolean).join('、')+'。';return
  }
  emit('save',r.id);feedback.value='本株已录入。'
}
</script>
<template>
<div class="measure">
  <header><b>（{{plant.x}}，{{plant.y}}）格 · {{plant.id}} 号</b><button @click="guide=!guide">{{guide?'收起图鉴':'本株图鉴'}}</button></header>
  <div v-if="guide" class="tree-guide">
    <h4>{{plant.name}}</h4><p>{{features[plant.name]}}</p>
    <p>原表观察 · 第{{plant.layer}}亚层，长势「{{plant.status}}」。</p>
    <button @click="guide=false">开始测量</button>
  </div>
  <template v-else>
    <div v-if="currentTool" class="tool-read">
      <h4>{{currentTool.label}}</h4><p>{{currentTool.help}}</p>
      <p v-if="draft.target===1">已定位{{currentTool.targets[0]}}<template v-if="draft.measure===2"> · {{crown[0]}} m</template></p>
      <button @click="measure">{{draft.target===0?'定位':'量取'}}{{currentTool.targets[draft.target]}}</button>
    </div>
    <dl v-if="draft.measure>0" class="measure-values"><div><dt>树高</dt><dd>{{plant.height}} m</dd></div>
      <div v-if="draft.measure>1"><dt>胸径</dt><dd>{{plant.dbh}} cm</dd></div><div v-if="draft.measure>2"><dt>冠幅</dt><dd>{{plant.crown}} m</dd></div></dl>
    <template v-if="draft.measure===3">
      <div class="measure-inputs"><label>类群<select aria-label="类群" v-model="draft.name"><option value="">选择</option><option v-for="(_,name) in features" :key="name">{{name}}</option></select></label>
        <label>亚层<select aria-label="亚层" v-model="draft.layer"><option value="">选择</option><option value="1">第一亚层</option><option value="2">第二亚层</option></select></label>
        <label>长势<select aria-label="长势" v-model="draft.status"><option value="">选择</option><option v-for="s in ['好','一般','差','枯立木']" :key="s">{{s}}</option></select></label></div>
      <button @click="record">{{completed?'核对并更新':'录入本株'}}</button>
      <button @click="draft.measure=0;draft.target=0;feedback=''">重新测量</button>
    </template>
  </template>
  <p aria-live="polite">{{feedback}}</p>
</div>
</template>
<style scoped>
.measure header,.measure-values,.measure-inputs{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.measure header{border-bottom:1px solid #cbb99360;padding-bottom:8px}.measure h4{font:400 26px var(--brush,serif);margin:.65em 0 .25em}.measure .measure-values{justify-content:flex-start;gap:20px;border-block:1px solid #cbb99360;padding-block:10px}.measure-values dt{font-size:13px}.measure-values dd{font:21px Georgia,serif;margin:4px 0}.measure-inputs{margin-bottom:12px}
</style>
