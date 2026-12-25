<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { ArrowUpRight, RotateCcw } from 'lucide-vue-next'
import { localState } from '../localState'

const emit = defineEmits<{ observe: [text: string] }>()
const uid = useId()
type Spot = 0 | 1
type Point = [number, number]
const spots = [
  { name: '甲', x: 267, y: 312, marks: [[310, 273], [300, 302], [275, 321], [245, 321], [210, 305]],
    clue: '沿新干向左下方追踪，看看弯曲的木质部分通到哪里。', finding: '甲处新干与老树基部连成一体，支持基部萌蘖。' },
  { name: '乙', x: 598, y: 330, marks: [[592, 273], [596, 303], [600, 330], [608, 359], [616, 390]],
    clue: '沿幼苗向下看，找找种壳和细根，再看它们与母树之间的空隙。', finding: '乙处幼苗基部有种壳和独立的根，与母树不相连，支持种子更新。' },
] as const
const links = ['与母株相连', '与母株分开']
const methods = ['基部萌蘖', '种子更新']
const meanings = ['新枝从母树基部长出，逐渐形成新干，与原株相连。', '种子萌发形成幼苗，幼苗长出自己的根。']
interface RecordAtSpot { opened: boolean; link: number; method: number }
const blank = (): RecordAtSpot => ({ opened: false, link: -1, method: -1 })
const record = localState<{ current: Spot; sites: [RecordAtSpot, RecordAtSpot] }>('ginkgo-investigation-v1', {
  current: 0, sites: [blank(), blank()],
})
const current = computed(() => record.value.current)
const site = computed(() => record.value.sites[current.value])
const description = computed(() => spots[current.value])
function resolved(i: number) {
  const place = record.value.sites[i]
  return place && place.opened && place.link === i && place.method === i
}
const ready = computed(() => record.value.sites.every((_, i) => resolved(i)))
const hint = computed(() => {
  const { opened, link, method } = site.value
  if (!opened) return '先拂开' + description.value.name + '处的落叶，沿枝条追到基部。'
  if (link < 0) return description.value.clue
  if (link !== current.value) return current.value === 0
    ? '再看甲处的弯折。新干与母树之间，能找到土壤隔开的空隙吗？'
    : '再看乙处的浅色细根。它从种壳边缘伸出，能一直连到母树吗？'
  if (method < 0) return '你已经找到连接线索。哪种更新方式能解释它？'
  if (method !== current.value) return '这个判断和刚才找到的连接线索不一致。可以改选，再对照两处。'
  return description.value.finding
})
const note = computed(() => {
  const evidence = spots.filter((_, i) => resolved(i)).map(s => s.finding)
  if (!evidence.length) return ''
  return '银杏剖面示意 · ' + evidence.join('') + (ready.value ? '判断种群能否延续，还需跟踪幼苗存活和生境变化。' : '')
})
// 只把学生已经查明的证据送入手记草稿。明确保存仍由场景共用的“记入手记”完成。
watch(note, value => emit('observe', value), { immediate: true })

// 以图内坐标保存暂时的笔迹，缩放或横竖屏切换时，落叶与根的位置保持一致。
const drawing = ref<SVGSVGElement>()
const strokes = ref<Point[]>([])
let drag: number | null = null
let previous: Point | undefined
function inspect(id: Spot) {
  record.value.current = id
  record.value.sites[id].opened = true
}
function brush(event: PointerEvent) {
  const matrix = drawing.value?.getScreenCTM()
  if (!matrix || drag !== event.pointerId) return
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
  const marks = strokes.value
  if (previous && Math.hypot(p.x - previous[0], p.y - previous[1]) < 12) return
  if (p.y < 215 || p.y > 441 || p.x < 0 || p.x > 780) return
  // 快速扫过时填补相邻采样点之间的空隙，避免稀疏的触摸事件留下断口。
  const steps = previous ? Math.ceil(Math.hypot(p.x - previous[0], p.y - previous[1]) / 16) : 1
  for (let i = 1; i <= steps; i++) {
    const x = previous ? previous[0] + (p.x - previous[0]) * i / steps : p.x
    const y = previous ? previous[1] + (p.y - previous[1]) * i / steps : p.y
    if (!marks.some(([a, b]) => Math.hypot(a - x, b - y) < 11)) marks.push([Math.round(x), Math.round(y)])
  }
  previous = [p.x, p.y]
  for (const id of [0, 1] as const) {
    if (record.value.sites[id].opened) continue
    const hits = spots[id].marks.filter(([x, y]) => marks.some(([a, b]) => Math.hypot(a - x, b - y) < 45))
    if (hits.length >= 4) inspect(id)
  }
}
function start(event: PointerEvent) {
  if (drag !== null || event.button !== 0) return
  const target = event.currentTarget as HTMLElement
  target.setPointerCapture(event.pointerId)
  drag = event.pointerId
  previous = undefined
  brush(event)
}
function finish(event: PointerEvent) {
  if (event.type === 'pointerup') brush(event)
  if (event.pointerId === drag) drag = null
}
function reset() {
  drag = null
  strokes.value = []
  record.value = { current: 0, sites: [blank(), blank()] }
}

