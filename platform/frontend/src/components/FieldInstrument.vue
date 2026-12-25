<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue'
import type { StoryScene } from '../course/chapters'
import { demoCatalog } from '../demoCatalog'
import RegionAtlas from './RegionAtlas.vue'

// 只在走到这一站时载入调查工具，完整的图版和剖面不占用邀请函的首屏下载。
const GinkgoInvestigation = defineAsyncComponent(() => import('./GinkgoInvestigation.vue'))
const TreeComparison = defineAsyncComponent(() => import('./TreeComparison.vue'))
const TeaInvestigation = defineAsyncComponent(() => import('./TeaInvestigation.vue'))
const BambooInvestigation = defineAsyncComponent(() => import('./BambooInvestigation.vue'))
const CedarInvestigation = defineAsyncComponent(() => import('./CedarInvestigation.vue'))
const ForestFrame = defineAsyncComponent(() => import('./ForestFrame.vue'))
const LocalHarvest = defineAsyncComponent(() => import('./LocalHarvest.vue'))
const LocalPanorama=defineAsyncComponent(()=>import('./LocalPanorama.vue'))
const props=defineProps<{scene:StoryScene; notes:Record<string, string>}>()
const emit=defineEmits<{observe:[text:string]}>()
const pick=ref(0), panorama=ref(false)
const beam=ref('')

const route = [
  { name:'禅源寺', min:325, max:350, photo:'chanyuan.webp' },
  { name:'三里亭', min:640, max:640, photo:'tianmu-forest-1.webp' },
  { name:'七里亭', min:960, max:960, photo:'qili.webp' },
  { name:'开山老殿', min:1020, max:1100, photo:'' },
]
const site = computed(() => route[pick.value]!)
const landmarks = '/lessons/tianmu/landmarks/'
const altitude = (min:number, max:number) => '约 ' + min + (min === max ? '' : '–' + max) + ' m'
const origin = ref(0)
const began = ref(false)
const reference = computed(() => route[origin.value]!)
// 两端都可能是海拔区间。最近与最远两组端点分别给出高差下限和上限。
const difference = computed(() => {
  if (origin.value === pick.value) return '在' + site.value.name + '处归零。沿尺子移动，换一个对照地点。'
  const up = pick.value > origin.value
  const low = up ? reference.value : site.value
  const high = up ? site.value : reference.value
  return site.value.name + '比' + reference.value.name + (up ? '高' : '低') + altitude(high.min-low.max, high.max-low.min) + '。'
})
function travel(i: number) {
  began.value = true
  pick.value = i
  emit('observe', origin.value === i ? site.value.name + ' · ' + altitude(site.value.min, site.value.max) : difference.value + '这是两地的海拔差，不能据此判断哪段路更陡。')
}
function zero() {
  origin.value = pick.value
  travel(pick.value)
}
const heightAt = (i:number) => ((route[i]!.min + route[i]!.max) / 2 - 300) / 8
</script>

<template>
  <RegionAtlas v-if="scene.code === '01'" @located="emit('observe',$event)"/>
  <LocalHarvest v-else-if="scene.code === '02'" @observe="emit('observe',$event)" />
  <div v-else-if="scene.code === '08'">
    <CedarInvestigation :scene="scene" :tour-note="notes['tour-08']" :saved="notes['08']" @observe="emit('observe', $event)" />
    <button type="button" class="button secondary" :aria-expanded="panorama" @click="panorama=!panorama">{{ panorama ? '收起' : '进入' }}本地林地全景</button>
    <LocalPanorama v-if="panorama" :panorama="demoCatalog.panorama_samples[0]!" @hotspot="emit('observe',$event.title+' · '+$event.prompt)"/>
  </div>
  <ForestFrame v-else-if="scene.code === '03'" :scene="scene" @observe="emit('observe', $event)" />
  <div v-else-if="scene.code === '04'" class="folio-work">
    <figure class="lens">
      <img :src="site.photo ? landmarks + site.photo : '/story/geography/temple-context.webp'" :alt="site.photo ? site.name : '地理组提供的寺院环境配图'">
      <figcaption>{{ site.name }} · {{ altitude(site.min,site.max) }}{{ [1,3].includes(pick) ? ' · 沿线环境配图' : '' }}</figcaption>
    </figure>
    <aside class="field-notes">
      <h5>给古道量高差</h5>
      <p>在一处归零，沿尺子走向另一处。反过来量一遍，读数有什么变化？</p>
      <nav class="route-stops" aria-label="古道沿途地点">
        <button v-for="(point,i) in route" :key="point.name" :aria-pressed="i === pick" @click="travel(i)"><span>{{ point.name }}</span><small>{{ altitude(point.min,point.max) }}</small></button>
      </nav>
      <div class="route-gauge" aria-hidden="true">
        <i v-for="(point,i) in route" :key="point.name" :class="{ origin:i === origin, here:i === pick }"
          :style="{ left: (4+i*92/3)+'%', height: (10+heightAt(i)*.8)+'%' }"></i>
      </div>
      <label class="trail-scrub"><span>沿古道移动</span><input type="range" min="0" max="3" :value="Math.max(0,pick)" @input="travel(Number(($event.target as HTMLInputElement).value))"></label>
      <div class="gauging">
        <button type="button" @click="zero">在此归零</button>
        <output aria-live="polite">{{ began ? difference : '起点在禅源寺，试着向右拖动。' }}</output>
      </div>
      <small>横向等距排列各站。柱高按海拔范围中点示意，不能据此判断路长和坡度。</small>
      <div v-if="pick === 3" class="hall-section">
        <h6>老殿建筑观察</h6>
        <svg viewBox="0 0 360 150" aria-label="老殿建筑观察方法示意">
          <path d="M15 62Q98 64 178 12Q267 64 345 62L325 78H35Z" fill="#53675a"/>
          <path d="M58 79V141M303 79V141" stroke="#875e42" stroke-width="12"/>
          <g role="button" aria-label="观察梁架" tabindex="0" @click="beam='横梁跨过柱间，上部屋架将屋顶荷载传给柱子。'" @keydown.enter="beam='横梁跨过柱间，上部屋架将屋顶荷载传给柱子。'"><rect x="52" y="72" width="255" height="17" fill="#b29461"/><text x="150" y="85">观察梁架</text></g>
          <g role="button" tabindex="0" aria-label="查看匾额线索" @click="beam='“大树堂”说的是哪棵树？想想还可以查哪些照片和游记。'" @keydown.enter="beam='“大树堂”说的是哪棵树？想想还可以查哪些照片和游记。'"><rect x="126" y="96" width="106" height="28" fill="#dbc692"/><text x="143" y="115">匾额线索</text></g>
        </svg>
        <p aria-live="polite">{{ beam }}</p>
        <details><summary>翻阅「大树堂」史料线索</summary><p>有人把匾名和郁达夫的游记联系起来。要确认这条线索，还需核对建筑年代、游记原文和匾额照片。</p></details>
      </div>
      <small>沿线地点与海拔据研学资料第 11 版。三里亭为沿线环境照，老殿使用寺院环境配图。</small>
    </aside>
  </div>
  <TeaInvestigation v-else-if="scene.code === '06'" @observe="emit('observe',$event)" />
  <TreeComparison v-else-if="scene.code === '07' && scene.images" :scene="scene" @observe="emit('observe', $event)" />
  <BambooInvestigation v-else-if="scene.code === '09'" @observe="emit('observe', $event)" />
  <GinkgoInvestigation v-else-if="scene.code === '10'" @observe="emit('observe', $event)" />
