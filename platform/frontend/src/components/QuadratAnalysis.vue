<script setup lang="ts">
import { computed, ref } from 'vue'
import { localState } from '../localState'
import { analysisVersion, analyzeQuadrat, questions, trees, type AnalysisId } from '../course/quadratAnalysis'
import QuadratFormulas from './QuadratFormulas.vue'

interface Choices { scope: string; fields: string[]; table: string; chart: string }
const current = ref<AnalysisId | ''>('')
const saved = localState<Partial<Record<AnalysisId, Choices>>>('quadrat-analysis-'+analysisVersion, {})
const question = computed(() => questions.find(q => q.id === current.value))
const blank = (): Choices => ({ scope: '', fields: [], table: '', chart: '' })
const draft = ref<Choices>(blank())
const executed = ref<AnalysisId | ''>('')
const result = computed(() => executed.value ? analyzeQuadrat[executed.value]() : null)
const feedback = ref('')
const selected = ref<number[]>([])
const selectionLabel = ref('')
const fields = [...new Set(questions.flatMap(q => [...q.fields]))]
const ranges = questions.map(q => q.scope)
const tables = questions.map(q => q.table)
const charts = questions.map(q => q.chart)
const colors = ['#436a57', '#ae8045', '#5c8298', '#8c6255', '#698348', '#697394']
function choose(e: Event) {
  const id = (e.target as HTMLSelectElement).value as AnalysisId | ''
  current.value = id
  const previous = id && saved.value[id]
  draft.value = previous ? { ...previous, fields: [...previous.fields] } : blank()
  executed.value = previous ? id : ''
  feedback.value = ''
  selectRows('', [])
}
function selectRows(label: string, items: number[]) {
  selectionLabel.value = label
  selected.value = items
}
function invalidate() {
  if (executed.value) feedback.value = '选择有变化，请再点一次「分析数据」更新结果。'
  executed.value = ''
  selectRows('', [])
}
function analyze() {
  const q = question.value
  if (!q) return
  const d = draft.value
  const missing = q.fields.filter(field => !d.fields.includes(field))
  if (!d.scope || !d.fields.length || !d.table || !d.chart) feedback.value = '请选好调查范围、要用的记录项、统计表和图形。'
  else if (d.scope !== q.scope) feedback.value = '再想想哪些植株或分样方应该计入本次统计，然后重选调查范围。'
  else if (missing.length) feedback.value = '请再勾选调查表中的'+missing.join('、')+'。'
  else if (d.table !== q.table) feedback.value = '再想想，统计表的每一行应该代表一格、一个类群、一个亚层还是一株树？'
  else if (d.chart !== q.chart) feedback.value = q.id === 'crowns' ? '每株树有一对数值，哪种图能把一株树表示成一个点？' : '这种图能表达你选择的分组和数量关系吗？请再选一次。'
  else {
    saved.value[q.id] = { ...d, fields: [...d.fields] }
    executed.value = q.id
    feedback.value = ''
  }
}
const inspected = computed(() => trees.filter(t => selected.value.includes(t.id)))
</script>