// 落叶和树皮的纹理由固定序列排布，翻页、作答都不会使插图跳动。
const fraction = (index: number, cycle: number) => {
  const sample = Math.sin((index + 1) * cycle) * 413.392
  return sample - Math.floor(sample)
}
const litter = Array.from({ length: 150 }, (_, i) => ({
  x: fraction(i, 47) * 800 - 10, y: 265 + fraction(i, 27) * 101,
  angle: fraction(i, 13) * 360, scale: .32 + fraction(i, 17) * .53,
  color: ['#b88934','#ecbf50','#9b6532','#d99b32','#e3bf67','#b19142'][i % 6],
}))
const leaves = [
  [304, 111, -47, .93], [304, 113, 28, .96], [318, 145, 66, .95],
  [306, 175, -74, .83], [310, 205, 57, .78], [299, 161, -27, .65],
  [576, 190, -48, .84], [576, 188, 23, .87], [586, 219, 68, .76], [591, 242, -62, .65],
]
</script>
<template>
  <section class="ginkgo-study" aria-label="追踪银杏新枝">
    <figure class="ginkgo-plate">
      <div class="plate-label">
        <strong>新枝从哪里来？</strong>
        <span>古银杏更新机制示意</span>
      </div>
      <div class="ginkgo-illustration">
      <svg ref="drawing" class="ginkgo-section" viewBox="0 0 780 465" role="img"
        :aria-label="'银杏教学剖面。左侧母树，中间甲处新干，右侧乙处幼苗。' +
          (record.sites[0].opened ? '甲处新干弯向左侧母树基部，木质部分连续。' : '') +
          (record.sites[1].opened ? '乙处幼苗下方可见种壳，根系独立。' : '')">
        <defs>
          <linearGradient :id="uid+'-sky'" x2="0" y2="1">
            <stop stop-color="#f6eed2"/><stop offset="1" stop-color="#d3dbb6"/>
          </linearGradient>
          <linearGradient :id="uid+'-earth'" x2="0" y2="1">
            <stop stop-color="#8f633e"/><stop offset=".48" stop-color="#bb8854"/><stop offset="1" stop-color="#8c6044"/>
          </linearGradient>
          <linearGradient :id="uid+'-wood'" x2="1" y2=".2">
            <stop stop-color="#5f4633"/><stop offset=".34" stop-color="#866947"/>
            <stop offset=".65" stop-color="#ad895c"/><stop offset="1" stop-color="#6d5137"/>
          </linearGradient>
          <pattern :id="uid+'-paper'" width="103" height="67" patternUnits="userSpaceOnUse">
            <path v-for="i in 33" :key="i" :d="'M'+(fraction(i,42)*103)+' '+(fraction(i,16)*67)+'l'+(1+fraction(i,31)*4)+' -1'" :stroke="i%3 ? '#f4dba1' : '#69542f'" stroke-width=".8"/>
          </pattern>
          <pattern :id="uid+'-grit'" width="97" height="69" patternUnits="userSpaceOnUse">
            <path d="M2 9l8 -1m32 18l5 -2m35 29l8 1M12 62l11 -2m27 -8l3 1m17 -45l7 1" stroke="#edd79c" stroke-width="2" opacity=".5"/>
            <path d="M9 42l9 -3 6 3 -9 3ZM64 20l7 -2 3 3 -6 1ZM41 66l5 -5 4 4Z" fill="#503a29" opacity=".28"/>
          </pattern>
          <g :id="uid+'-fan'">
            <!-- 两瓣银杏扇叶和分叉叶脉 -->
            <path d="M0 0Q-6 -14 0 -30" stroke="#827135" stroke-width="2" fill="none"/>
            <path d="M0 -27C-12 -36 -35 -46 -37 -63Q-32 -70 -24 -69Q-18 -80 -5 -75L1 -58
              Q3 -66 9 -77Q21 -77 25 -70Q36 -72 41 -59C34 -47 13 -38 0 -27Z" fill="currentColor" stroke="#694923" stroke-opacity=".45" stroke-width="1.1"/>
            <path d="M0 -28Q-4 -51 -11 -74M-4 -49L-24 -69M-2 -33Q-18 -49 -34 -62M1 -30Q13 -49 14 -75M9 -48L26 -69M4 -32Q28 -49 36 -61"
              fill="none" stroke="#fff1ad" stroke-opacity=".7" stroke-width="1.3"/>
          </g>
          <mask :id="uid+'-mask'" maskUnits="userSpaceOnUse" x="0" y="200" width="780" height="265">
            <rect y="200" width="780" height="265" fill="white"/>
            <circle v-for="([x,y], i) in strokes" :key="i" :cx="x" :cy="y" r="47" fill="black"/>
            <path v-if="record.sites[0].opened" fill="black"
              d="M122 263Q147 219 207 235Q242 221 282 228Q331 197 377 252Q397 276 377 333Q378 375 310 386Q244 416 165 372Q97 352 122 263"/>
            <path v-if="record.sites[1].opened" fill="black"
              d="M471 328Q441 254 526 241Q590 198 645 234Q728 234 728 319Q752 412 659 435Q559 463 515 413Q463 384 471 328"/>
          </mask>
        </defs>
        <!-- 远山、林下草丛与母树 -->
        <path :fill="'url(#'+uid+'-sky)'" d="M0 0H780V320H0Z"/>
        <circle cx="680" cy="79" r="46" fill="#efc86b" opacity=".48"/>
        <path d="M2 169Q61 123 147 130T266 156Q308 161 373 126T469 107Q497 78 566 117T659 132Q756 85 780 84V289H0Z" fill="#c0cbaf" opacity=".65"/>
        <path d="M0 194Q65 177 136 198T291 186Q363 155 463 179T632 164L780 113V282H0Z" fill="#99ad8b" opacity=".42"/>
        <path d="M0 230Q113 163 202 220T344 224Q436 191 481 217T626 216Q723 213 780 177V297H0Z" fill="#768b62" opacity=".43"/>
        <g fill="none" stroke-linecap="round">
          <path v-for="i in 78" :key="i" :d="'M'+(i*10)+' 275q-1 -19 '+(fraction(i,71)*30-15)+' '+(-26-fraction(i,41)*35)"
            :stroke="i%2 ? '#879848':'#718049'" :stroke-width="i%3 + 1" opacity=".68"/>
        </g>
        <path d="M0 258Q80 246 163 253T320 252T457 249Q547 264 646 253T780 256V465H0Z" :fill="'url(#'+uid+'-earth)'"/>
        <path d="M0 388Q119 373 210 404T384 384T539 398Q681 367 780 391V465H0Z" fill="#452e25" opacity=".19"/>
        <path d="M0 261H780V465H0Z" :fill="'url(#'+uid+'-grit)'"/>
        <g fill="none" stroke="#e5b66f" stroke-linecap="round" opacity=".38">
          <path d="M0 420Q83 406 186 434T420 423T637 441T787 416M15 432Q91 414 153 438M443 419Q520 410 566 428"/>
        </g>
        <path d="M26 -4Q43 74 38 166C41 219 20 269 -29 301L-3 344Q80 313 113 337Q130 359 113 409Q149 379 154 340
          Q168 316 212 331Q249 340 296 329Q235 315 208 289Q158 258 159 180Q151 102 177 59L216 -5H180L152 17L164 -6Z"
          :fill="'url(#'+uid+'-wood)'" stroke="#513c2b" stroke-width="3"/>
        <g fill="none" stroke-linecap="round">
          <path v-for="i in 17" :key="i" :transform="'translate('+(31+i*7.5)+' '+(-fraction(i,37)*36)+')'"
            :d="'M0 0q'+(15-i)+' 63 1 100t3 95q'+(i-5)+' 49 '+(i*2-15)+' '+(58+fraction(i,33)*55)"
            :stroke="i%3===0?'#d6b176':'#463527'" :stroke-width="1+i%4" opacity=".56"/>
          <path d="M94 -1Q123 63 84 112T73 229Q75 272 52 284M143 48Q132 81 140 116T132 182Q129 211 155 249M50 153Q60 201 46 240"
            stroke="#473a29" stroke-width="5" opacity=".8"/>
          <path d="M123 312Q99 338 65 347T13 394M87 336Q47 330 0 356M151 329Q187 352 210 389T291 428M207 384Q245 401 291 396"
            stroke="#59402d" stroke-width="6"/>
          <path d="M200 324Q267 350 296 378Q340 415 399 393M304 381Q342 380 370 360M199 378Q213 410 198 443M144 365L159 403L151 428"
            stroke="#775031" stroke-width="4"/>
        </g>
        <path d="M18 255Q31 209 39 208Q68 208 55 222Q68 229 47 238Q37 269 0 281Z" fill="#66733c"/>
        <path d="M164 243Q136 222 147 204T165 228L191 264Q169 277 148 255Z" fill="#647141"/>
        <!-- 甲的枝条与树基连续，乙的胚根、种壳独立可辨 -->
        <path d="M181 290Q253 317 281 296Q306 278 302 231Q309 187 305 106L311 109Q320 195 319 249
          Q325 326 283 335Q234 348 194 326" fill="#826138" stroke="#574028" stroke-width="3"/>
        <path d="M196 307Q262 332 291 311T311 216L309 107" fill="none" stroke="#d8b06b" stroke-width="4"/>
        <path d="M306 210Q317 150 305 102M310 176L291 145M307 149L320 138M579 189Q597 229 592 273T598 332" fill="none" stroke="#48662e" stroke-width="6" stroke-linecap="round"/>
        <path d="M596 326Q616 351 607 377T626 428M609 365Q571 380 566 414M612 391Q652 393 670 421M607 379Q627 364 652 371M580 388L550 393M607 404L595 436" stroke="#f1d68c" fill="none" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M599 332Q566 343 558 314Q561 299 592 309Q596 320 599 332Z" fill="#e6ce94" stroke="#785326" stroke-width="3"/>
        <path d="M562 315Q583 313 599 332M571 305Q585 304 592 315" fill="none" stroke="#fff5c2" stroke-width="3"/>
        <use v-for="([x,y,rotation,scale],i) in leaves" :key="i" :href="'#'+uid+'-fan'"
          :transform="'translate('+x+' '+y+') rotate('+rotation+') scale('+scale+')'"
          :color="['#5e7739','#97a02f','#b7ac2c','#657f3b'][i%4]"/>
        <g v-for="(p,i) in spots" :key="p.name" :transform="'translate(' + (i ? 702 : 419) + ' ' + (i ? 150 : 79) + ')'">
          <path d="M-9 15L-58 52" fill="none" stroke="#57452b" stroke-width="1.6"/>
          <circle r="23" fill="#f8f0d8" stroke="#73522c" stroke-width="1.5"/>
          <text text-anchor="middle" y="10" font-size="30" fill="#183f2e">{{ p.name }}</text>
        </g>
        <text x="101" y="96" text-anchor="middle" font-size="26" fill="#fff2cc" stroke="#5d442b" stroke-width="5" paint-order="stroke">母树</text>
        <g :mask="'url(#'+uid+'-mask)'">
          <path d="M0 261Q114 239 217 252T413 250Q508 261 604 249T780 254V438Q714 438 643 446T483 429T265 435T0 427Z" fill="#936542"/>
          <rect y="270" width="780" height="163" :fill="'url(#'+uid+'-grit)'"/>
          <path d="M0 260Q100 234 225 257T491 254Q570 239 658 253T780 248" fill="none" stroke="#755536" stroke-width="25"/>
          <use v-for="(l,i) in litter" :key="i" :href="'#'+uid+'-fan'" :color="l.color"
            :transform="'translate('+l.x+' '+l.y+') rotate('+l.angle+') scale('+l.scale+')'"/>
        </g>
        <path d="M0 0H780V465H0Z" :fill="'url(#'+uid+'-paper)'" opacity=".35" pointer-events="none"/>
        <g v-for="(p,i) in spots" :key="p.name">
          <path v-if="record.sites[i]?.opened" :d="i ? 'M585 220Q594 243 593 284T601 331Q618 351 609 382T625 428' : 'M309 170Q314 248 310 274Q306 344 191 310'"
            fill="none" stroke="#fff1aa" stroke-width="5" stroke-dasharray="8 8" stroke-linecap="round" class="ginkgo-trace"/>
          <g v-else :transform="'translate('+p.x+' '+p.y+')'">
            <circle r="48" fill="#1a3727" fill-opacity=".25" stroke="#fff8d4" stroke-width="2.4" stroke-dasharray="5 7"/>
            <path :transform="i ? 'rotate(90)' : 'rotate(-12)'" d="M-26 1Q-6 -14 26 1M-15 -1L-28 1L-20 -11M17 -10L28 1L14 1" fill="none" stroke="#fff9e1" stroke-width="4" stroke-linecap="round"/>
          </g>
        </g>
      </svg>
      <!-- 只在落叶层接收划动。上方枝叶、页面边缘仍可滚动，触摸区与缩放后的图同步。 -->
      <div class="ginkgo-brush" :class="{ traced: record.sites.every(s => s.opened) }" aria-hidden="true"
        @pointerdown="start" @pointermove="brush" @pointerup="finish" @pointercancel="finish" @lostpointercapture="finish"/>
      </div>
      <div class="ginkgo-strip">
        <button v-for="i in ([0,1] as const)" :key="i" type="button" :aria-pressed="record.sites[i].opened"
          :aria-label="record.sites[i].opened ? '查看'+spots[i].name+'处剖面' : '拂开'+spots[i].name+'处落叶'" @click="inspect(i)">
          {{ record.sites[i].opened ? '查看' : '拂开' }}{{ spots[i].name }}处
          <span v-if="record.sites[i].opened" aria-hidden="true"> ✓</span>
        </button>
        <button type="button" class="again" @click="reset"><RotateCcw :size="15" aria-hidden="true"/>重新观察</button>
      </div>
      <figcaption>轻拂图中落叶，或用按钮查看剖面。保护区内只远观，不拨土、不动根。</figcaption>
    </figure>
    <div class="ginkgo-notes">
      <div class="ginkgo-tabs" role="group" aria-label="切换观察位置">
        <button v-for="i in ([0,1] as const)" :key="i" type="button" :aria-pressed="current === i"
          @click="record.current = i">{{ spots[i].name }}处{{ i ? '幼苗' : '新干' }}<span v-if="resolved(i)"> ✓</span></button>
      </div>
      <fieldset>
        <legend>枝条向下通到哪里？</legend>
        <div class="ginkgo-pair">
          <button v-for="(link,i) in links" :key="link" type="button" :aria-pressed="site.link === i"
            @click="site.link = i">{{ link }}</button>
        </div>
      </fieldset>
      <fieldset>
        <legend>这支持哪种更新方式？</legend>
        <div class="ginkgo-pair">
          <button v-for="(method,i) in methods" :key="method" type="button" :aria-pressed="site.method === i"
            @click="site.method = i">{{ method }}</button>
        </div>
      </fieldset>
      <div class="ginkgo-feedback" role="status">
        <p v-if="site.method !== -1 && !resolved(current)">{{ meanings[site.method] }}</p>
        <p>{{ hint }}</p>
        <p v-if="ready">两处都查明了。单凭一次观察，能判断幼苗能否长成大树吗？</p>
      </div>
      <button v-if="resolved(current) && !ready" class="compare" type="button" @click="record.current = current === 0 ? 1 : 0">
        对照{{ current === 0 ? '乙' : '甲' }}处 →
      </button>
      <div class="ginkgo-photos">
        <a href="/story/geography/ginkgo-leaf.webp" target="_blank" rel="noopener">
          <img src="/story/geography/ginkgo-leaf.webp" alt="银杏叶形观察照片" loading="lazy">
          <span>银杏叶 <ArrowUpRight :size="15" aria-hidden="true"/></span>
        </a>
        <a href="/story/geography/ginkgo-seed.webp" target="_blank" rel="noopener">
          <img src="/story/geography/ginkgo-seed.webp" alt="银杏种子观察照片" loading="lazy">
          <span>银杏种子 <ArrowUpRight :size="15" aria-hidden="true"/></span>
        </a>
      </div>
      <div class="ginkgo-attribution"><span>地理组观察素材</span><a href="#experience-02">返回山货簿看白果 ↗</a></div>
    </div>
  </section>
