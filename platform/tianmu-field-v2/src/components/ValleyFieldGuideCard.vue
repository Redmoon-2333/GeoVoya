<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { BookOpen, MapPinned, Navigation, CircleCheck } from 'lucide-vue-next'
import { valleyFieldDirection, type valleyFieldGuide } from '../course/valleyFieldGuide'

const props = defineProps<{
  guide: ReturnType<typeof valleyFieldGuide>
  distance: number
  angle: number
  arrived: boolean
}>()
defineEmits<{map: []}>()
const showHint = ref(false)
watch(()=>props.guide.phase,()=>{showHint.value=false})
const direction = computed(() => valleyFieldDirection(props.angle, props.distance, props.arrived))
</script>

<template>
  <aside class="field-guide" aria-label="本次考察引导" :data-phase="guide.phase">
    <div class="field-guide__state" role="status" aria-live="polite" aria-atomic="true">
      <div class="field-guide__count" :aria-label="'第 '+guide.index+' 步，共 '+guide.total+' 步'">
        <b>{{guide.index}}</b> / {{guide.total}}
      </div>
      <strong>{{ guide.name }}<span> · {{ guide.landmark }}</span></strong>
    </div>

      <div class="field-guide__bearing" v-if="guide.phase!=='done'">
        <CircleCheck v-if="arrived" :size="16" aria-hidden="true"/>
        <Navigation v-else-if="Number.isFinite(angle)" :style="{transform:'rotate('+(angle*180/Math.PI-45)+'deg)'}" :size="16" aria-hidden="true" />
        <span>{{ direction }}</span>
        <small v-if="!arrived && distance>0">直线约 {{ distance }} m</small>
      </div>
      <div class="field-guide__actions">
        <button type="button" :aria-expanded="showHint" aria-controls="valley-field-hint" @click="showHint=!showHint">
          <BookOpen :size="15" aria-hidden="true" />{{showHint?'收起提示':'怎么做？'}}
        </button>
        <button type="button" @click="$emit('map')"><MapPinned :size="15" aria-hidden="true"/>看路线</button>
      </div>
      <div v-show="showHint" id="valley-field-hint" class="field-guide__hint" tabindex="0">
        <p>{{guide.instruction}}</p><p>{{guide.cue}}</p><p><b>{{guide.skill}}</b>：{{guide.evidence}}</p>
      </div>
  </aside>
</template>
<style scoped>
.field-guide {
  --amber:#ffe2a0;
  color:#fffcef; padding:12px 16px 4px; position:relative; isolation:isolate;
  max-width:100%; overflow-wrap:anywhere;
  border:1px solid #ffe5ad6b; border-left:3px solid var(--amber); border-radius:3px 16px 16px 3px;
  background:linear-gradient(115deg,#102c25f2,#172922dc); box-shadow:0 5px 24px #081f1b3d;
  text-shadow:0 1px 3px #0e221d;
}
.field-guide__state { display:flex; align-items:center; flex-wrap:wrap; gap:6px 10px }
.field-guide__count { color:var(--amber); font-size:13px; letter-spacing:.05em; font-variant-numeric:tabular-nums; padding-right:10px; border-right:1px solid #faf0cc5e; }
.field-guide__count b { font-size:18px; line-height:1; }
.field-guide strong { font:700 17px/1.28 var(--serif); }
.field-guide strong span { font-weight:500; color:#f7efda; }
.field-guide p { margin:0; font-size:14px; line-height:1.5 }
.field-guide__bearing { display:flex; align-items:center; gap:7px; color:#ffe7ae; font-size:14px; min-height:24px; margin:5px 0 4px; }
.field-guide__bearing svg {flex:none}
.field-guide__bearing small { margin-inline-start:auto; font-size:12px; color:#e6e6d3; font-variant-numeric:tabular-nums; }
.field-guide__actions { display:grid; grid-template-columns:1fr 1fr; border-top:1px solid #e6d9b638; }
.field-guide__actions button { cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; position:relative; padding:0; color:#fff8da; min-height:38px; background:transparent; font-size:14px; border-radius:4px; }
.field-guide__actions button+button:before {content:''; height:16px; position:absolute; left:0; border-left:1px solid #e6d9b64f}
.field-guide__actions button:hover,.field-guide__actions button[aria-expanded=true] {color:var(--amber);background:#f8eab71a}
.field-guide__actions button:focus-visible,.field-guide__hint:focus-visible { outline:2px solid var(--amber); outline-offset:1px }
.field-guide__hint { display:grid; gap:7px; max-height:min(28vh,200px); overflow-y:auto; overscroll-behavior:contain;
  padding:8px 1px 10px; border-top:1px solid #e6d9b638; }
.field-guide__hint b{color:var(--amber)}
@media(pointer:coarse){.field-guide__actions button{min-height:44px}}
@media(max-width:700px){.field-guide{padding:9px 12px 2px}.field-guide strong{font-size:16px}}
@media(max-height:500px){
 .field-guide{padding:7px 9px 1px}.field-guide strong{font-size:15px}
 .field-guide__state{gap:4px 7px}.field-guide__count{padding-right:6px}
 .field-guide__bearing{font-size:13px;gap:4px;margin-block:3px}
 .field-guide__bearing small{font-size:11px}
 .field-guide__hint{max-height:calc(100dvh - 292px)}
 .field-guide__actions button{min-height:39px;font-size:13px}
}
@media(max-width:680px) and (orientation:landscape){.field-guide__bearing small{display:none}.field-guide__count{display:none}}
</style>