<template>
  <section class="quadrat-analysis" aria-label="样方数据分析">
    <h3>从格网到林冠</h3>
    <label><span id="analysis-question">用调查表回答什么问题？</span>
      <select aria-labelledby="analysis-question" :value="current" @change="choose"><option value="">选择调查问题</option><option v-for="q in questions" :key="q.id" :value="q.id">{{ q.title }}</option></select>
    </label>
    <form v-if="question" @change="invalidate" @submit.prevent="analyze">
      <label><span id="analysis-scope">调查范围</span><select aria-labelledby="analysis-scope" v-model="draft.scope"><option value="">选择要统计的树木或样方</option><option v-for="v in ranges" :key="v">{{ v }}</option></select></label>
      <fieldset><legend>要用到调查表中的哪些记录？</legend><label v-for="v in fields" :key="v"><input v-model="draft.fields" type="checkbox" :value="v"> {{ v }}</label></fieldset>
      <label><span id="analysis-table">统计表</span><select aria-labelledby="analysis-table" v-model="draft.table"><option value="">选择统计表</option><option v-for="v in tables" :key="v">{{ v }}</option></select></label>
      <label><span id="analysis-chart">图形</span><select aria-labelledby="analysis-chart" v-model="draft.chart"><option value="">选择图形</option><option v-for="v in charts" :key="v">{{ v }}</option></select></label>
      <button type="submit">分析数据</button>
    </form>
    <p v-if="feedback" role="status">{{ feedback }}</p>
    <article v-if="result && question" class="analysis-result">
      <h4>{{ question.chart }}</h4><p>{{ result.caption }} 点选图中的数据，可核对相应的树号。</p>
      <div v-if="executed==='grid'" class="count-grid" aria-label="格网热力图">
        <button v-for="r in result.rows" :key="r.label" :style="{ background: 'hsl(153 23% '+(93-9*r.a)+'%)' }" @click="selectRows(r.label,r.ids)"><small>{{ r.label }}</small><b>{{ r.a }} 株</b></button>
      </div>
      <div v-else-if="executed==='dominance'" class="paired-chart">
        <p>● 株数占比　◆ 胸高断面积占比</p>
        <button v-for="r in result.rows" :key="r.label" @click="selectRows(r.label,r.ids)">
          {{ r.label }}<span class="paired-track"><i :style="{left:r.a+'%'}">●</i><i :style="{left:r.b+'%'}">◆</i></span><span>{{ r.a.toFixed(1) }}% / {{ r.b.toFixed(1) }}%</span>
        </button>
      </div>
      <div v-else-if="executed==='layers'" class="layer-chart">
        <div v-for="r in result.rows" :key="r.label"><strong>{{ r.label }} · {{ r.a }} 株</strong>
          <div class="bar"><template v-for="(p,i) in r.parts" :key="p.name"><button v-if="p.ids.length" :style="{ width: 100*p.ids.length/Math.max(...result.rows.map(row=>row.a))+'%', background:colors[i] }" :aria-label="r.label+p.name+p.ids.length+'株'" @click="selectRows(r.label+' · '+p.name,p.ids)">{{ p.ids.length }}</button></template></div>
        </div>
        <p><span v-for="(name,i) in result.columns.slice(1,-1)" :key="name"><i :style="{background:colors[i]}"></i>{{ name }}　</span></p>
      </div>
      <svg v-else class="scatter" viewBox="0 0 570 280" role="group" aria-label="胸径与平均冠幅散点图">
        <path d="M54 15 V225 H550" fill="none" stroke="currentColor"/>
        <g v-for="x in [0,20,40,60,80,100]" :key="x"><text :x="54+x*4.8" y="244" text-anchor="middle">{{ x }}</text></g>
        <g v-for="y in [0,2,4,6,8,10]" :key="y"><text x="44" :y="229-y*20" text-anchor="end">{{ y }}</text></g>
        <text x="250" y="267">胸径（cm）</text><text x="15" y="160" transform="rotate(-90 15 160)">平均冠幅（m）</text>
        <g v-for="r in result.rows" :key="r.label" tabindex="0" role="button" :aria-label="r.label+'，胸径 '+r.a+'，平均冠幅 '+r.b" @click="selectRows(r.label,r.ids)" @keydown.enter.prevent="selectRows(r.label,r.ids)" @keydown.space.prevent="selectRows(r.label,r.ids)">
          <circle :cx="54+r.a*4.8" :cy="225-r.b*20" r="9" fill="transparent"/><circle :cx="54+r.a*4.8" :cy="225-r.b*20" r="4" :fill="selected.includes(r.ids[0]!)?'#973e2c':'#426d59'"/>
        </g>
      </svg>
      <p v-if="selectionLabel" role="status"><strong>{{ selectionLabel }}</strong> · {{ inspected.length ? inspected.map(t => t.id+'号'+t.name).join('、') : '本格没有达到起测标准的树木' }}</p>
      <details :key="executed"><summary>查阅统计表</summary><div class="table-scroll"><table><thead><tr><th v-for="c in result.columns" :key="c">{{ c }}</th></tr></thead><tbody><tr v-for="r in result.rows" :key="r.label"><th scope="row"><button @click="selectRows(r.label,r.ids)">{{ r.label }}</button></th><td v-for="(v,i) in r.values" :key="i">{{ v }}</td></tr></tbody></table></div></details>
      <p>{{ question.prompt }}</p>
    </article>
    <details v-if="Object.keys(saved).length===questions.length" class="summary"><summary>三里亭 1 号样地调查总结</summary><p>第一亚层的 10 株站立活树中有 8 株水杉。杉木在全样地有 6 株，占可鉴定株数的 17.65%，却占这些树胸高断面积的 53.88%。比较各层组成与全样地重要值时，要先说明自己的统计范围。</p></details>
    <QuadratFormulas v-if="Object.keys(saved).length"/>
  </section>
