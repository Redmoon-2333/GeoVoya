<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowRight, ArrowUpRight, Check, GripVertical, Leaf, RotateCcw, ShoppingBasket, Sprout } from 'lucide-vue-next'
import { localProducts as products } from '../course/chapters'
import { describeHarvest, parts, plateOrder, registerOf, registers, specimens } from '../course/harvest'
import { localState } from '../localState'
import LocalProductMark from './LocalProductMark.vue'

const emit = defineEmits<{ observe: [text: string] }>()
interface Log { found: number[]; placement: (number | null)[]; verified: boolean; focus: number }
const blank = (): Log => ({ found: [], placement: products.map(() => null), verified: false, focus: plateOrder[0]! })
const log = localState<Log>('linan-harvest-v1', blank())
const bag = localState<number[]>('local-products', [])
const valid = (i: number) => plateOrder.includes(i)
if (!Array.isArray(bag.value)) bag.value = []
const saved = log.value
if (typeof saved?.verified !== 'boolean' || !Array.isArray(saved.found) || !saved.found.every(valid) || !valid(saved.focus) ||
    new Set(saved.found).size !== saved.found.length || !Array.isArray(saved.placement) ||
    saved.placement.length !== products.length ||
    (saved.found.length !== products.length && saved.placement.some(b => b !== null)) || !saved.placement.every(b => b === null || b === 0 || b === 1) ||
    registers.some((_, i) => saved.placement.filter(b => b === i).length > 3) ||
    (saved.verified && (saved.found.length !== products.length || !saved.placement.every((b,i) => registerOf(i) === b)))) {
  log.value = blank()
}
const allFound = computed(() => log.value.found.length === products.length)
const stage = ref(log.value.verified ? 2 : allFound.value ? 1 : 0)
const selected = computed(() => log.value.focus)
const specimen = computed(() => specimens[selected.value]!)
const product = computed(() => products[selected.value]!)
const known = computed(() => log.value.found.includes(selected.value))
const packed = computed(() => log.value.placement.filter(b => b !== null).length)
const status = ref('')
const trouble = ref<number[]>([])
const root = ref<HTMLElement>()
const toConfirm = ref(false)
const picked = (i:number) => log.value.found.includes(i)
const byTray = (n:number) => plateOrder.filter(i => log.value.placement[i] === n)
const trayLabel = (n: number) => byTray(n).map(i => products[i]!.name).join('、')
const footer = computed(() => describeHarvest(log.value.found, log.value.verified, selected.value))
watch(footer, text => emit('observe', text), { immediate: true })

function inspect(i: number) {
  log.value.focus = i
  status.value = ''
}
function changeStage(n:number) {
  if (n === 1 && !allFound.value || n === 2 && !log.value.verified) return
  stage.value = n
  status.value = ''
  toConfirm.value = false
  nextTick(() => {
    root.value?.focus({ preventScroll: true })
    if ((root.value?.getBoundingClientRect().top ?? 0) < 90) root.value?.scrollIntoView({ block: 'start', behavior: 'instant' })
  })
}
// 收藏沿用原物产袋，重做调查时仅重置山货簿。
function keep(indices: number[]) {
  bag.value = Array.from(new Set([...bag.value.filter(valid), ...indices]))
}
function sample(i: number, part: number) {
  inspect(i)
  if (picked(i)) return
  const item = specimens[i]!
  if (part !== item.part) {
    status.value = '再看看。' + item.clue
    return
  }
  log.value.found.push(i)
  status.value = products[i]!.description
}
function distribute(i: number, n: number) {
  inspect(i)
  if (log.value.verified) return
  const from = log.value.placement[i]
  if (from !== n && byTray(n).length === 3) {
    status.value = '这只竹匾已满。先取回一件，再放入' + products[i]!.name + '。'
    return
  }
  log.value.placement[i] = from === n ? null : n
  trouble.value = trouble.value.filter(j => j !== i)
  status.value = products[i]!.name + (from === n ? '已取回。' : '放进了' + registers[n]!.name + '。')
  const remaining = plateOrder.find(j => log.value.placement[j] === null && j !== i)
  if (remaining !== undefined && from !== n) log.value.focus = remaining
}
function verify() {
  if (packed.value < products.length) return
  trouble.value = plateOrder.filter(i => log.value.placement[i] !== registerOf(i))
  if (trouble.value.length) {
    const i = trouble.value[0]!
    log.value.focus = i
    status.value = '看一下标出的山货。' + products[i]!.name + '来自' + specimens[i]!.find + '，对应哪一份清单？'
    return
  }
  log.value.verified = true
  changeStage(2)
}
function restart() {
  log.value = blank()
  trouble.value = []
  changeStage(0)
}

