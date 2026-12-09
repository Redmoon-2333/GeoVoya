<script setup lang="ts">
import { computed, ref } from 'vue'
import records from '../course/quadrat-trees.json' with { type: 'json' }

const props=defineProps<{ phase:'boundary'|'survey'|'area'; stakes:number; active:number; surveyed:number[]; side:number; layer:'tree'|'shrub'|'herb' }>()
const emit=defineEmits<{stake:[n:number]; tree:[id:number]; cell:[x:number,y:number]}>()
const angle=ref(28)
const sun=ref('晨光')
const corners=[[0,0],[20,0],[20,20],[0,20]]
const cells=Array.from({length:16},(_,i)=>({x:i%4+1,y:Math.floor(i/4)+1}))
function project(x:number,y:number,h=0) {
  const a=angle.value*Math.PI/180, z=(10-x)*Math.tan(21*Math.PI/180)
  return [320+((x-10)*Math.cos(a)-(y-10)*Math.sin(a))*17,
    280+((x-10)*Math.sin(a)+(y-10)*Math.cos(a))*6-z*4.8-h*5.7]
}
function polygon(x:number,y:number,d:number) {
  return [[x,y],[x+d,y],[x+d,y+d],[x,y+d]].map(v=>project(v[0]!,v[1]!).join(',')).join(' ')
}
const trees=computed(()=>records.filter(r=>r.id!==26).map(r=>{
  const x=(r.x-1)*5+.65+(r.id*59%90)/24, y=(r.y-1)*5+.65+(r.id*83%91)/25
  const base=project(x,y),top=project(x,y,r.height||0)
  return {...r,base:base as [number,number],top:top as [number,number],spread:r.crown==='/'?6:Number(r.crown?.split('×')[0]||1)*2.8}
}).sort((a,b)=>a.base[1]-b.base[1]))
function selectCell(x:number,y:number){if(props.phase!=='boundary')emit('cell',x,y)}
</script>
<template>
<div class="sample-plate">
  <div class="plot-legend"><b>三里亭 · 1 号样地</b><span>东向坡　21°</span></div>
  <svg viewBox="0 0 640 420" aria-label="三里亭林木调查格网，模型沿坡投影，可用下方滑杆旋转">
    <defs><linearGradient id="quadrat-soil" x2="1" y2="1"><stop stop-color="#63794d"/><stop offset="1" stop-color="#2d4637"/></linearGradient></defs>
    <polygon :points="polygon(0,0,20)" fill="url(#quadrat-soil)" stroke="#d8c48f" stroke-width="2"/>
    <g v-for="c in cells" :key="c.x+'-'+c.y">
      <polygon :points="polygon((c.x-1)*5,(c.y-1)*5,5)" :fill="phase==='area'&&c.x<=side&&c.y<=side?'#c2ad6277': 'transparent'" stroke="#e6d7b380" stroke-width="1" @click="selectCell(c.x,c.y)"/>
      <polygon v-if="layer!=='tree' && (c.x+c.y)%2===0" :points="polygon((c.x-1)*5+.6,(c.y-1)*5+.6,layer==='shrub'?2:1)" fill="#f6d690aa" stroke="#ffe5ad"/>
    </g>
    <g v-if="layer==='tree'" v-for="t in trees" :key="t.id" :class="{'tree-target':phase==='survey'}" @click="phase==='survey' && emit('tree',t.id)" :opacity="phase==='area'&&(t.x>side||t.y>side)?.16:phase==='boundary'?.48:1">
      <path :d="'M'+t.base.join(' ')+'l'+(sun==='晨光'?-t.height!:t.height!)*1.3+' 5'" stroke="#17291d" opacity=".36" stroke-width="3"/>
      <line :x1="t.base[0]" :y1="t.base[1]" :x2="t.top[0]" :y2="t.top[1]" :stroke="active===t.id&&phase==='survey'?'#ffc477':'#c3a77b'" :stroke-width="Math.max(1.5,(t.dbh||1)/12)"/>
      <g v-if="t.status!=='枯立木' && t.status!=='死亡'" :transform="'translate('+t.top.join(' ')+')'"
        :stroke="active===t.id&&phase==='survey'?'#ffdc8d':'#33533b'" stroke-width=".9">
        <path v-if="['杉木','水杉','榧树'].includes(t.name)" :d="'M0 -4 Q'+(-t.spread*.22)+' 7 '+(-Math.max(4,t.spread*.6))+' 14 L'+(-t.spread*.27)+' 13 L'+(-Math.max(6,t.spread))+' 25 Q0 29 '+Math.max(6,t.spread)+' 25 L'+(t.spread*.27)+' 13 L'+Math.max(4,t.spread*.6)+' 14Z'" :fill="t.layer===1?'#9bad78':'#678b67'"/>
        <g v-else fill="#829e6a"><ellipse :cy="4" :rx="Math.max(7,t.spread)" :ry="Math.max(6,t.spread*.7)"/><ellipse :cx="-t.spread*.25" :cy="0" :rx="Math.max(5,t.spread*.7)" :ry="Math.max(5,t.spread*.54)" fill="#9dac77"/></g>
      </g>
      <text v-if="phase==='survey' && (active===t.id||surveyed.includes(t.id))" :x="t.top[0]" :y="t.top[1]-12" class="tree-tag" text-anchor="middle">{{ surveyed.includes(t.id)?'✓ ':'' }}{{ t.id }}号</text>
    </g>
    <g v-if="phase==='boundary'" v-for="(v,i) in corners" :key="i" :transform="'translate('+project(v[0]!,v[1]!).join(' ')+')'" class="stake-point" role="button" :aria-label="'角桩 '+['甲','乙','丙','丁'][i]" tabindex="0" @click="emit('stake',i)" @keydown.enter.prevent="emit('stake',i)" @keydown.space.prevent="emit('stake',i)">
      <circle v-if="stakes%4===i && stakes<5" r="19" fill="none" stroke="#ffe6a0" stroke-width="2" stroke-dasharray="3 4"/>
      <circle r="13" :fill="i<stakes?'#dcc18b':'#20382e'" stroke="#f2deb0"/><text y="5" text-anchor="middle" :fill="i<stakes?'#25372b':'#ffebc0'">{{ ['甲','乙','丙','丁'][i] }}</text>
    </g>
  </svg>
  <div class="plot-controls"><label>旋转视角<input v-model.number="angle" aria-label="旋转样地视角" type="range" min="-40" max="65"/></label><label>模拟光照<select v-model="sun"><option>晨光</option><option>暮光</option></select></label></div>
  <small>格内树位、视角和光影为教学示意。格号、树高与胸径取自原表。</small>
</div>
</template>
<style scoped>
.sample-plate{min-width:0;align-self:stretch;display:flex;flex-direction:column;padding:16px clamp(12px,1.8vw,26px);background:linear-gradient(180deg,#253e32,#122a20);border:1px solid #a6986977;color:#f1e6ca}
.plot-legend,.plot-controls{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.plot-legend b{font:25px var(--brush,serif)}.plot-legend span,.sample-plate small{font-size:13px;color:#d2caae}.sample-plate>svg{display:block;width:100%;margin:auto;max-height:460px;min-height:190px}
.plot-controls{padding:10px 0;border-top:1px solid #d3be8f55}.plot-controls label{display:flex;align-items:center;gap:8px}.plot-controls input{width:100px;accent-color:#cfb375}.plot-controls select{width:auto;color:#f1e6ca;background:#20382b}
.stake-point,.tree-target{cursor:pointer}.tree-tag{font:15px serif;fill:#ffe3a3;paint-order:stroke;stroke:#172c22;stroke-width:3}
</style>