</template>

<style scoped>
.quadrat-analysis {color:#253d32;background:#f2eddd;border-block:1px solid #a79a75;padding:clamp(1rem,3vw,2.6rem)}
.quadrat-analysis h3,.quadrat-analysis h4 {font-family:TianmuReading,KaiTi,serif;color:#243e32;margin:.3em 0 .7em}
.quadrat-analysis h3 {font-size:clamp(1.5rem,3vw,2.5rem)}
.quadrat-analysis select {display:block;min-height:42px;max-width:100%;width:100%;padding:6px;color:#253e31;background:#faf7ed;border:1px solid #9b9a81}
form {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:18px 0}
fieldset {grid-column:1/-1;border:1px solid #c2b89b;margin:0}fieldset label {display:inline-block;margin:4px 12px 4px 0}
form button,.analysis-result button {color:inherit;cursor:pointer}
form button {justify-self:start;background:#294d3f;color:#fff7e2;border:0;padding:9px 20px}
.analysis-result {margin-top:18px;border-top:1px solid #bdae87;padding-top:16px}
.count-grid {display:grid;grid-template-columns:repeat(4,1fr);gap:3px;max-width:32rem}
.count-grid button {display:grid;padding:9px 2px;border:0;color:#153927}
.paired-chart {max-width:45rem}.paired-chart button {background:transparent;border:0;display:grid;grid-template-columns:4em 1fr 9em;gap:.4em;width:100%;align-items:center;text-align:left;padding:.4em}
.paired-track {position:relative;height:1px;background:#adab92;margin-inline:8px}.paired-track i {position:absolute;transform:translate(-50%,-50%);font-style:normal;color:#375c48}.paired-track i+i {color:#95622b}
.bar {display:flex;height:34px;background:#e1dfce;margin:.3em 0 1em}.bar button {border:1px solid #f2eddd;color:white;padding:0;min-width:0}.layer-chart i {display:inline-block;width:.7em;height:.7em;margin-right:4px}
.scatter {display:block;width:100%;max-width:44rem;background:#f8f5e9;color:#44604f}.scatter text {fill:currentColor;font:12px sans-serif}.scatter g[role=button] {cursor:pointer}.scatter g:focus circle:last-child {stroke:#473d29;stroke-width:2px}
.table-scroll {overflow:auto}.table-scroll table {border-collapse:collapse;width:100%;text-align:left}.table-scroll :is(td,th) {border-bottom:1px solid #c1bca4;padding:.45em;white-space:nowrap}.table-scroll button {border:0;background:none;text-decoration:underline}
summary {cursor:pointer;font-weight:600}.summary {margin-top:1em} .quadrat-analysis :focus-visible {outline:2px solid #9b572d;outline-offset:2px}
@media(max-width:620px){form {grid-template-columns:1fr}.paired-chart button {font-size:.8rem;grid-template-columns:3.8em 1fr 8em}}
</style>