// 触屏只在把手上接管手势，插图其余区域留给页面滚动。点选和拖放共用同一套判定。
let hold: { id:number; item:number; x:number; y:number } | undefined
const moving = ref<{ item:number; x:number; y:number; over:number }>()
function begin(e:PointerEvent, item:number) {
  if (!e.isPrimary || e.button !== 0 || stage.value === 2 || log.value.verified) return
  if (e.pointerType === 'touch' && !(e.target as Element).closest('.goods-grip')) return
  hold = { id:e.pointerId, item, x:e.clientX, y:e.clientY }
  const el = e.currentTarget as HTMLElement
  el.setPointerCapture(e.pointerId)
}
function aim(e:PointerEvent) {
  if (!hold || hold.id !== e.pointerId) return
  if (!moving.value && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 6) return
  const zone = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-bin]')
  const over = zone && root.value?.contains(zone) ? Number(zone.dataset.bin) : -1
  moving.value = { item:hold.item, x:e.clientX, y:e.clientY, over }
}
function release(e:PointerEvent) {
  if (!hold || hold.id !== e.pointerId) return
  const i = hold.item
  if (e.type === 'pointerup') {
    aim(e)
    const n = moving.value?.over
    if (n === undefined) inspect(i)
    else if (n >= 0) {
      if (stage.value === 0) sample(i, n)
      else if (log.value.placement[i] !== n) distribute(i, n)
    }
  }
  hold = undefined
  moving.value = undefined
}
</script>

