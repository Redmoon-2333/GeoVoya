<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Maximize2, Minimize2 } from 'lucide-vue-next'
import ModuleSubnav from './ModuleSubnav.vue'

defineEmits<{ switchPlot: [] }>()
const frame=ref<HTMLIFrameElement>()
const panel=ref<HTMLElement>()
const expandButton=ref<HTMLButtonElement>()
const state=ref<'loading'|'ready'|'failed'>('loading')
const stage=ref('')
const expanded=ref(false)
const version=ref(0)
let timer:number|undefined

function onMessage(e:MessageEvent) {
  if (e.origin!==location.origin || e.source!==frame.value?.contentWindow) return
  if (e.data?.type==='geovoya:survey-exit' && expanded.value) { void toggle();return }
  if (e.data?.type==='geovoya:survey-stage' && typeof e.data.stage==='string') {
    stage.value=e.data.stage.slice(0,12)
    return
  }
  if (!['geovoya:survey-ready','geovoya:survey-unavailable'].includes(e.data?.type)) return
  clearTimeout(timer)
  state.value=e.data.type==='geovoya:survey-ready'?'ready':'failed'
}
function waitForLesson(){
  clearTimeout(timer)
  timer=window.setTimeout(()=>{ if(state.value==='loading') state.value='failed' },30000)
}
function retry(){
  state.value='loading'
  version.value++
  waitForLesson()
}
async function toggle(){
  if (expanded.value) {
    if (document.fullscreenElement===panel.value) await document.exitFullscreen()
    expanded.value=false
    expandButton.value?.focus()
    return
  }
  expanded.value=true
  try { await panel.value?.requestFullscreen?.() }
  catch { /* 不支持全屏的浏览器沿用窗口内大屏模式。 */ }
}
function resize(){
  if (!document.fullscreenElement) expanded.value=false
}
function escape(e:KeyboardEvent){
  if (e.key==='Escape' && expanded.value) toggle()
}
onMounted(()=>{
  window.addEventListener('message',onMessage)
  window.addEventListener('keydown',escape)
  document.addEventListener('fullscreenchange',resize)
  waitForLesson()
})
onBeforeUnmount(()=>{
  clearTimeout(timer)
  window.removeEventListener('message',onMessage)
  window.removeEventListener('keydown',escape)
  document.removeEventListener('fullscreenchange',resize)
})
</script>
<template>
  <section class="quadrat-lab tm-forest">
    <header class="quad-heading">
      <h2>森林样方调查</h2>
      <ModuleSubnav/>
      <button type="button" @click="$emit('switchPlot')">三里亭划方练习</button>
    </header>
    <section ref="panel" class="survey-window" :class="{expanded}">
      <div class="survey-caption">
        <span>TM0016 · 教学模拟 <b v-if="stage"> / {{stage}}</b></span>
        <button ref="expandButton" type="button" :aria-pressed="expanded" @click="toggle">
          <component :is="expanded?Minimize2:Maximize2" :size="16"/>{{expanded?'退出大屏':'大屏调查'}}
        </button>
      </div>
      <div class="survey-body">
        <iframe :key="version" ref="frame" title="西天目山森林样方调查" allow="fullscreen"
          src="/lessons/forest-quadrat/index.html" @error="state='failed'"/>
        <div v-if="state!=='ready'" class="notice" role="status">
          <template v-if="state==='loading'">正在打开林地与调查表…</template>
          <template v-else>未能打开调查材料。<button type="button" @click="retry">重新加载</button></template>
        </div>
      </div>
    </section>
  </section>
</template>
<style scoped>
.tm-forest{padding:10px clamp(8px,1.3vw,22px) 14px}
.tm-forest .quad-heading{margin:0 0 8px;gap:8px 14px}
.tm-forest h2{white-space:nowrap}
.survey-window{display:grid;grid-template-rows:auto minmax(0,1fr);height:clamp(585px,84dvh,1060px);background:#132d24}
.survey-caption{display:flex;gap:8px;align-items:center;justify-content:space-between;font:15px/1.35 var(--quadrat-reading);color:#e7ddbd;padding:0 0 8px}
.survey-caption b{font-weight:400}
.survey-caption button{display:inline-flex;align-items:center;gap:6px;min-height:36px;white-space:nowrap}
.survey-body{position:relative;min-height:0}
.survey-body iframe,.notice{position:absolute;inset:0;width:100%;height:100%;display:block;border:0}
.notice{display:flex;align-items:center;justify-content:center;gap:10px;background:#193f32;color:#faf2de}
.expanded{position:fixed;inset:0;z-index:1300;height:100dvh;width:100%;padding:6px 8px 0;box-sizing:border-box}
:global(body:has(.survey-window.expanded)){overflow:hidden}
@media(max-width:680px){
  .tm-forest .quad-heading{flex-wrap:wrap}
  .tm-forest h2{font-size:20px}
  .tm-forest .quad-heading button{font-size:14px}
  .survey-caption{font-size:13px}
  .survey-caption button{font-size:13px;padding-inline:8px}
  .survey-window:not(.expanded){height:82dvh;min-height:510px}
  .survey-window.expanded{padding-inline:0}
  .survey-window.expanded .survey-caption{padding:0 8px 5px}
}
</style>
