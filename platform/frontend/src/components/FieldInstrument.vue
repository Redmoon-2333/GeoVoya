<script setup lang="ts">
import { computed, nextTick, defineAsyncComponent, ref } from 'vue'
import { Map as MapIcon, MoveHorizontal } from 'lucide-vue-next'
import type { StoryScene } from '../course/chapters'
import { demoCatalog } from '../demoCatalog'
import { localState } from '../localState'
import StudyMap from './StudyMap.vue'
import { fieldMap, useStudiedReserve } from '../course/fieldMaps'
import RegionAtlas from './RegionAtlas.vue'
import LocalProductMark from './LocalProductMark.vue'
const LocalPanorama=defineAsyncComponent(()=>import('./LocalPanorama.vue'))
const props=defineProps<{scene:StoryScene; entries:[string,string][]}>()
const emit=defineEmits<{observe:[text:string]}>()
const pick=ref(-1), flip=ref(false), amount=ref(50), panorama=ref(false), guess=ref(-1)
const turnReady = ref(false)
function turnTray() { flip.value = !flip.value; pick.value = -1 }
const active=computed(()=>props.entries[pick.value])
function select(i:number){pick.value=i;const item=props.entries[i];if(item)emit('observe',item.join(' · '))}
const productCollection=localState<number[]>('local-products',[])
function collectProduct(){if(pick.value>=0 && !productCollection.value.includes(pick.value))productCollection.value.push(pick.value)}
const stand=ref(0), beam=ref('')

const route=[
 ['禅源寺','约 325–350 m','chanyuan.webp'],['三里亭','约 640 m','tianmu-forest-1.webp'],['七里亭','约 960 m','qili.webp'],['开山老殿','约 1020–1100 m','']]
const site=computed(()=>route[Math.max(0,pick.value)]!)
const slopes=[['谷底','易积水','风弱','黏重'],['山腰缓坡','排水通畅','避强风','土层疏松'],['山脊','易干燥','迎风','土层薄']]
const studiedReserve = useStudiedReserve()
const teaSheet = ref<'tea' | 'comparison'>()
const teaButton = ref<HTMLButtonElement>()
const hasTea = !!fieldMap('tea')
function viewTea() {
  if (!hasTea) return
  teaSheet.value = studiedReserve.value && fieldMap('comparison') ? 'comparison' : 'tea'
}
async function returnToSlope() {
  teaSheet.value = undefined
  await nextTick()
  teaButton.value?.focus({preventScroll:true})
  const slope = teaButton.value?.closest('.folio-work')
  if (slope && slope.getBoundingClientRect().top < 90) slope.scrollIntoView({block:'start'})
}
const soilIndex=ref(-1)
const ph=[[400,5.46],[800,5.23],[1000,4.51],[1300,3.94],[1500,3.94]]
function soil(i:number){soilIndex.value=i;emit('observe','土壤文献样地 '+ph[i]![0]+' m，pH '+ph[i]![1]+'（2022年6月，0–20 cm）')}
const landmarks='/lessons/tianmu/landmarks/'
function travel(i:number){pick.value=i;emit('observe',route[i]!.slice(0,2).join(' · '))}
const forestEdge = 245
const rhizome = ref<SVGPathElement>()
// 滑杆表示曲线长度的百分比，越界和出笋按鞭尖在剖面中的实际横坐标判断。
const tip = computed(() => {
  const path = rhizome.value
  return path?.getPointAtLength(path.getTotalLength() * amount.value / 100)
})
const hasShoot = computed(() => (tip.value?.x ?? 0) >= 320)
const bambooNote = computed(() => {
  if ((tip.value?.x ?? 0) <= forestEdge) return '竹鞭仍在竹林一侧。'
  return hasShoot.value ? '竹鞭已越过地表林缘，林外有新笋破土。' : '竹鞭已越过地表林缘，地面上还看不到新笋。'
})
function observePosition() {
  emit('observe', props.scene.code === '07'
    ? '两张老大树王照片的拍摄角度不同，可借围栏的位置对照树干。'
    : '竹鞭生长示意图中，' + bambooNote.value)
}
function moveSlider(event: Event) {
  amount.value = (event.target as HTMLInputElement).valueAsNumber
  observePosition()
}