<template>
  <div ref="root" class="harvest-desk" tabindex="-1" aria-label="临安山货调查">
    <nav aria-label="山货调查步骤" class="goods-route">
      <button v-for="(name, n) in ['辨认原料', '分装三宝', '山货簿']" :key="name" type="button"
        :aria-current="stage === n ? 'step' : undefined" :disabled="n === 1 ? !allFound : n === 2 && !log.verified"
        @click="changeStage(n)"><span>0{{ n + 1 }}</span>{{ name }}</button>
      <span>{{ stage === 0 ? '已辨认 ' + log.found.length + ' / 6' : stage === 1 ? '已分装 ' + packed + ' / 6' : '两份清单已核对' }}</span>
    </nav>
    <div class="goods-spread">
      <section class="botanical-plate">
        <h5>{{ ['山货取自植物的哪一部分？', '哪三样装在一起？', '临安的新老三宝'][stage] }}</h5>
        <p v-if="stage === 0">选一幅图，按线索找出山货取自哪里。也可以拖住图上的把手，把它送到对应部位。</p>
        <p v-else-if="stage === 1">根据两张清单分装，每匾三件。选中一件再选竹匾，或直接拖入。</p>
        <p v-else>现在认识它们了。选一件山货，看看从哪棵植物上能找到它。</p>
        <div class="goods-grid" role="group" aria-label="六种山货">
          <button v-for="i in plateOrder" :key="i" type="button" class="goods-item" :data-product="i"
            :class="{ 'needs-review': trouble.includes(i) }" :aria-pressed="selected === i"
            :aria-label="picked(i) ? products[i]!.name : specimens[i]!.tree"
            @pointerdown="begin($event, i)" @pointermove="aim" @pointerup="release"
            @pointercancel="release" @lostpointercapture="release"
            @click="(!$event.detail || ($event as PointerEvent).pointerType === 'touch' || log.verified) && !($event.target as Element).closest('.goods-grip') && inspect(i)">
            <span v-if="!log.verified && (stage === 1 || !picked(i))" class="goods-grip" aria-hidden="true"><GripVertical :size="17"/></span>
            <Check v-if="picked(i) && stage === 0" class="picked-mark" :size="19" aria-hidden="true"/>
            <LocalProductMark :key="Number(picked(i))" :index="i" :plant="!picked(i)" />
            <b>{{ picked(i) ? products[i]!.name : specimens[i]!.tree }}</b>
            <small v-if="stage === 1">{{ trouble.includes(i) ? '再核对' : log.placement[i] === null ? '尚未放入' : registers[log.placement[i]!]!.name }}</small>
          </button>
        </div>
      </section>
      <section v-if="stage === 0" class="goods-work">
        <div class="goods-kicker">{{ known ? '辨认记录' : '山里人的线索' }}</div>
        <h5>{{ specimen.tree }}<template v-if="known"> · {{ product.name }}</template></h5>
        <div role="status"><p>{{ status || (known ? product.description : specimen.clue) }}</p></div>
        <div class="part-rack" role="group" aria-label="取用部位">
          <button v-for="(part,n) in parts" :key="part" type="button" :data-bin="n"
            :class="{ over: moving?.over === n, match: known && specimen.part === n }"
            :aria-disabled="known" @click="!known && sample(selected, n)">
            <Sprout v-if="!n" :size="20"/><ShoppingBasket v-else-if="n === 1" :size="20"/><Leaf v-else :size="20"/>
            {{ part }}<Check v-if="known && specimen.part === n" :size="18"/>
          </button>
        </div>
        <div v-if="known" class="goods-actions">
          <button class="goods-alt" type="button" :disabled="bag.includes(selected)" @click="keep([selected])">{{ bag.includes(selected) ? '已收藏到物产袋' : '收藏这件物产' }}</button>
          <button v-if="!allFound" type="button" class="goods-next" @click="inspect(plateOrder.find(i => !picked(i))!)">辨认下一件 <ArrowRight :size="17"/></button>
          <button v-else type="button" class="goods-next" @click="changeStage(log.verified ? 2 : 1)">{{ log.verified ? '回到山货簿' : '开始分装' }} <ArrowRight :size="17"/></button>
        </div>
        <small v-else class="goods-fine">拿不准时，可以先观察另一株。</small>
      </section>
      <section v-else class="goods-work">
        <div class="goods-kicker">{{ stage === 1 ? '山家清单' : '临安年鉴 · 物产摘记' }}</div>
        <div v-for="(r,n) in registers" :key="r.name" class="basket-line" :class="{ over: moving?.over === n }" :data-bin="n">
          <button type="button" class="basket-target" :aria-label="r.name" :disabled="log.verified" @click="distribute(selected,n)">
            <strong>{{ r.name }}</strong><span>{{ stage === 1 ? r.hint : trayLabel(n) }}</span>
          </button>
          <div class="basket-contents">
            <button v-for="i in byTray(n)" :key="i" type="button" :class="{ 'needs-review':trouble.includes(i) }"
              :aria-label="(log.verified ? '查看' : '取回') + products[i]!.name" @click="log.verified ? inspect(i) : distribute(i,n)">
              <LocalProductMark :index="i"/><span>{{products[i]!.name}}</span>
            </button>
            <span v-for="slot in 3 - byTray(n).length" :key="'slot'+slot" class="basket-empty" aria-hidden="true" @click="distribute(selected, n)">＋</span>
          </div>
        </div>
        <template v-if="!log.verified">
          <p role="status">{{ status || '手里拿着' + product.name + '。点匾里的山货可以取回。' }}</p>
          <button type="button" class="goods-next" :disabled="packed !== 6" @click="verify">核对清单 <Check :size="17"/></button>
        </template>
        <template v-else>
          <p>年鉴里的「茶叶、笋干、萸肉」，在这桌山货里分别是天目青顶、石笋干、药枣。</p>
          <div class="goods-actions">
            <button type="button" class="goods-next" :disabled="plateOrder.every(i=>bag.includes(i))" @click="keep(plateOrder)"> {{ plateOrder.every(i=>bag.includes(i)) ? '六件山货都在物产袋里' : '整份收入物产袋' }}</button>
            <button type="button" class="goods-alt" @click="toConfirm=!toConfirm"><RotateCcw :size="15"/>再调查一次</button>
          </div>
          <div v-if="toConfirm" class="goods-confirm">
            <p>重新辨认会清空这桌山货的进度。已经收藏的物产和收录的手记会保留。</p>
            <button type="button" class="goods-alt" @click="toConfirm=false">保留进度</button>
            <button type="button" class="goods-next" @click="restart">清空重来</button>
          </div>
        </template>
      </section>
    </div>
    <footer class="goods-footer">
      <template v-if="known">
        <p v-if="stage !== 0"><strong>{{ product.name }}</strong>　{{ product.description }}</p>
        <a v-if="specimen.route" :href="'#experience-'+specimen.route">{{ specimen.link }}<ArrowUpRight :size="15"/></a>
        <details v-else-if="selected === 2"><summary>山核桃经济林怎么观察？</summary><p>观察林下植被和坡面裸露的地方。下雨时，哪一处更可能流失表土？还需要怎样的对比？</p></details>
      </template>
      <a href="https://www.linan.gov.cn/attach/0/b0c4f574b6224343b5904b2aa811e6db.pdf#page=10" target="_blank" rel="noopener noreferrer">查阅《临安年鉴》<ArrowUpRight :size="15"/></a>
    </footer>
    <Teleport to="body"><div v-if="moving" class="goods-float" :style="{left:moving.x+'px',top:moving.y+'px'}"><LocalProductMark :index="moving.item" :plant="!picked(moving.item)"/></div></Teleport>
  </div>
