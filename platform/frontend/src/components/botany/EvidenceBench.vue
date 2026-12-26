<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowLeft, Check, ChevronRight, Eye } from 'lucide-vue-next'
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
const seen = computed(() => props.items.filter(item => props.visited.includes(item.asset)).length)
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
    </div>
    <aside class="specimen-index" aria-label="选取观察部位">
      <div class="index-heading">
        <strong><Eye :size="17"/>选择观察部位</strong>
        <span v-if="overview && active"><button type="button" class="forest-cover" @click="active=''"><ArrowLeft :size="15"/>回到林中</button></span>
        <span v-else>已看 {{seen}} / {{items.length}}</span>
      </div>
      <div class="specimen-thumbs">
        <button v-for="o of items" :key="o.asset" type="button" :aria-pressed="active===o.asset"
          :aria-label="o.label+(visited.includes(o.asset)?'，已查看':'')" class="organ" @click="select(o.asset)">
          <span class="detail-window">
            <img v-if="!unavailable.includes(o.asset)" :src="imagePath(o.asset)" alt="" @error="loaded(o.asset,'failed')">
            <span v-else>重试</span>
          </span>
          <span>{{o.label}}</span>
          <span class="specimen-pin" aria-hidden="true">
            <Check v-if="visited.includes(o.asset)" :size="17"/><ChevronRight v-else :size="17"/>
          </span>
        </button>
      </div>
      <p v-if="selected && opened===selected.asset" class="observation-note" aria-live="polite">{{selected.note}}</p>
      <p v-else-if="overview && !unavailable.includes(cover.asset)" class="observation-note">先看整株的轮廓，再找一段小枝。只看树冠，能分清叶片是怎样排列的吗？</p>
    </aside>
  </div>
</template>
<style scoped>
.evidence-bench {
  display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);align-items:start;gap:clamp(16px,2.4cqw,39px);
  --photo-height:clamp(330px,44vh,520px);
}
.specimen,.specimen-index{min-width:0}
.index-heading,.index-heading strong,.forest-cover,.organ {display:flex;align-items:center;gap:8px}
.index-heading{justify-content:space-between;min-height:37px;margin-bottom:8px;color:var(--bot-muted);font-size:13px}
.index-heading strong{font-weight:500;font-size:16px;color:var(--bot-text)}
.index-heading svg{color:var(--bot-gold)}
.forest-cover {color:var(--bot-gold);min-height:37px;padding:5px 10px;background:#edce8e12;border:1px solid #edce8e70;border-radius:6px;cursor:pointer}
.specimen-thumbs{display:grid;gap:8px}
.organ{gap:16px;width:100%;color:var(--bot-text);background:#345747a8;padding:5px 14px 5px 5px;border:1px solid var(--bot-stroke);border-radius:8px;min-height:48px;cursor:pointer;text-align:left;font-size:16px}
.organ:hover,.organ[aria-pressed=true]{background:#d6b46725;color:#ffe5b3;border-color:var(--bot-gold)}
.specimen-pin{display:grid;place-items:center;margin-inline-start:auto;width:24px;height:24px;flex:none;border-radius:50%;color:var(--bot-mint);background:#0a30278c}
.organ[aria-pressed=true] .specimen-pin{background:var(--bot-gold);color:var(--bot-ink)}
.detail-window{display:grid;place-items:center;flex:none;width:clamp(72px,8.3cqw,122px);height:clamp(44px,5.5vh,67px);background:var(--glass);overflow:hidden;border-radius:4px}
.detail-window img{width:100%;height:100%;object-fit:cover}
.observation-note{margin-top:13px;padding:6px 0 6px 14px;line-height:1.8;color:var(--bot-text);border-left:2px solid var(--bot-gold)}
@container botany (min-width:1050px){
  .evidence-bench:has(.organ:nth-child(5)){--photo-height:clamp(354px,47vh,584px)}
}
@container botany (max-width:759px){
  .evidence-bench{grid-template-columns:minmax(0,1fr);gap:10px;--photo-height:clamp(220px,31vh,320px)}
  .specimen-thumbs{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  .organ{font-size:13px;padding:4px 6px;gap:6px}
  .detail-window{width:33px;height:40px}
  .specimen-pin{width:18px;height:18px}
  .index-heading strong{font-size:14px}
  .observation-note{font-size:14px;line-height:1.65}
}
</style>
