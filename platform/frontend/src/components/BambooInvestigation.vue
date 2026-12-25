<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { Flag } from 'lucide-vue-next'
import { localState } from '../localState'

const emit = defineEmits<{ observe: [text: string] }>()
const uid = useId()
const edge = 245
const shoot = 320
const stages = [
  { title: '前段', at: 36, reading: '鞭尖在林内，未见笋', note: '竹鞭仍在竹林一侧。' },
  { title: '中段', at: 62, reading: '鞭尖在林外，未见笋', note: '竹鞭已越过地表林缘，地面上还看不到新笋。' },
  { title: '后段', at: 85, reading: '鞭尖在林外，新笋出土', note: '竹鞭已越过地表林缘，林外有新笋破土。' },
]
const stands = [
  { name: '阔叶林', clue: '留意林下幼树，沿途查找零星竹株。' },
  { name: '竹阔混交林', clue: '把竹株、阔叶树和幼树分开登记，比较林冠组成。' },
  { name: '毛竹林', clue: '记录成竹和新笋，观察竹竿从哪里开始变得稀疏。' },
]
const plots = ['竹林内', '原林缘', '阔叶林内']
const methods = ['仅调查这一次', '回到相同样点复查', '对照同地多期影像']
interface Survey {
  open: boolean
  amount: number
  firstMark?: number
  mark?: number
  stand: number
  samples: (number | null)[]
  plots: number[]
  method: number
  checked: boolean
}
const survey = localState<Survey>('bamboo-investigation-v1', {
  open: false, amount: 50, stand: 0, samples: [null, null, null], plots: [], method: -1, checked: false,
})
const path = ref<SVGPathElement>()
const slider = ref<HTMLInputElement>()
const marker = ref<HTMLInputElement>()
const amount = ref(survey.value.amount)
const markedAt = ref(survey.value.mark ?? 194)
const editing = ref(!survey.value.open)
const marking = computed(() => editing.value || !survey.value.open)
const relative = (x: number) => x < edge - 5 ? '在末排竹竿内侧' : x > edge + 5 ? '在末排竹竿外侧' : '靠近末排竹竿'
const movingMark = computed(() => marking.value ? markedAt.value : survey.value.mark)