</template>
<style scoped>
.folio-work {display:grid;grid-template-columns:minmax(0,1.25fr) minmax(310px,1fr);align-items:start;gap:0;color:var(--ink)}
.folio-work figure {position:relative;min-width:0;margin:0}
.folio-work figcaption {padding:9px 0 0;font:14px/1.6 var(--kai);color:#d3d3ba}
.lens > img {width:100%;height:clamp(270px,29vw,450px);object-fit:cover;display:block}
.folio-work .lens figcaption {position:absolute;inset:auto 0 0;padding:28px 16px 12px;background:linear-gradient(transparent,#0d2119ce);color:#fff3d4;pointer-events:none}
.field-notes {padding:clamp(19px,2.4vw,34px);border-block:1px solid #c9b58270;background:var(--glass);min-width:0}
.field-notes h5 {margin:0 0 .5em;font:400 clamp(26px,2.45vw,40px)/1.2 var(--brush);color:var(--ink)}
.field-notes h6 {margin:1.3em 0 .6em;font:400 20px var(--kai);color:var(--ink)}
.field-notes p,.field-notes label {font:clamp(16px,1.15vw,19px)/1.75 var(--kai)}
.field-notes small {font:14px/1.6 var(--kai);color:var(--muted)}
.field-notes input[type=range] {display:block;width:100%;min-height:35px;accent-color:var(--accent);cursor:pointer}
.field-notes button:not(.route-stops button) {background:#223d31;color:#fbebc5;border:1px solid #af9b6e;border-radius:1px;padding:8px 13px;font-family:var(--kai)}
.field-notes button[aria-pressed=true]:not(.route-stops button),.field-notes button:not(:disabled):hover {background:#d4c08c;color:#1d3026}
.field-notes details {padding-block:12px;border-block-start:1px solid #c1aa7966;margin-top:14px}
.field-notes summary {cursor:pointer}
.route-stops {display:grid;margin-top:16px}
.route-gauge {position:relative;margin:25px 0 0;height:83px;border-block:1px solid #adad90;background:repeating-linear-gradient(180deg,#ced2c4 0 1px,transparent 1px 25%)}
.route-gauge i {position:absolute;bottom:0;width:8%;transform:translateX(-50%);background:#a2b7a3;border-top:3px solid #6f826b}
.route-gauge .origin {background:#d2ad68;border-color:#915021}
.route-gauge .here {background:#34664b;border-color:#0b3727}
.trail-scrub {display:flex;flex-direction:column-reverse;text-align:center}
.trail-scrub span {font-size:15px;color:var(--muted)}
.field-notes .trail-scrub input {margin-inline:0 auto;padding-inline:2%;border:0}
.gauging {display:flex;align-items:center;gap:16px;margin-block:14px}
.gauging button {flex:none;min-height:44px}
.gauging output {font:18px/1.5 var(--kai)}
.hall-section [role=button]:focus {outline:3px solid #995536}
.hall-section svg {background:#e4eadc}

.route-stops button {display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;border:0;border-top:1px solid #c8b58560;background:none;color:inherit;font:18px var(--kai);text-align:left}
.route-stops button[aria-pressed=true] {background:var(--pale);color:var(--accent)}
.hall-section svg {width:100%;display:block}
.hall-section [role=button]{cursor:pointer}
@media(max-width:820px){.folio-work{grid-template-columns:minmax(0,1fr)}.field-notes{padding:18px}}

@media(min-width:821px){
  .folio-work {align-items:stretch}
  .folio-work .lens {min-height:clamp(270px,29vw,450px)}
  .folio-work .lens > img {position:absolute;inset:0;height:100%}
}
@media(min-width:821px){
  .field-notes {display:flex;flex-direction:column;align-items:stretch}
  .field-notes > :is(button,a) {align-self:flex-start}
  .field-notes > :is(a,label,small,.scroll-crossings):last-child {margin-block-start:auto;padding-top:14px}
}
</style>
