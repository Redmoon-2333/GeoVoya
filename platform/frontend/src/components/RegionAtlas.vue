<script setup lang="ts">
import { computed,ref } from 'vue'
import atlas from '../course/atlas.json'
const emit=defineEmits<{ located:[text:string] }>()
const step=ref(0), found=ref(false), feedback=ref('')
const layer=computed(()=>atlas.layers[step.value]!)
const reserve=ref(false), era=ref(0)
const box=computed(()=>found.value ? [atlas.peak[0]!-175,atlas.peak[1]!-130,350,260] : layer.value.box)
const size=computed(()=>box.value[2]!/33)
const zoom=ref(1), offset=ref({x:0,y:0})
const view=computed(()=>{const [x,y,w,h]=box.value as [number,number,number,number];return [x+w/2-w/(2*zoom.value)+offset.value.x,y+h/2-h/(2*zoom.value)+offset.value.y,w/zoom.value,h/zoom.value].join(' ')})
function scale(n:number){zoom.value=Math.max(1,Math.min(4,zoom.value*n));if(zoom.value===1)offset.value={x:0,y:0}}
let origin:{x:number;y:number;ox:number;oy:number}|undefined
let dragged=false
function move(e:PointerEvent){if(!origin || zoom.value===1)return
 const svg=e.currentTarget as SVGSVGElement, matrix=svg.getScreenCTM()
 if(!matrix)return
 const dx=e.clientX-origin.x,dy=e.clientY-origin.y
 if(Math.abs(dx)+Math.abs(dy)>5){dragged=true;svg.setPointerCapture(e.pointerId);offset.value={x:origin.ox-dx/matrix.a,y:origin.oy-dy/matrix.d}}
}
function start(e:PointerEvent){dragged=false;origin={x:e.clientX,y:e.clientY,ox:offset.value.x,oy:offset.value.y}}

function reset(n:number){zoom.value=1;offset.value={x:0,y:0};step.value=n;found.value=false;reserve.value=false;feedback.value=''}
function locate(id:number,name:string){
 if(step.value===0 && id===330100){reset(1);return}
 if(step.value===1 && id===330112){reset(2);return}
 feedback.value='这里是'+name+'，再找找'+(step.value===0?'杭州。':'临安。')
}
function summit(){zoom.value=1;offset.value={x:0,y:0};found.value=true;emit('located','浙江 → 杭州 → 临安 → 仙人顶（约 30.3495°N，119.4240°E）')}
</script>
<template><section class="geo-atlas">
<nav aria-label="地图层级"><button v-for="(n,i) in ['浙江','杭州','临安']" :key="n" :disabled="i>step" @click="reset(i)">{{ n }}</button></nav>
<p aria-live="polite">{{ feedback || ['在浙江省域图上找到杭州。','在杭州市域图上找到临安区。','点选西天目山主峰。'][step] }}</p>
<div class="map-tools"><button aria-label="放大地图" :disabled="zoom>=4" @click="scale(2)">＋</button><button aria-label="缩小地图" :disabled="zoom<=1" @click="scale(.5)">－</button><small v-if="zoom>1">拖动平移地图</small></div>
<svg @pointerdown="start" @pointermove="move" @pointerup="origin=undefined" @pointercancel="origin=undefined" @click.capture="dragged && $event.stopPropagation()" :style="{touchAction:zoom>1?'none':'pan-y'}" :viewBox="view" role="group" aria-label="浙江至西天目山行政区交互地图">
<g v-for="f in layer.features" :key="f.id" :role="step<2?'button':undefined" :tabindex="step<2?0:undefined" :aria-label="f.name" @click="step<2 && locate(f.id,f.name)" @keydown.enter="step<2 && locate(f.id,f.name)" @keydown.space.prevent="step<2 && locate(f.id,f.name)">
<path :d="f.outline" fill-rule="evenodd"/><text v-if="step<2" :x="f.center[0]" :y="f.center[1]" :font-size="size*.72">{{ f.name }}</text></g>
<rect v-if="step===2 && reserve" :x="(119+23/60)*866" :y="-(30+25/60)*1000" :width="6/60*866" :height="7/60*1000" fill="#dfad4966" stroke="#965d30" stroke-dasharray="5 3"/>
<g v-if="step===2" role="button" tabindex="0" aria-label="定位仙人顶" @click="summit" @keydown.enter="summit" @keydown.space.prevent="summit"><circle :cx="atlas.peak[0]" :cy="atlas.peak[1]" :r="size*1.1"/><text :x="atlas.peak[0]!+size*1.5" :y="atlas.peak[1]" :font-size="size">仙人顶</text></g></svg>
<p v-if="found">已定位仙人顶 · 海拔 1506 m。保护区公开资料给出的天目山区域经纬范围为北纬 30°18′—30°25′、东经 119°23′—119°29′。</p>
<template v-if="step===2"><label><input v-model="reserve" type="checkbox"> 显示公开经纬范围（示意外框）</label>
<details><summary>展开地质时间轴</summary><label>拖动查看地貌演化<input v-model.number="era" type="range" min="0" max="2"></label><p>{{ ['约 1.5 亿年前 · 区域火山活动参与山体形成。','新生代 · 区域抬升与流水侵蚀持续改造地表。','今天 · 从仙人顶观察山脊与沟谷。'][era] }}</p><a href="https://mdaily.hangzhou.com.cn/dskb/2025/09/25/article_detail_2_20250925T011.html" target="_blank" rel="noopener">地貌演化资料</a></details></template>
<small>行政区划底图 · DataV 地理小工具。峰位为近似位置。<a href="https://www.peakwiki.org/peak.php?pid=468" target="_blank" rel="noopener">峰位来源</a> · <a href="https://www.mab.cas.cn/zgsjswqbhq/cyzl/201411/t20141113_5082907.html" target="_blank" rel="noopener">保护区资料</a></small>
</section></template>
<style scoped>.geo-atlas svg{display:block;width:100%;height:clamp(300px,38vw,470px);background:#d8e5de}.geo-atlas path{fill:#b6cba7;stroke:#506e63;stroke-width:1;vector-effect:non-scaling-stroke}.geo-atlas g[role=button]{cursor:pointer}.geo-atlas g:hover>path,.geo-atlas g:focus>path{fill:#e7bf72}.geo-atlas text{fill:#173b31;text-anchor:middle;paint-order:stroke;stroke:#eef2db;stroke-width:2px;vector-effect:non-scaling-stroke}.geo-atlas circle{fill:#b85535}.geo-atlas nav{display:flex;gap:5px}</style>
