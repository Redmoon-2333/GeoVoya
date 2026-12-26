<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Plus } from 'lucide-vue-next'
import { imagePath } from '../../course/botany/images'
import type { Observation, DetailPoint } from '../../course/botany/model'
import PlantLens from './PlantLens.vue'

const props = defineProps<{
  items:Observation[]
  visited:string[]
  teaching?:boolean
  reveal?:boolean
  overview?:string
}>()
const emit = defineEmits<{ visit:[key:string] }>()
const active = ref('')
const last = computed(() => props.visited.slice().reverse().find(key => props.items.some(item => item.asset===key)))
watch(() => props.items, () => { active.value=last.value || '' },{immediate:true})
const selected = computed(() => props.items.find(item => item.asset===active.value))
const cover = computed(() => selected.value || (props.overview ? {asset:props.overview,label:'天目山 · 柳杉林'} : props.items[0]!))
// 仅在看得到实体的位置标点。球果和地下根系不能从远景辨认，另用图鉴或示意图说明。
const points: Record<string,DetailPoint[]> = {
  p40: [
    {asset:'p26',label:'树干',x:42,y:48},
    {asset:'p06',label:'树脚',x:43,y:82},
  ],
  p19: [
    {asset:'p20',label:'叶片',x:54,y:25},
    {asset:'p21',label:'分枝',x:44,y:61},
  ],
}
const pins = computed(() => points[cover.value.asset]?.filter(pin =>
  props.items.some(item => item.asset === pin.asset)))
const opened = ref('')
const unavailable = ref<string[]>([])
function select(id:string) {
  active.value=id
  if (opened.value===id && !unavailable.value.includes(id)) emit('visit',id)
}
function loaded(id:string,state:string) {
  if (state==='failed') {
    unavailable.value=[...new Set([...unavailable.value,id])]
    if (opened.value===id) opened.value=''
  }
  if (state!=='ready') return
  unavailable.value=unavailable.value.filter(key => key!==id)
  opened.value=id
  if (active.value===id) emit('visit',id)
}
</script>
<template>
  <div class="evidence-bench">
    <div class="specimen">
      <PlantLens :key="cover.asset" :image="cover" :reveal="teaching || reveal"
        :pins="pins" :visited="visited" @detail="select" @state="loaded"/>
      <p v-if="selected && opened===selected.asset" class="observation-note" aria-live="polite">{{selected.note}}</p>
      <p v-else-if="!unavailable.includes(cover.asset)" class="observation-note">
        {{ overview ? '点树干看树皮，点树脚读根系示意图。树冠、叶片和球果用另外三张参考照片来观察。' : teaching ? '点开不同部位的照片，看看哪些特征可以用来辨认。' : '点开各部位的照片，查看细节。已看过的部位会留下记号。' }}
      </p>
    </div>
    <div class="specimen-index" aria-label="选取观察部位">
      <button v-if="overview" type="button" :aria-pressed="!active" class="forest-cover" @click="active=''">回到林中</button>
      <button v-for="o of items" :key="o.asset" type="button" :aria-pressed="active===o.asset"
        :aria-label="o.label+(visited.includes(o.asset)?'，已查看':'')" class="organ" @click="select(o.asset)">
        <span class="detail-window"><img v-if="!unavailable.includes(o.asset)" :src="imagePath(o.asset)" alt="" @error="loaded(o.asset,'failed')">
          <span v-else>重试</span>
        </span>
        <span>{{o.label}}</span>
        <span class="specimen-pin" aria-hidden="true"><Check v-if="visited.includes(o.asset)" :size="16"/><Plus v-else :size="16"/></span>
      </button>
    </div>
  </div>
</template>
<style scoped>
.evidence-bench{display:grid;grid-template-columns:minmax(0,1fr) minmax(164px,25%);gap:15px;--photo-height:clamp(296px,44vh,540px)}
.specimen-index{display:flex;flex-direction:column;gap:8px}
.specimen-index button{display:flex;align-items:center;gap:10px;color:var(--ink);background:var(--field);padding:5px 10px 5px 5px;border:1px solid var(--line);border-radius:5px;min-height:44px;cursor:pointer;text-align:left}
.specimen-index .forest-cover{justify-content:center}
.specimen-index button:hover,.specimen-index button[aria-pressed=true]{background:var(--pale);color:var(--accent);border-color:var(--accent)}
.specimen-index button[aria-pressed=true]{box-shadow:inset 0 0 0 1px var(--accent)}
.specimen-pin{display:grid;place-items:center;margin-inline-start:auto;width:23px;height:23px;flex:none;border:1px solid var(--line);border-radius:50%;color:var(--accent)}
.organ[aria-pressed=true] .specimen-pin{background:var(--accent);color:var(--on-accent)}
.detail-window{display:grid;place-items:center;flex:none;width:clamp(52px,5vw,85px);height:56px;background:var(--glass);overflow:hidden;border-radius:3px}
.detail-window img{width:100%;height:100%;object-fit:cover}
@container (min-width:850px){
  .evidence-bench:has(.forest-cover){grid-template-columns:minmax(0,1.9fr) minmax(250px,1fr);--photo-height:clamp(395px,52vh,614px)}
  .specimen-index:has(.forest-cover) .detail-window{width:clamp(88px,8vw,152px);height:clamp(60px,7.4vh,88px)}
  .specimen-index:has(.forest-cover) button{gap:16px;padding-right:18px}
}
.observation-note{padding:12px 14px;line-height:1.8;color:var(--ink);background:var(--pale);border-inline-start:2px solid var(--marker);margin:10px 0 0}
@container (max-width:680px){
  .evidence-bench{grid-template-columns:1fr;gap:10px;--photo-height:clamp(214px,35vh,345px)}
  .specimen-index{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  .specimen-index button{font-size:13px;padding:4px 6px;gap:6px}
  .detail-window{width:36px;height:42px}
  .specimen-index svg{width:15px}
}
</style>
