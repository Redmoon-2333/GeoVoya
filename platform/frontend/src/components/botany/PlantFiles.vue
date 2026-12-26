<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { plants } from '../../course/botany/plants'
import { demoMode } from '../../demo'
import { challenges, landscapes } from '../../course/botany/challenges'
import { botanySources } from '../../course/botany/sources'
import { observationsOf, stagePassed } from '../../course/botany/learning'
import { scenes } from '../../course/botany/images'
import EvidenceBench from './EvidenceBench.vue'
import PlantScene from './PlantScene.vue'

const props = defineProps<{ initial?:string }>()
const current = ref(props.initial || 'ls')
const visited = ref<string[]>([])
const scene = ref('')
const entry = computed(() => plants[current.value]!)
const trial = computed(() => challenges.find(t => t.plant===current.value))
const earned = computed(() => trial.value && stagePassed(trial.value, trial.value.steps.length-1))
const seen = computed(() => trial.value && entry.value.photos.filter(p=>observationsOf(trial.value!).includes(p.asset)).map(p=>p.label))
watch(current,() => { scene.value='';visited.value=[] })
</script>
<template>
  <section class="plant-files">
    <header>
      <label>查阅图鉴
        <select v-model="current" aria-label="选择植物"><option v-for="p of plants" :key="p.id" :value="p.id">{{p.name}}</option></select>
      </label>
      <span>查阅图鉴不计入识别成绩</span>
    </header>
    <div class="file-heading">
      <h3>{{entry.name}} <i>{{entry.scientific}}</i></h3>
      <small>{{entry.place}}</small>
    </div>
    <p>{{entry.traits}}</p>
    <p v-if="entry.smell">{{entry.smell}}</p>
    <p v-if="entry.texture">{{entry.texture}}</p>
    <p v-if="entry.needed" class="scope">{{entry.needed}}</p>
    <p v-if="earned && seen?.length" class="collected">{{entry.status==='incomplete'?'核验记录 · 保留候选':'已收录观察档案'}}　{{seen.join('、')}}</p>
    <EvidenceBench v-if="entry.photos.length" :key="current" :items="entry.photos" :visited="visited" teaching @visit="key => !visited.includes(key) && visited.push(key)"/>
    <div v-if="!demoMode && landscapes[current]?.length" class="file-row">
      <span>关联环境</span>
      <button v-for="id in landscapes[current]" :key="id" type="button" class="text-link" :aria-pressed="scene===id" @click="scene=scene===id?'':id">{{scenes[id]}}</button>
    </div>
    <PlantScene v-if="scene" :scene="scene"/>
    <div class="file-row">
      <span>相似植物</span>
      <button v-for="id of entry.similar" :key="id" class="text-link" @click="current=id">{{plants[id]?.name}}</button>
    </div>
    <div class="file-row">
      <span>查阅依据</span>
      <a v-for="id in entry.sources" :key="id" :href="botanySources[id]?.url" rel="noreferrer" target="_blank">{{botanySources[id]?.title}} ↗</a>
    </div>
  </section>
</template>
<style scoped>
.plant-files{font-size:15px}
.plant-files header,.file-heading,.file-row{display:flex;align-items:baseline;gap:8px 16px;flex-wrap:wrap}
.plant-files header,.file-heading{justify-content:space-between}
.plant-files header,.file-row{font-size:14px;color:var(--muted)}
.plant-files header{padding-bottom:12px;border-bottom:1px solid var(--line)}
.plant-files label{display:flex;white-space:nowrap;align-items:center;gap:14px}
.plant-files select{font-size:16px;min-width:150px;min-height:44px;background:var(--overlay);color:var(--ink)}
.plant-files h3{font:500 28px/1.5 var(--display);margin:12px 0 0;color:var(--ink)}
.plant-files i{font:italic 18px Georgia,serif;color:var(--accent)}
.plant-files small,.scope{color:var(--muted);font-size:14px}
.collected{color:var(--marker)}
.file-row{border-top:1px solid var(--hairline);padding:9px 0;margin-top:12px}
.file-row :is(a,button){color:var(--accent);text-decoration:underline;text-underline-offset:4px;min-height:34px}
.file-row [aria-pressed=true]{color:var(--marker)}
</style>