</template>
<style scoped>
.ginkgo-study {
  --pine: #163e32;
  --ochre: #815320;
  --rule: #ccc5aa;
  --leaf: #e6ebdb;
  --script: var(--kai, TianmuReading, STKaiti, KaiTi, serif);
  display: grid;
  grid-template-columns: minmax(0,1.65fr) minmax(318px,1fr);
  gap: clamp(20px,3vw,44px);
  color: #203d32;
  background: #f7f4e8;
  padding: clamp(12px,1.6vw,26px);
  border-block: 1px solid var(--rule);
  font: 16px/1.6 var(--script);
}
.ginkgo-plate, .ginkgo-notes, .ginkgo-study fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
.plate-label, .ginkgo-attribution, .ginkgo-strip { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.plate-label, .ginkgo-attribution { justify-content: space-between; }
.plate-label { margin-bottom: 12px; }
.plate-label strong { font: 400 clamp(23px,2vw,32px)/1.35 var(--script); }
.plate-label span, .ginkgo-attribution, .ginkgo-plate figcaption { font-size: 14px; color: #515e47; }
.ginkgo-section { display: block; width: 100%; user-select: none; -webkit-user-select: none; }
.ginkgo-illustration { position: relative; }
.ginkgo-brush { position: absolute; inset: 46.2% 0 4.2%; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
.ginkgo-brush:active { cursor: grabbing; }
.ginkgo-brush.traced { touch-action: pan-y; cursor: default; pointer-events: none; }
.ginkgo-trace { animation: ginkgo-path .75s ease-out; }
@keyframes ginkgo-path { from {stroke-dashoffset: 70; opacity: 0} }
.ginkgo-strip { margin-block: 14px 9px; }
.ginkgo-study button {
  min-width: 0;
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 4px;
  border: 1px solid #9f9c7e;
  border-radius: 2px;
  background: #fffdf4;
  color: var(--pine);
  font: 17px/1.4 var(--script);
  min-height: 42px;
  padding: 7px 12px;
}
.ginkgo-study button:hover { background: var(--leaf); border-color: var(--pine); }
.ginkgo-study button[aria-pressed=true], .ginkgo-study button.compare {
  background: var(--pine);
  color: #fff9e8;
  border-color: var(--pine);
}
.ginkgo-strip button.again { margin-left: auto; color: var(--ochre); padding-inline: 4px; border: 0; background: none; }
.ginkgo-study :is(button,a):focus-visible { outline: 2px solid #93602c; outline-offset: 2px; }
.ginkgo-tabs, .ginkgo-pair, .ginkgo-photos { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 8px; }
.ginkgo-tabs { border-bottom: 1px solid var(--rule); }
.ginkgo-tabs button, .ginkgo-tabs button[aria-pressed=true] { font-size: 19px; background: none; color: var(--pine); border: 0; border-bottom: 3px solid transparent; }
.ginkgo-tabs button[aria-pressed=true] { border-color: var(--ochre); color: var(--ochre); }
.ginkgo-study fieldset { margin-block: 16px; }
.ginkgo-study legend { font-size: 18px; margin-bottom: 6px; padding: 0; }
.ginkgo-pair button { padding-inline: 4px; }
.ginkgo-feedback { padding: 10px 14px; background: var(--leaf); border-inline-start: 2px solid var(--ochre); }
.ginkgo-feedback p { margin: 0; color: var(--pine); }
.ginkgo-feedback p+p { margin-top: 4px; }
.ginkgo-notes .compare { margin-top: 10px; }
.ginkgo-photos { margin-top: 16px; }
.ginkgo-photos a { color: var(--pine); text-decoration: none; }
.ginkgo-photos img { width: 100%; height: clamp(90px,8vw,140px); display: block; object-fit: contain; background: #ebe8d8; }
.ginkgo-photos span { display: flex; align-items: center; gap: 4px; font-size: 15px; }
.ginkgo-attribution { margin-top: 6px; border-top: 1px solid var(--rule); padding-top: 8px; }
@media (max-width: 900px) {
  .ginkgo-study { grid-template-columns: minmax(0,1fr); gap: 16px; }
}
@media (max-width: 500px) {
  .ginkgo-study { padding: 10px; }
  .plate-label { row-gap: 3px; }
  .ginkgo-strip { gap: 5px; margin-top: 9px; }
  .ginkgo-study button { padding-inline: 6px; font-size: 16px; }
  .ginkgo-strip button { font-size: 15px; }
  .ginkgo-study fieldset { margin-block: 12px; }
}
@media (prefers-reduced-motion: reduce) { .ginkgo-trace { animation: none; } }
</style>