// 横向位置由原曲线求出。滑杆表示曲线长度的百分比，不是调查日期、距离或生长速度。
function pointAt(value: number) {
  const p = path.value
  return p?.getPointAtLength(p.getTotalLength() * value / 100)
}
const tip = computed(() => pointAt(amount.value))
const stage = computed(() => {
  const x = tip.value?.x ?? 0
  return x <= edge ? 0 : x < shoot ? 1 : 2
})
const samples = computed(() => survey.value.samples.map(v => v === null ? null : pointAt(v)?.x))
const captured = computed(() => samples.value.filter(x => x != null).length)
const markReading = computed(() => {
  const mark = survey.value.mark
  if (mark === undefined) return '以末排竹竿为原林缘，比较三次取样。'
  return '你的标线' + relative(mark) + '，鞭尖' + ((tip.value?.x ?? 0) > mark ? '已越过你的标线。' : '还没越过你的标线。')
})
const summary = computed(() => {
  const [before, hidden, after] = samples.value
  if (before != null && hidden != null && after != null) return '前两次地面都没新笋，鞭尖却已越过林缘。后来出笋的位置也未必就是鞭尖。'
  if (hidden == null && captured.value) return '再查中段。地面还没新笋时，鞭尖能到哪里？'
  if (hidden != null && before == null) return '回到前段取一份样，比较没有新笋的两次观察。'
  if (hidden != null && after == null) return '再看后段，把出笋处与鞭尖对齐比较。'
  return '拖动土层里的鞭尖，在不同阶段各留一次样。也可以选一段直接查看。'
})
const gaps = computed(() => plots.filter((_, i) => !survey.value.plots.includes(i)))
// 用学生截取的剖面回放调查设计，只显示选中地段当时肉眼可见的现象。
function visibleAt(i: number) {
  if (!survey.value.plots.includes(2)) return '林外未设点'
  return i === 2 ? '林外有新笋' : '林外未见笋'
}
const missed = computed(() => {
  if (!survey.value.plots.includes(2) && samples.value[2] != null) return '没查林外，后段已经破土的新笋也会漏记。'
  if (survey.value.plots.includes(2) && samples.value[1] != null) return '中段查了林外也看不到新笋，地下鞭尖却已越界。'
  return ''
})
const feedback = computed(() => {
  const s = survey.value
  const spatial = gaps.value.length ? '还缺' + gaps.value.join('、') + '的对照。' : '样带跨过了原林缘。'
  if (s.method === 0) return spatial + '一次调查只能说明当时的分布，无法判断林界是否推进。'
  if (s.method === 1) return spatial + '复查时沿用原来的样点和计数范围，比较新竹、幼树和林冠组成。'
  return spatial + '多期影像可以比较林冠边界。地下竹鞭仍需其他证据，不能从影像直接判定。'
})
const entry = computed(() => {
  const s = survey.value
  if (!s.open || !tip.value) return ''
  const parts = ['竹鞭生长示意图中，' + stages[stage.value].note]
  if (s.firstMark !== undefined && s.mark !== undefined) {
    parts.push('我初标的林界' + relative(s.firstMark)
      + (s.mark === s.firstMark ? '' : '，改标后' + relative(s.mark)) + '。')
  }
  if (captured.value) {
    const seen = stages.flatMap((item, i) => samples.value[i] == null ? [] : [item.title + item.reading])
    parts.push('剖面取样 · ' + seen.join('，') + '。')
  }
  if (s.checked) {
    parts.push('拟在' + plots.filter((_, i) => s.plots.includes(i)).join('、') + '设点，' + methods[s.method] + '。' + missed.value + feedback.value)
  }
  return parts.join(' ')
})
watch(entry, text => { if (text) emit('observe', text) })

// 拖动期间只移动图形，松手才持久化。直接使用剖面或滑杆时保留示范线，不替学生落标。
function move(v: number) {
  amount.value = v
  editing.value = false
  survey.value.open = true
}
function slide(event: Event) {
  move((event.target as HTMLInputElement).valueAsNumber)
  survey.value.amount = amount.value
}
async function focusSoil() {
  await nextTick()
  slider.value?.focus({ preventScroll: true })
  slider.value?.closest('figure')?.scrollIntoView({ block: 'nearest' })
}
function markEdge() {
  const s = survey.value
  s.firstMark ??= markedAt.value
  s.mark = markedAt.value
  move(amount.value)
  void focusSoil()
}
async function amend() {
  editing.value = true
  await nextTick()
  marker.value?.focus()
}
function revisit(i: number) {
  move(survey.value.samples[i] ?? stages[i].at)
  survey.value.amount = amount.value
  void focusSoil()
}
function sample() {
  survey.value.samples[stage.value] = amount.value
}
function togglePlot(i: number) {
  const s = survey.value
  s.checked = false
  s.plots = s.plots.includes(i) ? s.plots.filter(n => n !== i) : [...s.plots, i]
}

type Drag = { id: number; x: number; y: number; mark: boolean; horizontal: boolean }
let drag: Drag | undefined
function toProfile(e: PointerEvent) {
  const matrix = path.value?.getScreenCTM()
  if (matrix) return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
}
function start(e: PointerEvent) {
  const p = toProfile(e)
  if (!p || !e.isPrimary || e.button !== 0 || drag) return
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, mark: marking.value && p.y < 163, horizontal: false }
  const svg = e.currentTarget as SVGSVGElement
  svg.setPointerCapture(e.pointerId)
}
function trace(e: PointerEvent) {
  const d = drag
  if (!d || d.id !== e.pointerId) return
  if (!d.horizontal) {
    const dx = Math.abs(e.clientX - d.x), dy = Math.abs(e.clientY - d.y)
    if (Math.max(dx, dy) < 5 && e.type !== 'pointerup') return
    if (dy > dx && dy >= 5) { drag = undefined; return }
    d.horizontal = true
  }
  const p = toProfile(e)
  if (!p) return
  if (d.mark) {
    markedAt.value = Math.max(55, Math.min(425, Math.round(p.x)))
    return
  }
  // 曲线上横坐标单调递增，按横坐标反查曲线长度，确保拖到林缘与键盘推进得出同一结果。
  let lo = 5, hi = 100
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (pointAt(mid + .5)!.x < p.x) lo = mid + 1
    else hi = mid
  }
  move(lo)
}
function end(e: PointerEvent) {
  if (drag?.id !== e.pointerId) return
  if (e.type === 'pointerup') trace(e)
  survey.value.amount = amount.value
  drag = undefined
}
</script>