let drag: { id: number; x: number; y: number; horizontal: boolean } | undefined
let handledTrayGesture = false
function startDrag(event: PointerEvent) {
  if (drag || !event.isPrimary || event.button !== 0) return
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false }
  handledTrayGesture = false
  // 保留竹匾内按钮的原生点击，拖出图面后仍可继续操作。
  const target = (event.target as Element).closest('button') ?? event.currentTarget as Element
  target.setPointerCapture(event.pointerId)
}
function moveDrag(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  const dx = Math.abs(event.clientX - drag.x), dy = Math.abs(event.clientY - drag.y)
  if (!drag.horizontal) {
    if (Math.max(dx, dy) < 6) return
    if (dy > dx) { drag = undefined; return }
    drag.horizontal = true
  }
  if (props.scene.code === '02') {
    handledTrayGesture = true
    turnReady.value = dx >= 40 && dx > dy
    return
  }
  if (props.scene.code === '07') {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
    amount.value = Math.max(0, Math.min(100, Math.round(100 * (event.clientX - box.left) / box.width)))
  } else {
    // SVG 居中缩放后可能留白，先把指针映射回剖面坐标。
    const matrix = rhizome.value?.getScreenCTM()
    if (!matrix) return
    const { x } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    amount.value = Math.max(5, Math.min(100, Math.round(100 * (x - 14) / (457 - 14))))
  }
  observePosition()
}
function endDrag(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  if (event.type === 'pointerup') {
    moveDrag(event)
    if (turnReady.value) turnTray()
    else if (drag && !drag.horizontal && event.pointerType === 'touch') {
      // 快速轻扫后浏览器可能吞掉下一次 click，短触直接选中并忽略补发的点击。
      const product = (event.target as Element).closest<HTMLButtonElement>('button[data-product]')
      if (product) {
        select(Number(product.dataset.product))
        handledTrayGesture = true
      }
    }
  }
  turnReady.value = false
  drag = undefined
}
const gestures = {
  pointerdown: startDrag, pointermove: moveDrag, pointerup: endDrag,
  pointercancel: endDrag, lostpointercapture: endDrag,
}
</script>