</template>

<style scoped>
.harvest-desk {
  --study-panel:rgba(13,34,27,.84);
  --study-float:rgba(14,35,28,.96);
  --study-edge:rgba(189,213,185,.28);
  --study-gold:#e7c790;
  backdrop-filter:var(--glass-filter);
  color:var(--ink);background:var(--study-panel);border:1px solid var(--study-edge);
  --wood:var(--study-gold);--rule:var(--study-edge);--forest:var(--accent);
  text-shadow:none;font:16px/1.65 "Microsoft YaHei","PingFang SC",sans-serif;
}
.harvest-desk {scroll-margin-top:calc(var(--header-height) + 56px)}
.harvest-desk:focus { outline:none }
.harvest-desk button {color:inherit;background:none;border:0;border-radius:0;padding:0;cursor:pointer}
.harvest-desk :is(button,a,summary):focus-visible {outline:3px solid var(--study-gold);outline-offset:-3px}
.harvest-desk button:disabled {cursor:default}
.goods-route,.goods-route button,.goods-route>span,.goods-actions,.goods-footer,.goods-footer a,
.goods-work .goods-next,.goods-work .goods-alt {display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.goods-route {border-bottom:1px solid var(--study-edge);background:var(--paper);padding:0 clamp(15px,3vw,48px);gap:clamp(18px,3.4vw,60px)}
.goods-route button {min-height:53px;font:18px var(--kai);border-bottom:3px solid transparent}
.goods-route button span,.goods-kicker,.goods-route>span {font:14px/1.5 Georgia,"Microsoft YaHei",sans-serif;color:var(--wood);letter-spacing:.055em}
.goods-route button[aria-current] {color:var(--accent);font-weight:bold;border-color:currentColor}
.goods-route button:disabled {color:var(--muted);opacity:1}
.harvest-desk .basket-target:disabled {opacity:1}
.goods-route>span {margin-left:auto;font-variant-numeric:tabular-nums}
.goods-spread {display:grid;grid-template-columns:minmax(0,1.42fr) minmax(340px,1fr)}
.goods-spread>section {padding:clamp(24px,2.4vw,42px) clamp(22px,3vw,52px);min-width:0}
.botanical-plate {background:radial-gradient(ellipse at 30% 20%,#34574780,#142e2361 88%,#081e19b5);border-right:1px solid var(--rule)}
.goods-spread h5 {margin:0;font:400 clamp(24px,2.2vw,36px)/1.32 var(--kai);color:var(--forest)}
.harvest-desk p {margin:9px 0;color:var(--muted);font:inherit;line-height:1.75}
.goods-grid {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:20px;gap:10px}
.goods-item {position:relative;display:grid;justify-items:center;align-content:center;min-width:0;user-select:none;-webkit-user-select:none;touch-action:pan-y pinch-zoom}
.goods-grid .goods-item {padding:10px 0 12px;border:1px solid transparent;border-bottom-color:var(--study-edge);transition:background .2s}
.goods-grid .goods-item:hover {background:var(--pale);border-color:var(--line)}
.goods-grid .goods-item[aria-pressed=true] {background:var(--pale);border-color:#5d805e;box-shadow:inset 0 -3px #527954}
.goods-grid .goods-item>svg:not(.picked-mark) {display:block;width:100%;max-width:225px;max-height:clamp(112px,15vh,165px);object-fit:contain;pointer-events:none}
.goods-item b {font:600 18px var(--kai);margin-top:5px}
.goods-item small {font-size:13px}
.goods-grip,.picked-mark {position:absolute;top:0;left:0}
.goods-grip {width:38px;height:42px;display:grid;place-items:center;touch-action:none;color:var(--muted);cursor:grab;z-index:1}
.picked-mark {left:8px;top:8px;color:var(--accent)}
.goods-work {background:linear-gradient(90deg,#ddd6c444,transparent 4%);align-self:stretch}
.goods-kicker {display:flex;align-items:center;gap:12px;margin-bottom:16px}
.goods-kicker::before {content:'';width:26px;height:1px;background:currentColor}
.goods-work [role=status] {min-height:5em}
.part-rack {margin:14px 0;display:grid;gap:9px}
.part-rack button {display:flex;align-items:center;text-align:left;padding:10px 18px;gap:14px;border:1px solid var(--study-edge);min-height:57px;background:var(--field);font:18px var(--kai);border-radius:4px}
.part-rack button>svg:nth-child(2) {margin-left:auto}
.part-rack button:not([aria-disabled=true]):hover,.part-rack .match,.part-rack .over,.basket-line.over,.basket-line:hover {background:var(--pale);border-color:var(--line)}
.part-rack button[aria-disabled=true] {cursor:default}
.goods-actions {margin-top:20px}
.goods-work .goods-next,.goods-work .goods-alt {justify-content:center;min-height:44px;padding:8px 16px;border-radius:4px;font-size:15px;border:1px solid #73947e}
.goods-work .goods-next {background:var(--forest);color:var(--on-accent);border-color:var(--forest)}
.goods-work .goods-next:disabled {opacity:1;background:var(--pale);color:var(--muted);border-color:var(--study-edge)}
.goods-work .goods-next:not(:disabled):hover {background:var(--accent-hover)}
.goods-work .goods-alt:not(:disabled):hover {background:var(--pale)}
.goods-fine {font-size:14px;color:var(--muted)}
.basket-line {margin:0 0 12px;border:1px solid var(--rule);background:var(--paper)}
.basket-line .basket-target {display:flex;text-align:left;padding:12px;gap:15px;width:100%;align-items:center;line-height:1.55;font-size:14px}
.basket-target strong {font:600 20px var(--kai);white-space:nowrap;color:var(--wood)}
.basket-contents {
  display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;padding:6px;
  background:repeating-linear-gradient(30deg,#d4b27f59 0 2px,transparent 2px 7px),repeating-linear-gradient(-30deg,#b3965a42 0 1px,#e4d1a745 1px 6px);
}
.basket-contents>button,.basket-empty {display:grid;place-items:center;align-content:center;min-height:68px;color:var(--study-gold);background:var(--study-float);border:1px solid var(--line);border-radius:3px;font-size:14px}
.basket-empty {background:var(--pale);border-style:dashed}
.basket-contents>button svg {height:42px;max-width:100%}
.harvest-desk .needs-review small {color:var(--error)}
.harvest-desk .goods-grid .needs-review,.harvest-desk .basket-contents .needs-review {border:2px dashed var(--error);color:var(--error)}
.goods-footer {padding:12px clamp(18px,3vw,50px);font-size:14px;gap:18px;border-top:1px solid var(--rule)}
.goods-footer a,.goods-footer summary {display:inline-flex;gap:4px;color:var(--accent);align-items:center;min-height:36px;text-decoration:underline;text-underline-offset:3px}
.goods-footer a:last-child {margin-left:auto}
.goods-footer p {margin:0}
.goods-confirm {margin-top:10px}
.goods-confirm button {display:inline-flex!important;margin-right:8px}
.goods-float {width:108px;position:fixed;z-index:300;transform:translate(-50%,-80%);pointer-events:none;filter:drop-shadow(0 8px 4px #27342635)}
.goods-float svg {display:block;width:100%}
@media(max-width:870px) {
  .goods-spread {grid-template-columns:1fr}
  .goods-spread>section {padding:18px}
  .botanical-plate {border:0;border-bottom:1px solid var(--rule)}
  .goods-kicker {margin:0 0 6px}
  .goods-grid {margin-top:10px;gap:5px}
  .goods-grid .goods-item {padding:7px 0}
  .goods-grid .goods-item>svg:not(.picked-mark) {max-height:113px}
  .goods-item b {font-size:16px}
  .goods-work [role=status] {min-height:0}
  .part-rack {display:flex;gap:5px}
  .part-rack button {flex:1;justify-content:center;align-items:center;gap:2px;flex-direction:column;min-height:64px;font-size:15px;padding:6px 2px}
  .part-rack .match {font-weight:bold;box-shadow:inset 0 -2px #347152}
  .part-rack button svg:nth-child(2) {display:none}
  .goods-route {gap:20px}
  .goods-actions {margin-top:8px}
  .goods-fine {display:none}
}
@media(max-width:560px) {
  .harvest-desk {font-size:14px}
  .goods-route {gap:12px;padding:0 10px;justify-content:space-between}
  .goods-route button {min-height:44px;font-size:16px}
  .goods-route button span {display:none}
  .goods-route>span {font-size:12px;margin:0}
  .goods-grid .goods-item>svg:not(.picked-mark) {max-height:81px}
  .goods-grip {width:29px;height:34px;place-items:start;color:var(--muted);padding-top:4px}
  .goods-spread>section {padding:14px 12px}
  .goods-spread h5 {font-size:21px}
  .goods-footer {gap:6px 12px}
  .goods-footer a:last-child {margin:0}
  .goods-kicker {display:none}
  .goods-spread p {margin:5px 0}
}
@media(max-width:385px) {
  .goods-route {gap:7px}
  .goods-route button {font-size:14px}
  .goods-route>span {font-size:11px;letter-spacing:0}
  .goods-spread>section {padding:12px 8px}
  .goods-item b {font-size:14px}
  .part-rack button {font-size:14px}
}
</style>
