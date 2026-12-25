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
 {label:'激光测高仪',targets:['树基','树梢'],help:'站在能同时看清树基、树梢的位置，先定位树基，再瞄准树梢读垂直高差。'},
 {label:'胸径尺',targets:['上坡侧 1.3 m','胸径读数'],help:'从上坡侧地面向上量 1.3 m。使胸径尺贴紧树干环绕一周，尺面垂直于干轴，读直径刻度。'},
 {label:'冠幅皮尺',targets:['东西向冠缘','南北向冠缘'],help:'两人分别站在树冠东西两端的垂直投影处，水平拉直皮尺读宽度。再转到南北两端量一次。'},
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
  if(d.measure!==3){feedback.value='请依次测量树高、胸径和冠幅。';return}
  if(d.name!==r.name||Number(d.layer)!==r.layer||d.status!==r.status){
    feedback.value='请打开「本株图鉴」，核对'+[d.name!==r.name?'类群':'',Number(d.layer)!==r.layer?'亚层':'',d.status!==r.status?'长势':''].filter(Boolean).join('、')+'。';return
  }
  emit('save',r.id);feedback.value='本株已录入。可按树号继续调查，或核对这株的读数。'
}
</script>
<template>
<div class="measure">
  <header><b>（{{plant.x}}，{{plant.y}}）格 · {{plant.id}} 号</b><button @click="guide=!guide">{{guide?'收起图鉴':'本株图鉴'}}</button></header>
  <div v-if="guide" class="tree-guide">
    <h4>{{plant.name}}</h4><p>{{features[plant.name]}}</p>
    <p>调查表记录在第 {{plant.layer}} 亚层，长势为「{{plant.status}}」。</p>
    <button @click="guide=false">{{ draft.measure === 3 ? '查看测量结果' : draft.measure || draft.target ? '继续测量' : '开始测量' }}</button>
  </div>
  <template v-else>
    <div v-if="currentTool" class="tool-read">
      <h4>{{currentTool.label}}</h4><p>{{currentTool.help}}</p>
      <svg class="field-diagram" viewBox="0 0 240 110" role="img" :aria-label="currentTool.label+'示意，当前目标：'+currentTool.targets[draft.target]">
        <template v-if="draft.measure===0">
          <path d="M0 96H240" class="baseline"/><path d="M162 92V25" class="trunk"/>
          <path d="M161 13Q132 29 137 44Q118 61 132 66Q150 71 161 64Q185 73 199 62Q200 48 182 39Q182 24 161 13Z" class="crown"/>
          <path d="M37 94L46 70L56 94M41 68H53" class="baseline"/>
          <path :d="draft.target===0?'M47 68L162 93':'M47 68L161 13'" class="tape"/>
          <circle :cx="draft.target===0?162:161" :cy="draft.target===0?93:13" r="4" class="tip"/>
          <text x="9" y="56">测站</text><text x="191" :y="draft.target===0?92:22">{{draft.target===0?'树基':'树梢'}}</text>
        </template>
        <template v-else-if="draft.measure===1">
          <path d="M0 67L239 105" class="baseline"/><path d="M112 85L111 9H134L136 89" class="stem"/>
          <path d="M88 84V48M81 48H96M81 84H96" class="tape"/>
          <text x="32" y="72">1.3 m</text><text x="15" y="98">上坡侧</text>
          <ellipse cx="123" cy="48" rx="15" ry="4" :class="draft.target===0?'baseline':'tape'"/>
          <text x="150" y="51">胸高位置</text>
        </template>
        <template v-else>
          <path d="M56 55Q45 31 78 28Q93 7 121 19Q157 4 173 29Q205 29 191 54Q201 72 175 81Q151 102 126 89Q93 99 74 79Q45 80 56 55Z" class="crown"/>
          <path :d="draft.target===0?'M56 55H192':'M125 18V90'" class="tape"/><circle cx="125" cy="55" r="4" class="tip"/>
          <text x="32" y="59">西</text><text x="201" y="59">东</text><text x="120" y="13">北</text><text x="120" y="106">南</text>
        </template>
      </svg>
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
.field-diagram{display:block;width:100%;max-height:140px;margin:12px auto;background:#e3e5d4;border:1px solid #b9bfac}
.field-diagram .baseline{stroke:#62755b;stroke-width:1.7;fill:none}
.field-diagram .trunk{stroke:#826547;stroke-width:6}
.field-diagram .stem{fill:#9a8162;stroke:#6a593e}
.field-diagram .crown{fill:#8fa584;stroke:#627c5d;stroke-width:1.4}
.field-diagram .tape{stroke:#a8522d;fill:none;stroke-width:2.5;stroke-dasharray:4 2}
.field-diagram .tip{fill:#a8522d}
.field-diagram text{font:12px var(--quadrat-reading,serif);fill:#304735}
.measure header,.measure-values,.measure-inputs{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.measure header{border-bottom:1px solid #cbb99360;padding-bottom:8px}.measure h4{font:400 26px var(--brush,serif);margin:.65em 0 .25em}.measure .measure-values{justify-content:flex-start;gap:20px;border-block:1px solid #cbb99360;padding-block:10px}.measure-values dt{font-size:13px}.measure-values dd{font:21px Georgia,serif;margin:4px 0}.measure-inputs{margin-bottom:12px}
</style>