<template>
  <RegionAtlas v-if="scene.code === '01'" @located="emit('observe',$event)"/>
  <div v-else-if="scene.code === '02'" class="folio-work">
    <figure class="specimen-figure">
      <div class="harvest" :class="{'turn-ready': turnReady}" :key="String(flip)" v-on="gestures">
        <button v-for="i in (flip ? [3,4,5] : [0,1,2])" :key="i" :aria-pressed="pick === i"
          :data-product="i" @click="(!$event.detail || !handledTrayGesture) && select(i)">
          <LocalProductMark :index="i"/>{{ entries[i]![0] }}
        </button>
      </div>
      <figcaption>临安{{ flip ? '新' : '老' }}三宝 · {{ turnReady ? '松开翻面' : '点选物产，左右轻扫翻面' }}</figcaption>
    </figure>
    <aside class="field-notes">
      <h5>{{ active?.[0] || '临安物产' }}</h5>
      <p aria-live="polite">{{ active?.[1] || '点选竹匾中的物产，辨认原植物与取用部位。' }}</p>
      <ul class="pantry-register" aria-label="竹匾上的三件物产">
        <li v-for="i in (flip ? [3,4,5] : [0,1,2])" :key="i">
          <span>{{ entries[i]![0] }}</span><span>{{ productCollection.includes(i) ? '已收藏' : '待收藏' }}</span>
        </li>
      </ul>
      <div class="field-actions"><button @click="turnTray">翻转竹匾 · {{ flip ? '看老三宝' : '看新三宝' }}</button>
        <button v-if="active" :disabled="productCollection.includes(pick)" @click="collectProduct">{{ productCollection.includes(pick) ? '已收藏' : '收藏这件物产' }}</button>
      </div>
      <p v-if="productCollection.length">已收藏 · {{ productCollection.map(i=>entries[i]?.[0]).join('、') }}</p>
      <details v-if="pick === 2"><summary>山核桃经济林图鉴</summary><p>采收果实、取食种仁。调查时比较林地坡度、覆盖和经营方式，记录哪些位置可能发生水土流失。</p></details>
      <div class="scroll-crossings"><a class="story-product" href="#experience-06">天目青顶 · 看茶园 ↗</a><a class="story-product" href="#experience-10">白果 · 看古银杏 ↗</a></div>
    </aside>
  </div>
  <div v-else-if="scene.code === '03' || scene.code === '08'">
    <div class="folio-work">
      <figure class="lens">
        <img :src="scene.code === '03' ? '/story/geography/forest-stone-steps.webp' : '/story/geography/exposed-tree-bark.webp'" :alt="scene.code === '03' ? '林间石阶与古道两侧树干' : '树皮裸露观察照片'">
        <button class="map-mark" style="left:46%;top:44%" :aria-pressed="pick === 1" @click="select(1)">{{ scene.code === '03' ? '树干 · 栽杉故事' : '树皮裸露处' }}</button>
        <figcaption>地理组 · {{ scene.code === '03' ? '林间石阶' : '枝干观察照片' }}</figcaption>
      </figure>
      <aside class="field-notes">
        <h5>{{ scene.code === '03' ? '古道杉影' : '枝干与土样' }}</h5>
        <p aria-live="polite">{{ active?.[1] || (scene.code === '03' ? entries[0]![1] : '先点选照片上的裸露处，再对照不同海拔的土样。') }}</p>
        <figure v-if="scene.code === '03' && scene.images?.[0]" class="evidence-print">
          <img :src="scene.images[0].src" :alt="scene.images[0].caption">
          <figcaption>{{ scene.images[0].caption }} · <a :href="scene.images[0].href" target="_blank" rel="noopener">{{ scene.images[0].credit }}</a></figcaption>
        </figure>
        <template v-if="scene.code === '08'">
          <h6>海拔与土壤酸碱度</h6>
          <div class="ph-bars" aria-label="选择土样海拔"><button v-for="([h,v],i) in ph" :key="h" :aria-pressed="soilIndex === i" @click="soil(i)"><i :style="{height:(v!*10)+'px'}"></i>{{ h }} m</button></div>
          <p aria-live="polite">{{ soilIndex >= 0 ? ph[soilIndex]![0] + ' m · pH ' + ph[soilIndex]![1] : '点选海拔，读取 pH。' }}</p>
          <small>土样采于 2022 年 6 月，深度 0–20 cm。样地与照片中的树未建立对应关系。数据见地理组研学资料第 11 版（L04 表 2）。</small>
          <button :aria-expanded="panorama" @click="panorama=!panorama">{{ panorama ? '收起' : '进入' }}本地林地全景</button>
        </template>
      </aside>
    </div>
    <LocalPanorama v-if="panorama" :panorama="demoCatalog.panorama_samples[0]!" @hotspot="emit('observe',$event.title+' · '+$event.prompt)"/>
  </div>
  <div v-else-if="scene.code === '04'" class="folio-work">
    <figure class="lens">
      <img :src="site[2] ? landmarks + site[2] : '/story/geography/temple-context.webp'" :alt="site[2] ? site[0] : '地理组提供的寺院环境配图'">
      <figcaption>{{ site[0] }} · {{ site[1] }}{{ [1,3].includes(pick) ? ' · 沿线环境配图' : '' }}</figcaption>
    </figure>
    <aside class="field-notes">
      <h5>古道沿线</h5>
      <nav class="route-stops" aria-label="古道沿途地点">
        <button v-for="(point,i) in route" :key="point[0]" :aria-pressed="i === Math.max(pick,0)" @click="travel(i)"><span>{{ point[0] }}</span><small>{{ point[1] }}</small></button>
      </nav>
      <label>沿古道移动<input type="range" min="0" max="3" :value="Math.max(0,pick)" @input="travel(Number(($event.target as HTMLInputElement).value))"></label>
      <div v-if="pick === 3" class="hall-section">
        <h6>老殿建筑观察</h6>
        <svg viewBox="0 0 360 150" aria-label="老殿建筑观察方法示意">
          <path d="M15 62Q98 64 178 12Q267 64 345 62L325 78H35Z" fill="#53675a"/>
          <path d="M58 79V141M303 79V141" stroke="#875e42" stroke-width="12"/>
          <g role="button" aria-label="观察梁架" tabindex="0" @click="beam='横梁跨过柱间，上部屋架将屋顶荷载传给柱子。'" @keydown.enter="beam='横梁跨过柱间，上部屋架将屋顶荷载传给柱子。'"><rect x="52" y="72" width="255" height="17" fill="#b29461"/><text x="150" y="85">观察梁架</text></g>
          <g role="button" tabindex="0" aria-label="查看匾额线索" @click="beam='地理组资料提到“大树堂”这一匾名，原匾位置和题字仍待查证。'" @keydown.enter="beam='地理组资料提到“大树堂”这一匾名，原匾位置和题字仍待查证。'"><rect x="126" y="96" width="106" height="28" fill="#dbc692"/><text x="143" y="115">匾额线索</text></g>
        </svg>
        <p aria-live="polite">{{ beam }}</p>
        <details><summary>翻阅「大树堂」史料线索</summary><p>地理组资料将匾名与郁达夫的游记相联系。要确认这条线索，还需核对建筑年代、游记原文和匾额照片。</p></details>
      </div>
      <small>地点顺序与海拔引自地理组研学资料第 11 版。三里亭为沿线环境照，老殿使用寺院环境配图。</small>
    </aside>
  </div>
  <template v-else-if="scene.code === '06'">
    <StudyMap v-if="teaSheet" :sheet="teaSheet" @close="returnToSlope" @observe="emit('observe',$event)" />
    <div v-else class="folio-work slope-work">
      <figure class="slope-map">
        <button v-if="hasTea" ref="teaButton" type="button" class="tea-map-button" @click="viewTea">
          <MapIcon :size="18" aria-hidden="true" />查看茶园分布
        </button>
        <button v-for="(s,i) in slopes" :key="s[0]" class="map-mark" :aria-pressed="pick === i" :style="{left:[17,51,81][i]+'%',top:[74,53,28][i]+'%'}" @click="pick=i;guess=-1">{{ s[0] }}</button>
        <figcaption>候选坡地示意 · 山水画作底图</figcaption>
      </figure>
      <aside class="field-notes">
        <h5>{{ slopes[pick]?.[0] || '选择候选坡地' }}</h5>
        <template v-if="pick >= 0">
          <dl class="slope-readings"><template v-for="(name,i) in ['排水','风况','土壤']" :key="name"><dt>{{ name }}</dt><dd>{{ slopes[pick]![i+1] }}</dd></template></dl>
          <button @click="guess=pick;select(pick)">在这里种茶</button>
        </template>
        <template v-else>
          <p>比较三处坡地的水分条件，再到图上查风况与土壤。</p>
          <dl class="slope-readings"><template v-for="s in slopes" :key="s[0]"><dt>{{ s[0] }}</dt><dd>{{ s[1] }}</dd></template></dl>
        </template>
        <p v-if="guess >= 0" aria-live="polite">{{ entries[guess]![1] }}</p>
        <a href="#experience-02">返回物产图鉴 ↗</a>
      </aside>
    </div>
  </template>
  <div v-else-if="scene.code === '07' && scene.images" class="folio-work">
    <figure class="specimen-figure">
      <div class="photo-wipe" :style="{'--split': amount+'%'}" v-on="gestures">
        <img :src="scene.images[1]!.src" alt="团队拍摄的老大树王" draggable="false">
        <img :src="scene.images[0]!.src" alt="2010 年老大树王" draggable="false">
        <i aria-hidden="true"></i>
        <MoveHorizontal class="photo-grip" :size="36" aria-hidden="true"/>
      </div>
      <figcaption>左为 2010 年历史照片，右为团队记录。左右拖动照片，对照树干与围栏。</figcaption>
    </figure>
    <aside class="field-notes"><h5>老大树王</h5><p>{{ entries[1]![1] }}</p>
      <dl class="image-register"><template v-for="(photo,i) in scene.images" :key="photo.src">
        <dt>{{ i===0 ? '历史影像' : '团队记录' }}</dt>
        <dd>{{ photo.caption }}<small><a v-if="photo.href" :href="photo.href" target="_blank" rel="noopener">{{ photo.credit }}</a><template v-else>{{ photo.credit }}</template></small></dd>
      </template></dl>
      <label>拖动影像分界线<input :value="amount" type="range" @input="moveSlider"></label></aside>
  </div>
  <div v-else-if="scene.code === '09'" class="folio-work">
    <figure class="specimen-figure">
      <svg viewBox="0 0 480 290" class="botany bamboo" role="img" aria-label="竹林边界与地下竹鞭生长剖面" v-on="gestures">
        <rect width="480" height="290" fill="#e7e3c9"/>
        <path d="M0 163Q67 151 142 164T302 158T480 151V290H0Z" fill="#876649"/>
        <path d="M0 216Q83 196 188 213T380 205T480 201V290H0Z" fill="#77593f"/>
        <g fill="none" stroke="#476b4e" stroke-linecap="round">
          <g v-for="x in [26,68,99,140,157]" :key="x" :transform="'translate('+x+' 0)'">
            <path d="M8 161Q12 102 0 26M9 127Q25 110 32 91M7 98Q-13 85 -17 67M5 70Q13 59 19 47" stroke-width="3"/>
            <path d="M27 102q16 -10 18 -23q-12 4 -18 23M-14 72q-14 -2 -16 -14q11 1 16 14M13 58q15 -9 16 -18q-11 4 -16 18" fill="#698958" stroke="none"/>
          </g>
        </g>
        <g :transform="'translate('+forestEdge+' 0)'">
          <path d="M0 48V158" stroke="#825e3b" stroke-dasharray="3 5"/>
          <path d="M0 158V242" stroke="#f4e6bc" stroke-dasharray="3 5"/>
          <text y="34" text-anchor="middle">地表林缘</text>
        </g>
        <text x="341" y="121">阔叶林</text>
        <path ref="rhizome" d="M14 211Q85 236 155 212T302 207T457 199" fill="none" stroke="#edd297" stroke-width="7" stroke-linecap="round" pathLength="100" :stroke-dasharray="amount+' 105'"/>
        <path v-if="hasShoot" d="M315 211Q320 184 319 158l7 -19 7 21 -8 6 -5 45" fill="#d6b273"/>
        <circle v-if="tip" :cx="tip.x" :cy="tip.y" r="7" fill="#ffedb8" stroke="#35472e" stroke-width="3"/>
        <text x="14" y="268" fill="#f7e4c4">地下竹鞭</text>
      </svg>
      <figcaption>在土层里左右拖动竹鞭。鞭尖刚越过林缘时，能看见新笋吗？</figcaption>
    </figure>
    <aside class="field-notes"><h5>竹鞭与林缘</h5>
      <label>拖动观察竹鞭越界<input :value="amount" type="range" min="5" max="100" @input="moveSlider"></label>
      <p aria-live="polite">{{ bambooNote }}</p>
      <label>切换林分结构<select v-model.number="stand"><option :value="0">阔叶林</option><option :value="1">竹阔混交林</option><option :value="2">毛竹林</option></select></label>
      <svg class="stand-diagram" viewBox="0 0 400 68" role="img" aria-label="所选林分结构示意"><g v-for="i in 11" :key="i">
        <template v-if="stand===2 || (stand===1 && i%2===0)"><path :d="'M'+(i*33)+' 65l-3 -52m3 37l12 -13m-14 -8l-7 -8'" fill="none" stroke="#afc591" stroke-width="4"/></template>
        <template v-else><path :d="'M'+(i*33)+' 65V30'" stroke="#b69d7c" stroke-width="5"/><ellipse :cx="i*33" :cy="26+i%3*4" rx="20" ry="16" fill="#779b79"/></template></g></svg>
      <small>林分结构与地下茎繁殖机制示意，图中距离不代表扩张速度。</small>
    </aside>
  </div>
  <div v-else-if="scene.code === '10'" class="folio-work">
    <figure class="specimen-figure">
      <div class="ginkgo-plate">
      <svg viewBox="0 0 460 255" class="botany" role="img" aria-label="左侧为与母树相连的基部萌蘖，右侧为独立萌发的幼苗">
        <rect width="460" height="255" fill="#e7e4cb"/>
        <path d="M0 171Q100 159 203 169T460 167V255H0Z" fill="#967a58"/>
        <g fill="#695943"><path d="M36 185Q89 159 86 26l-7 -26h49l9 39q-12 63 -8 108q4 23 39 38l-34 -7 -13 -5 -24 7 -23 -4Z"/>
          <path d="M117 167q30 -7 33 -36l2 -46 5 -12 5 13 -4 48q0 26 -19 41Z"/></g>
        <g fill="none" stroke="#a58d68" stroke-width="2"><path d="M92 16q8 84 -3 125m24 -124q-6 68 -2 95m-12 -1 -5 42"/></g>
        <g fill="none" stroke="#557446" stroke-width="3"><path d="M151 119l-17 -16m22 -9 16 -15M337 177q4 -29 3 -62m0 23 13 -14m-13 23 -14 -13"/></g>
        <g fill="#819553"><path d="M155 85q-18 -5 -20 -17q12 0 20 17M165 84q5 -19 18 -21q-1 13 -18 21M135 104q-14 -3 -17 -15q14 1 17 15M352 127q2 -15 17 -18q0 14 -17 18M328 137q-15 -2 -17 -17q13 3 17 17"/></g>
        <ellipse cx="337" cy="178" rx="12" ry="8" fill="#e0cb8f"/><path d="M337 183q0 10 -8 18m8 -15 6 9" stroke="#cfb687" fill="none"/>
      </svg>
      <button v-for="(entry,i) in entries" :key="entry[0]" class="map-mark" :aria-pressed="pick === i"
        :style="{left:(i ? 73 : 24)+'%',top:'86%'}" @click="select(i)">{{ entry[0] }}</button>
      </div>
      <figcaption>古银杏更新机制示意</figcaption>
    </figure>
    <aside class="field-notes"><h5>新枝从哪里来</h5>
      <p aria-live="polite">{{ active?.[1] || '分别选取基部萌蘖和种子更新，对照新株与母树的位置关系。' }}</p>
      <figure class="evidence-print">
        <img :src="pick===1 ? '/story/geography/ginkgo-seed.webp' : '/story/geography/ginkgo-leaf.webp'" :alt="pick===1 ? '银杏种子观察照片' : '银杏叶形观察照片'" loading="lazy">
        <figcaption>地理组观察素材 · {{ pick===1 ? '银杏种子' : '银杏叶' }}</figcaption>
      </figure>
      <a href="#experience-02">返回白果图鉴 ↗</a>
    </aside>
  </div>