<template>
  <div class="bamboo-investigation">
    <div class="folio-work" :class="{planning: captured && !marking}">
      <figure>
        <h5>{{ marking ? '只看地面，竹林到哪里为止？' : '地下鞭尖和地上的笋，谁先越界？' }}</h5>
        <svg viewBox="0 0 480 270" class="botany bamboo" role="img" aria-label="竹林边界与地下竹鞭生长剖面"
          @pointerdown="start" @pointermove="trace" @pointerup="end" @pointercancel="end" @lostpointercapture="end">
          <defs>
            <linearGradient :id="uid+'-sky'" x2="0" y2="1">
              <stop stop-color="#d3e3d7"/><stop offset=".58" stop-color="#f6f2df"/>
            </linearGradient>
            <pattern :id="uid+'-soil'" width="36" height="23" patternUnits="userSpaceOnUse">
              <path d="M1 8l5 1M18 19h4M28 6h2" stroke="#513f2e" opacity=".6" stroke-width="1.5"/>
              <circle cx="16" cy="6" r="1.4" fill="#cead7c"/>
            </pattern>
            <g :id="uid+'-cane'" fill="none" stroke-linecap="round">
              <path d="M0 0Q9 -77 -3 -170" stroke="currentColor" stroke-width="7"/>
              <path d="M4 -2Q12 -85 0 -169" stroke="#a0ab72" stroke-width="1.6"/>
              <path d="M-1 -28H7M0 -66H9M-1 -103H8M-4 -142H5" stroke="#cabf85" stroke-width="2"/>
              <path d="M4 -66Q16 -84 30 -90M4 -103Q-15 -120 -23 -136M0 -141L13 -155" stroke="currentColor" stroke-width="2"/>
              <path d="M20 -85Q40 -85 48 -71Q33 -82 20 -85M17 -81Q33 -78 34 -62Q29 -73 17 -81M30 -90Q47 -102 55 -96Q44 -96 30 -90M-17 -129Q-38 -133 -45 -114Q-32 -127 -17 -129M-9 -118Q-28 -117 -31 -100Q-20 -114 -9 -118M-22 -135Q-36 -151 -42 -140Q-38 -143 -22 -135M12 -155Q29 -151 33 -138Q21 -151 12 -155" fill="currentColor"/>
            </g>
            <g :id="uid+'-tree'">
              <path d="M-9 2Q3 -38 -6 -64L-24 -89 -2 -69 1 -93 7 -63 30 -90 8 -51Q4 -17 12 2Z" fill="#795f44"/>
              <path d="M-44 -75Q-65 -98 -48 -111Q-45 -136 -27 -132Q-14 -160 14 -145Q31 -149 42 -120Q64 -115 54 -94Q62 -69 31 -65Q16 -50 -4 -62Q-32 -53 -44 -75" fill="currentColor"/>
              <path d="M-45 -96Q-58 -117 -32 -124Q-24 -142 2 -134Q29 -138 28 -109Q14 -117 -4 -96Q-32 -109 -45 -96" fill="#c5c881" opacity=".29"/>
            </g>
          </defs>
          <rect width="480" height="270" :fill="'url(#'+uid+'-sky)'"/>
          <path d="M0 104L88 55 141 71 224 52 272 65 343 39 435 65 480 36V168H0Z" fill="#94ac96" opacity=".44"/>
          <path d="M0 123Q141 53 256 110T480 78V180H0Z" fill="#839a79" opacity=".42"/>
          <g color="#41674d">
            <use :href="'#'+uid+'-tree'" transform="translate(467 152) scale(1.18)"/>
            <use :href="'#'+uid+'-tree'" transform="translate(370 154) scale(.81)" color="#608260"/>
            <use :href="'#'+uid+'-tree'" transform="translate(418 151) scale(.55)" color="#769354"/>
          </g>
          <g opacity=".52" color="#466b4d">
            <use v-for="x in [14,41,77,115,135,166,207,224]" :key="x" :href="'#'+uid+'-cane'" :transform="'translate('+x+' 170) scale(.73 1.07)'"/>
          </g>
          <use v-for="(x,i) in [18,60,95,150,187,edge]" :key="x" :href="'#'+uid+'-cane'"
            :transform="'translate('+x+' 164) scale('+(i%2 ? '-1' : '1')+' 1)'" :color="i%2 ? '#214d39' : '#557641'"/>
          <path d="M0 163Q67 151 142 164T302 158T480 151V270H0Z" fill="#90684b" stroke="#64744b" stroke-width="6"/>
          <path d="M0 209Q83 192 188 210T380 201T480 213V270H0Z" fill="#73503b"/>
          <rect y="165" width="480" height="105" :fill="'url(#'+uid+'-soil)'"/>
          <g v-if="!marking">
            <path :d="'M'+edge+' 124V255'" stroke="#f8ecc5" stroke-width="2" stroke-dasharray="4 4"/>
            <path d="M59 156L61 188Q59 211 69 220M151 162L148 194L140 214M185 164Q179 195 201 202" fill="none" stroke="#d0b074" stroke-width="4"/>
            <text :x="edge" y="116" text-anchor="middle" class="bamboo-ink">原林缘</text>
          </g>
          <g :visibility="marking ? 'hidden' : 'visible'">
            <path ref="path" d="M14 211Q85 236 155 212T302 207T457 199" fill="none" stroke="#efd393" stroke-width="7"
              stroke-linecap="round" pathLength="100" :stroke-dasharray="amount+' 105'"/>
            <g v-if="stage === 2" :transform="'translate('+shoot+' 0)'">
              <path d="M-4 212Q-1 187 -2 161L5 132L15 160L6 167L3 212Z" fill="#edc47f" stroke="#865631" stroke-width="2"/>
              <path d="M-3 163L11 153M-1 148L14 159M1 185L7 181" stroke="#915f38" stroke-width="2"/>
              <text x="-2" y="119" class="bamboo-ink" text-anchor="middle">新笋</text>
            </g>
            <circle v-if="tip" :cx="tip.x" :cy="tip.y" r="7" fill="#ffedb8" stroke="#294935" stroke-width="3"/>
            <text v-if="tip" :x="Math.max(31,Math.min(447,tip.x))" y="253" fill="#f9e9bb" text-anchor="middle">鞭尖</text>
          </g>
          <text v-if="marking" x="240" y="216" fill="#f8eace" text-anchor="middle">土层下藏着什么？</text>
          <g v-if="movingMark !== undefined" :transform="'translate('+movingMark+' 0)'">
            <path d="M0 42V161" stroke="#f8f1d4" stroke-width="5"/>
            <path d="M0 42V161" stroke="#97451d" stroke-width="2"/>
            <path d="M0 18H48L41 31 48 44H0Z" fill="#913f1c"/>
            <text x="20" y="36" fill="#ffefc9" text-anchor="middle">标线</text>
          </g>
        </svg>
        <div class="soil-control">
          <label>
            <span>拖动观察竹鞭越界</span>
            <input ref="slider" type="range" aria-label="拖动观察竹鞭越界" min="5" max="100" :value="amount"
              :aria-valuetext="marking ? '滑动查看地下竹鞭' : stages[stage].note" @input="slide"/>
          </label>
          <p v-if="!marking" role="status">{{ stages[stage].note }}</p>
          <p v-else>先根据竹竿位置落标。也可直接拖动土层，按原林缘观察。</p>
        </div>
        <figcaption>剖面为地下茎繁殖机制示意，图中距离和移动速度不代表实际生长量。</figcaption>
      </figure>
      <section class="bamboo-ledger" aria-label="竹林观察记录">
        <template v-if="marking">
          <h5>{{ survey.mark === undefined ? '标出地表林界' : '重新标出地表林界' }}</h5>
          <p>沿竹竿向下看，找到最后一排竹竿的基部。在图上点选或拖动红线，标下你认为的竹林边界。</p>
          <label class="mark-position">移动林界标线
            <input ref="marker" v-model.number="markedAt" type="range" min="55" max="425"
              :aria-valuetext="'距图左侧约为图宽的' + Math.round(markedAt/480*100) + '%'"
              @keydown.enter="markEdge" />
          </label>
          <button class="action" type="button" @click="markEdge">落标并揭开土层</button>
        </template>
        <template v-else>
          <div class="sample-header">
            <h5>同一条林缘</h5>
            <button class="link-button" type="button" @click="amend">{{ survey.mark === undefined ? '补标林界' : '重新落标' }}</button>
          </div>
          <p>{{ markReading }}</p>
          <button class="action" type="button" :disabled="survey.samples[stage] === amount" @click="sample">
            {{ stages[stage].title }} · {{ survey.samples[stage] === amount ? '已取样' : survey.samples[stage] === null ? '在这里取样' : '更新取样' }}
          </button>
          <ol class="bamboo-series" aria-label="剖面取样对照">
            <li v-for="(item,i) in stages" :key="item.title" :aria-current="stage === i ? 'step' : undefined">
              <b>{{ item.title }}</b>
              <div>
                <span>{{ samples[i] == null ? '尚未取样' : item.reading }}</span>
                <svg v-if="samples[i] != null" viewBox="0 0 480 44" aria-hidden="true">
                  <path d="M0 21H480" stroke="#acb29d" stroke-width="3"/>
                  <path :d="'M'+edge+' 0V44'" stroke="#855829" stroke-width="4" stroke-dasharray="6 3"/>
                  <path :d="'M14 29H'+samples[i]" stroke="#235343" stroke-width="8"/>
                  <circle :cx="samples[i]!" cy="29" r="10" fill="#235343"/>
                  <path v-if="i===2" :d="'M'+(shoot-11)+' 21l11 -21 11 21Z'" fill="#9d4e28"/>
                </svg>
              </div>
              <button type="button" :aria-label="(samples[i] == null ? '补测' : '回看')+item.title" @click="revisit(i)">
                {{ samples[i] == null ? '补测' : '回看' }}
              </button>
            </li>
          </ol>
          <p class="series-key" v-if="captured">虚线为原林缘，圆点为鞭尖，三角为新笋。</p>
          <p class="field-prompt" aria-live="polite">{{ summary }}</p>
        </template>
      </section>
      <section v-if="captured && !marking" class="sample-plan" aria-label="设计现场样带">
        <div>
          <h5>实地调查，在哪里设点？</h5>
          <p>从竹林穿过原林缘，走向阔叶林。点选样点插旗，再点可撤下。</p>
          <div class="bamboo-plots" role="group" aria-label="选择调查样点">
            <button v-for="(place,i) in plots" :key="place" type="button" :aria-pressed="survey.plots.includes(i)" @click="togglePlot(i)">
              <Flag :size="17" aria-hidden="true" :fill="survey.plots.includes(i) ? 'currentColor' : 'none'"/>
              {{ place }}
            </button>
          </div>
          <label class="confirm-method">如何核实林界是否移动？
            <select v-model.number="survey.method" @change="survey.checked=false">
              <option :value="-1">请选择调查方式</option>
              <option v-for="(method,i) in methods" :key="method" :value="i">{{ method }}</option>
            </select>
          </label>
          <button type="button" class="action" :disabled="!survey.plots.length || survey.method < 0 || survey.checked" @click="survey.checked=true">
            {{ survey.checked ? '已检验，可调整方案' : '检验取样方案' }}
          </button>
          <div v-if="survey.checked" class="field-prompt" role="status">
            <b>按这条样带，只看地面</b>
            <div class="plot-replay">
              <template v-for="(item,i) in stages" :key="item.title">
                <span v-if="samples[i] != null">{{ item.title }} · {{ visibleAt(i) }}</span>
              </template>
            </div>
            {{ missed }}{{ feedback }}
          </div>
        </div>
      </section>
      <div class="stand-check">
        <label>切换林分结构
          <select v-model.number="survey.stand">
            <option v-for="(s,i) in stands" :key="s.name" :value="i">{{ s.name }}</option>
          </select>
        </label>
        <svg class="stand-diagram" viewBox="0 0 400 62" role="img" aria-label="所选林分结构示意">
          <use v-for="i in 11" :key="i" :href="'#'+uid+(survey.stand===2 || (survey.stand===1 && i%2===0) ? '-cane' : '-tree')"
            :transform="'translate('+i*33+' 60) scale(.37 .'+(31+i%4*3)+')'" :color="i%2 ? '#5f835c' : '#365e46'"/>
        </svg>
        <p>{{ stands[survey.stand].clue }}</p>
      </div>
      <footer>
        <span>比较林分时，别忘了坡位、土壤和经营方式也可能不同。</span>
        <a href="#experience-02">返回物产图鉴 ↗</a>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.bamboo-investigation {container-type:inline-size;--pine:#163e32;--gold:#976628;--line:#d7d3bf;--soft:#e7eee5;--sheet:#f7f4e8}
.bamboo-investigation .folio-work {
  display:grid;grid-template-columns:minmax(0,1.55fr) minmax(328px,1fr);align-items:start;
  font:16px/1.7 "Microsoft YaHei","PingFang SC",sans-serif;background:var(--sheet);color:#203d32;color-scheme:light;
}
.folio-work figure {min-width:0;margin:0;scroll-margin-top:calc(var(--header-height) + 56px)}
.folio-work h5 {margin:0;font:400 clamp(22px,2.1cqw,31px)/1.36 var(--kai);color:var(--pine);text-wrap:balance}
.folio-work figure h5 {padding:18px clamp(13px,2cqw,30px)}
.folio-work p {margin:10px 0;line-height:1.7}
.bamboo {display:block;width:100%;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none;cursor:ew-resize}
.bamboo text {font:15px var(--kai)}
.bamboo .bamboo-ink {fill:#163e32;stroke:#f7f4e8;stroke-width:4px;paint-order:stroke fill}
.folio-work .soil-control {padding:10px clamp(13px,2cqw,30px);background:var(--soft)}
.folio-work .soil-control p {margin:0}
.folio-work label {display:block;font:17px/1.5 var(--kai);margin:0}
.folio-work .soil-control label {display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.folio-work input[type=range] {
  display:block;flex:1 1 100px;width:100%;margin:0;padding:0;min-height:42px;accent-color:var(--pine);
  cursor:pointer;background:none;border:0;box-shadow:none
}
.folio-work figcaption {padding:12px clamp(13px,2cqw,30px);font:15px/1.6 var(--kai);color:#516655}
.bamboo-ledger,.sample-plan>div,.stand-check {min-width:0;padding:18px clamp(15px,2cqw,32px)}
.bamboo-ledger {border-left:1px solid var(--line);align-self:stretch}
.folio-work .mark-position {margin:18px 0 10px}
.folio-work :is(button,select) {
  background:transparent;color:var(--pine);font:17px/1.4 var(--kai);min-height:43px;
  border:1px solid #718478;border-radius:2px;padding:7px 13px;cursor:pointer
}
.folio-work button:disabled {cursor:default;opacity:1;border-color:var(--line);color:#526356;background:var(--soft)}
.folio-work button.action:not(:disabled),.folio-work button[aria-pressed=true] {background:var(--pine);border-color:var(--pine);color:var(--sheet)}
.folio-work button.link-button {border:0;padding:3px 0;text-decoration:underline;text-underline-offset:4px;font-size:15px}
@media(hover:hover) {
  .folio-work button:not(:disabled):hover {background:#d5e4d6;color:var(--pine)}
  .folio-work button:is(.action,[aria-pressed=true]):not(:disabled):hover {background:#315a4b;color:#fff}
}
.folio-work :is(input,select,a,button):focus-visible {outline:3px solid var(--gold);outline-offset:2px}
.stand-check {border-top:1px solid var(--line);border-left:1px solid var(--line);min-width:0;align-self:stretch}
@container (min-width:841px) {
  .folio-work:not(.planning) figure {grid-row:span 2}
  .folio-work:not(.planning) {grid-template-rows:auto 1fr auto}
}
.stand-diagram {display:block;width:100%;margin-top:12px;background:var(--soft)}
.folio-work .stand-check label,.folio-work .confirm-method {display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap}
.folio-work select {min-width:0;flex:1 1 148px;width:auto;padding-inline:10px;font-size:16px;background:#fffdf5}
.sample-header,.folio-work footer {display:flex;align-items:center;justify-content:space-between;gap:6px 12px;flex-wrap:wrap}
.bamboo-series {list-style:none;margin:16px 0 0;padding:0}
.bamboo-series li {
  display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:10px;
  border-top:1px solid var(--line);padding:9px 4px;font:16px/1.55 var(--kai)
}
.bamboo-series li:last-child {border-bottom:1px solid var(--line)}
.bamboo-series li[aria-current] {background:var(--soft)}
.bamboo-series li b {color:var(--gold);font-weight:400}
.bamboo-series svg {display:block;width:100%;margin-top:3px}
.folio-work .bamboo-series button {padding:6px 10px;font-size:15px}
.folio-work .series-key {font:15px/1.55 var(--kai);color:#526451}
.folio-work .field-prompt {padding:6px 0 6px 12px;border-left:2px solid var(--gold);margin-bottom:0}
.sample-plan .field-prompt {margin-top:16px}
.plot-replay {display:flex;flex-wrap:wrap;gap:3px 16px;color:#684925;font:16px/1.8 var(--kai);margin:5px 0 8px}
.sample-plan {border-top:1px solid var(--line)}
.bamboo-plots {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0}
.folio-work .bamboo-plots button {display:flex;justify-content:center;align-items:center;gap:6px;padding:6px 2px}
.folio-work .confirm-method {margin-bottom:12px}
.folio-work footer {grid-column:1/-1;padding:8px clamp(12px,2cqw,28px);border-top:1px solid var(--line);font:16px/1.6 var(--kai)}
.folio-work footer a {display:inline-flex;align-items:center;min-height:44px;color:var(--pine);text-underline-offset:4px;margin-right:42px}
@container (max-width:840px) {
  .bamboo-investigation .folio-work {grid-template-columns:minmax(0,1fr);font-size:15px}
  .folio-work .bamboo-ledger,.folio-work .stand-check {border-left:0;border-top:1px solid var(--line)}
  .bamboo-ledger,.sample-plan>div,.stand-check {padding:14px}
  .folio-work :is(button,input,select) {min-height:44px}
  .folio-work .soil-control label {gap:0 10px}
  .folio-work figure h5 {padding-block:12px}
}
@container (max-width:430px) {
  .bamboo text {font-size:18px}
  .folio-work .soil-control label {display:block}
  .bamboo-plots {gap:5px}
  .folio-work .bamboo-plots button {font-size:15px;gap:4px}
  .bamboo-plots svg {width:14px}
  .bamboo-series li {font-size:15px;gap:6px}
}
@container (max-width:336px) {
  .folio-work .bamboo-plots button {flex-direction:column;padding-block:8px}
}
</style>