</template>
<style scoped>
.slope-work {scroll-margin-top:100px}
.slope-map .map-mark {white-space:nowrap}
.tea-map-button {
  position:absolute;top:14px;left:14px;display:inline-flex;align-items:center;gap:8px;
  min-height:44px;padding:6px 14px;border:1px solid #c3ab75;border-radius:3px;
  background:#f2e6c6;color:#17382c;font:17px var(--kai)
}
.tea-map-button:hover {background:#fff9e1}
.tea-map-button:focus-visible {outline:2px solid #fadd99;outline-offset:4px}
.folio-work {display:grid;grid-template-columns:minmax(0,1.6fr) minmax(248px,.85fr);align-items:start;gap:clamp(18px,3vw,50px);color:#f5edd5}
.folio-work figure {position:relative;min-width:0;margin:0}
.folio-work figcaption {padding:9px 0 0;font:14px/1.6 var(--kai);color:#d3d3ba}
.lens > img,.photo-wipe > img {width:100%;height:clamp(270px,29vw,450px);object-fit:cover;display:block}
.folio-work .lens figcaption,.slope-map figcaption {position:absolute;inset:auto 0 0;padding:28px 16px 12px;background:linear-gradient(transparent,#0d2119ce);color:#fff3d4;pointer-events:none}
.field-notes {padding:clamp(19px,2.4vw,34px);border-block:1px solid #c9b58270;background:linear-gradient(110deg,#19392ff5,#162d26ea);min-width:0}
.field-notes h5 {margin:0 0 .5em;font:400 clamp(26px,2.45vw,40px)/1.2 var(--brush);color:#faebc8}
.field-notes h6 {margin:1.3em 0 .6em;font:400 20px var(--kai);color:#e8d9b8}
.field-notes p,.field-notes label {font:clamp(16px,1.15vw,19px)/1.75 var(--kai)}
.field-notes small {font:14px/1.6 var(--kai);color:#d7cfb2}
.field-notes input[type=range] {display:block;width:100%;min-height:35px;accent-color:#d9bb72;cursor:pointer}
.field-notes select {background:#244538;color:#f1e8ce;border:1px solid #b3a16e}
.field-actions,.scroll-crossings {display:flex;flex-wrap:wrap;gap:8px 14px;margin-top:12px}
.field-notes button:not(.route-stops button,.ph-bars button) {background:#223d31;color:#fbebc5;border:1px solid #af9b6e;border-radius:1px;padding:8px 13px;font-family:var(--kai)}
.field-notes button[aria-pressed=true]:not(.route-stops button,.ph-bars button),.field-notes button:not(:disabled):hover {background:#d4c08c;color:#1d3026}
.field-notes small+button,.field-notes a {margin-top:14px}
.field-notes a,.folio-work .scroll-crossings a.story-product {display:inline-flex;align-items:center;min-height:36px;color:#e8cd92;border:0;border-bottom:1px solid #d8c8997d;background:none;text-decoration:none}
.field-notes details {padding-block:12px;border-block-start:1px solid #c1aa7966;margin-top:14px}
.field-notes summary {cursor:pointer}
.harvest {min-height:clamp(230px,25vw,355px);display:flex;align-items:center;justify-content:space-evenly;gap:8px;padding:28px 7%;border-radius:48%;border:7px double #ba9b60;background:radial-gradient(ellipse,#eed09555,#916f4266),repeating-linear-gradient(35deg,#b98d54 0 3px,transparent 4px 9px),repeating-linear-gradient(-37deg,#c99f69 0 4px,#a27b4d 5px 10px);box-shadow:inset 0 0 24px #67492f66}
.harvest,.photo-wipe,.bamboo {touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none}
.harvest {cursor:grab}
.harvest:active {cursor:grabbing}
.harvest.turn-ready {border-color:#ffecb4}
.harvest button {width:29%;max-width:125px;border:1px solid #978261;background:#f2e7cc;color:#3c4431;box-shadow:2px 4px 8px #47331b47;border-radius:48% 49% 6% 5%;padding:12px 3px;font:clamp(15px,1.5vw,22px) var(--kai)}
.harvest svg {display:block;margin:0 auto 8px;width:clamp(40px,5.8vw,78px);height:auto}
.harvest button[aria-pressed=true] {background:#2d4a37;color:#fff2cd}
.slope-map {height:clamp(288px,30vw,470px);background:linear-gradient(100deg,#102d248a,#213a2a40),url('/lessons/mountain-weather/assets/painting.jpg') center 60%/cover}
.folio-work .map-mark {position:absolute;display:flex;align-items:center;gap:7px;transform:translate(-50%,-50%);color:#ffedbf;background:#163327e8;border:1px solid #ccb07b94;border-radius:2px;padding:6px 12px;font:18px var(--kai)}
.map-mark::before {content:'';width:8px;height:8px;border-radius:100%;background:#eccf8c;box-shadow:0 0 0 3px #c8b1774a}
.folio-work .map-mark[aria-pressed=true] {color:#183525;background:#e8d3a1}
.slope-readings {display:grid;grid-template-columns:auto 1fr;gap:8px 16px;margin-block:18px;padding-block:15px;border-block:1px solid #c3af8059}
.slope-readings dt {color:#c6b58a}.slope-readings dd {margin:0;color:#f6eed7}
.route-stops {display:grid}
.route-stops button {display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;border:0;border-top:1px solid #c8b58560;background:none;color:inherit;font:18px var(--kai);text-align:left}
.route-stops button[aria-pressed=true] {background:#d4bb8124;color:#ffe3a8}
.ph-bars {display:flex;align-items:end;gap:4px;flex-wrap:wrap}
.ph-bars button {display:grid;justify-items:center;gap:6px;flex:1;min-width:38px;padding:3px 0;border:0;border-bottom:1px solid #bdac7c80;background:transparent;color:inherit;font:14px var(--kai)}
.ph-bars i {height:3em;width:clamp(11px,1.8vw,27px);background:linear-gradient(#9ea884,#677e62)}
.ph-bars [aria-pressed=true] i {background:linear-gradient(#ebd3a1,#b99a5c)}
.photo-wipe,.ginkgo-plate {position:relative;overflow:hidden}
.photo-wipe,.bamboo {cursor:ew-resize}
.photo-wipe img {object-position:50% 100%}
.photo-wipe img:nth-child(2) {position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--split)) 0 0)}
.photo-wipe i {position:absolute;inset-block:0;left:var(--split);border-left:2px solid #fff3bf;box-shadow:0 0 3px #162d26;pointer-events:none}
.photo-grip {
  position:absolute;top:50%;left:clamp(20px,var(--split),100% - 20px);transform:translate(-50%,-50%);
  padding:6px;border-radius:50%;border:2px solid #fff3bf;background:#19392f;color:#fff3bf;
  box-shadow:0 2px 6px #15291f7a;pointer-events:none
}
.botany,.stand-diagram,.hall-section svg {width:100%;display:block}
.botany text {font:16px var(--kai)}.hall-section [role=button]{cursor:pointer}
.field-sample {width:min(100%,250px);max-height:180px;object-fit:contain;display:block;margin:1rem 0}
@media(prefers-reduced-motion:no-preference){.harvest{animation:turn-tray .38s ease-out}@keyframes turn-tray{from{transform:perspective(750px) rotateX(25deg);opacity:.55}}}
@media(max-width:820px){.folio-work{grid-template-columns:minmax(0,1fr)}.field-notes{padding:18px}.map-mark{max-width:55%}}
@media(max-width:600px){
  .specimen-figure > :is(.harvest,.photo-wipe,.bamboo) + figcaption {
    padding-inline:36px;text-align:center;text-wrap:balance
  }
}
@media(min-width:821px){
  .folio-work {align-items:stretch}
  .folio-work > .specimen-figure {display:flex;flex-direction:column;border-bottom:1px solid #c9b58270;background:#152d25}
  .specimen-figure > :is(.harvest,.photo-wipe,.ginkgo-plate,.botany) {flex:1 0 auto}
  .specimen-figure > figcaption {padding:9px 12px}
  .specimen-figure > .botany,.ginkgo-plate {background:#e7e3c9}
  .ginkgo-plate {display:grid;align-items:center}
  .ginkgo-plate .botany {height:100%;min-height:0}
  .folio-work .lens,.photo-wipe {min-height:clamp(270px,29vw,450px)}
  .folio-work .lens > img,.photo-wipe img {position:absolute;inset:0;height:100%}
  .folio-work .slope-map {height:auto;min-height:clamp(288px,30vw,470px)}
}
.pantry-register,.image-register {margin:0;padding:0;list-style:none}
.pantry-register li,.image-register dd {margin:0;padding:7px 0;border-bottom:1px solid #b4a47a55}
.pantry-register li {display:flex;justify-content:space-between;align-items:center;font:17px/1.6 var(--kai)}
.pantry-register li span+span,.image-register dt {color:#d5c599;font:14px var(--kai)}
.image-register dt {margin-top:10px}
.field-notes .image-register a,.field-notes .evidence-print a {display:inline;min-height:0;margin:0}
.folio-work .evidence-print {margin-block:8px}
.evidence-print img {display:block;width:100%;height:clamp(130px,12vw,210px);object-fit:cover}
.evidence-print figcaption {padding:6px 0;font:14px/1.45 var(--kai)}
@media(min-width:821px){
  .field-notes {display:flex;flex-direction:column;align-items:stretch}
  .field-notes > :is(button,a) {align-self:flex-start}
  .field-notes > :is(a,label,small,.scroll-crossings):last-child {margin-block-start:auto;padding-top:14px}
  .field-notes .evidence-print:last-child {margin-top:auto}
}
</style>
