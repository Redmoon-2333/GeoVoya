<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId } from 'vue'
import { CloudRain, Map as MapIcon, Wind } from 'lucide-vue-next'
import { fieldMap, useStudiedReserve } from '../course/fieldMaps'
import { localState } from '../localState'
import StudyMap from './StudyMap.vue'

const emit = defineEmits<{ observe: [text: string] }>()
// 三个坡位沿用第六站的课堂设定。坐标只用于绘图，不换算成海拔、雨量或含水率。
const sites = [
  { name: '谷底', x: 110, y: 204, ground: '风弱，黏重土', rain: '根旁积水', wind: '土仍湿润',
    clue: '两边的坡都向这里倾斜。雨落下来，水会从哪里来，又往哪里去？',
    risk: '谷底能保水，但两侧来水在低处汇集，黏土排水慢，茶根可能长时间浸在水里。' },
  { name: '山腰缓坡', x: 330, y: 146, ground: '避风，疏松土', rain: '水向下渗', wind: '仍有水分',
    clue: '这里避开强风，也有一定光照。雨停以后，根旁能否留住适量的水？',
    risk: '山腰的疏松土层能排走多余的水，避风处又能保留水分。在这三处中较合适。' },
  { name: '山脊', x: 550, y: 83, ground: '迎风，土层薄', rain: '沿坡流走', wind: '表土易干',
    clue: '这里迎风，土层又薄。雨水容易流走，对晴天里的茶树也是好事吗？',
    risk: '山脊不易积水，但薄土能存的水少，晴天吹风又会加快失水。' },
] as const
const profile = 'M0 167Q60 204 110 204C191 204 196 164 330 146S459 83 550 83Q602 82 660 128'
const weather = {
  rain: { name: '连雨', question: '连下几场雨，哪处茶根最容易积水？',
    result: '雨水沿坡汇入谷底。黏土排水慢，根旁容易积水。山腰的水能沿坡流走，也能下渗。' },
  wind: { name: '晴风', question: '天晴起风，哪处土壤最容易变干？',
    result: '山脊迎风，薄土存水少，根旁最容易干。山腰避风，土里仍能留住一些水。' },
}
type Sky = keyof typeof weather
type Site = 0 | 1 | 2
type Choice = Site | 'wait'
interface Trial {
  first?: Site
  sky: Sky
  picks: Partial<Record<Sky | 'first', Site>>
  rain?: Site
  wind?: Site
  choice?: Choice
  clay: boolean
  contrast?: Choice
  mapNote: string
}
function start(mapNote = ''): Trial { return { sky: 'rain', picks: {}, clay: false, mapNote } }
const trial = localState<Trial>('tea-investigation-v1', start())
if (!trial.value?.picks || !['rain', 'wind'].includes(trial.value.sky)) trial.value = start()
const uid = useId()
const view = ref<HTMLElement>()
const nextSite = ref<HTMLButtonElement[]>()
const sheet = ref<'tea' | 'comparison'>()
const teaButton = ref<HTMLButtonElement>()
const hasTea = !!fieldMap('tea')
const reserve = useStudiedReserve()

function viewTea() {
  sheet.value = reserve.value && fieldMap('comparison') ? 'comparison' : 'tea'
}
async function returnToSlope() {
  sheet.value = undefined
  await nextTick()
  teaButton.value?.focus({ preventScroll: true })
  teaButton.value?.scrollIntoView({ block: 'nearest' })
}

const started = computed(() => trial.value.first !== undefined)
const step = computed(() => started.value ? trial.value.sky : 'first')
const forecast = computed(() => trial.value[trial.value.sky])
const tested = computed(() => forecast.value !== undefined)
const both = computed(() => trial.value.rain !== undefined && trial.value.wind !== undefined)
const showRain = computed(() => tested.value && trial.value.sky === 'rain')
const showWind = computed(() => tested.value && trial.value.sky === 'wind')
const alternate = computed(() => trial.value.sky === 'rain' ? 'wind' : 'rain')
const current = computed(() => both.value
  ? (trial.value.clay ? trial.value.contrast : trial.value.choice)
  : trial.value.picks[step.value])
const selected = computed(() => typeof current.value === 'number' ? sites[current.value] : undefined)
const prompt = computed(() => {
  if (!started.value) return '茶树喜湿又怕涝，先选哪一处？'
  if (!tested.value) return weather[trial.value.sky].question
  if (!both.value) return trial.value.sky === 'rain' ? '雨停了，水留在哪里？' : '风吹过，哪里先干了？'
  return trial.value.clay ? '山腰多了一层黏土，还选原处吗？' : '两种天气都试过了，留在哪一处？'
})
const verdict = computed(() => {
  if (current.value === undefined) return ''
  if (current.value === 'wait') return trial.value.clay
    ? '三处各有风险。可先查山腰雨后积水会持续多久，再定去留。'
    : '可先比较三处在雨后和晴天的根区湿度，再判断谁能排水又保湿。'
  if (trial.value.clay && current.value === 1) return '山腰仍然避风，但现在根旁也可能积水。需要再查排水条件。'
  return sites[current.value].risk
})
function result(i: number, sky: Sky) {
  if (trial.value.clay && i === 1) return sky === 'rain' ? '也有积水' : '排水仍慢'
  return sites[i][sky]
}
function name(choice: Choice) { return choice === 'wait' ? '暂缓选址' : sites[choice].name }

// 地图点读与课堂假设分开保留。切换图层、复看天气均不替学生改写原来的预判。
function observe() {
  const t = trial.value
  const notes: string[] = []
  if (t.first !== undefined && t.rain !== undefined && t.wind !== undefined && t.choice !== undefined) {
    notes.push('课堂剖面 · 初选' + name(t.first) + '。我预判' + name(t.rain) + '易积水、' + name(t.wind) + '易干。'
      + '连雨时谷底汇水，晴风中山脊易干，山腰能排水又能保湿。'
      + (t.choice === 'wait' ? '我暂缓选址。' : (t.choice === t.first ? '我仍选' : '我改选') + name(t.choice) + '。'))
    if (t.contrast !== undefined) notes.push('若山腰浅层有兜水的黏土，根旁也可能积水，我'
      + (t.contrast === 'wait' ? '暂缓选址' : '选择' + name(t.contrast)) + '。')
  }
  if (t.mapNote) notes.push('另查地图 · ' + t.mapNote)
  emit('observe', notes.join(' '))
}
onMounted(() => {
  if (trial.value.choice !== undefined || trial.value.mapNote) observe()
})
function readMap(note: string) {
  trial.value.mapNote = note
  observe()
}
function place(i: number) {
  if (both.value) decide(i as Site)
  else trial.value.picks[step.value] = i as Site
}
function decide(choice: Choice) {
  if (trial.value.clay) trial.value.contrast = choice
  else trial.value.choice = choice
  observe()
}
async function revisit() {
  await nextTick()
  nextSite.value?.[0]?.focus({ preventScroll: true })
  if (view.value && view.value.getBoundingClientRect().top < 90) view.value.scrollIntoView({ block: 'start' })
}
function changeSky(sky: Sky) {
  trial.value.sky = sky
  void revisit()
}
function run() {
  const t = trial.value
  const pick = t.picks[step.value]
  if (pick === undefined) return
  if (!started.value) t.first = pick
  else if (!tested.value) t[t.sky] = pick
  void revisit()
}
function changeSoil() {
  trial.value.clay = !trial.value.clay
  // 回到连雨情境，其他条件不变，便于和原来的根区排水直接对照。
  trial.value.sky = 'rain'
  void revisit()
}
function reset() {
  trial.value = start(trial.value.mapNote)
  observe()
  void revisit()
}
</script>

<template>
  <div class="tea-investigation">
    <StudyMap v-if="sheet" :sheet="sheet" @close="returnToSlope" @observe="readMap" />
    <div v-else ref="view" class="tea-work">
      <figure class="slope-map">
        <div class="tea-tools">
          <span v-if="!started">山坡剖面 · 课堂示意</span>
          <div v-else class="tea-weather" role="group" aria-label="对照天气">
            <button v-for="(item, sky) in weather" :key="sky" type="button" :aria-pressed="trial.sky === sky"
              @click="trial.sky !== sky && changeSky(sky)">
              <component :is="sky === 'rain' ? CloudRain : Wind" :size="17" aria-hidden="true" />
              {{ item.name }}
            </button>
          </div>
          <button v-if="hasTea" ref="teaButton" type="button" class="tea-map-button" @click="viewTea">
            <MapIcon :size="17" aria-hidden="true" />查看茶园分布
          </button>
        </div>
        <h5 aria-live="polite">{{ prompt }}</h5>
        <div class="tea-cut" role="group" :aria-label="prompt">
          <svg viewBox="0 0 660 286" role="img"
            :aria-label="trial.clay ? '山腰浅层有兜水的黏土，连雨后谷底和山腰都可能积水。' : tested ? weather[trial.sky].result : '从左到右是低洼的谷底、山腰缓坡和迎风的山脊。'">
            <defs>
              <linearGradient :id="uid+'-sky'" x2="0" y2="1">
                <stop :stop-color="showRain ? '#9eb8b3' : showWind ? '#f4dfae' : '#d2e3d9'"/>
                <stop offset=".68" stop-color="#f7f4e8"/>
              </linearGradient>
              <linearGradient :id="uid+'-earth'" x2="0" y2="1">
                <stop stop-color="#c1a170"/><stop offset="1" stop-color="#8b664d"/>
              </linearGradient>
              <pattern :id="uid+'-grains'" patternUnits="userSpaceOnUse" width="39" height="27">
                <path d="M1 9l4 -1M16 22l6 -2M29 7h3" stroke="#603f2b" stroke-width="1.4" opacity=".55"/>
                <circle cx="17" cy="5" r="1.7" fill="#dbc290"/><circle cx="35" cy="18" r="1" fill="#f1deb6"/>
              </pattern>
              <clipPath :id="uid+'-air'"><path :d="profile+'V0H0Z'"/></clipPath>
              <path :id="uid+'-ground'" :d="profile+'V286H0Z'"/>
              <path :id="uid+'-rock'" d="M0 237Q64 272 138 261T267 231L339 218 410 183 484 127 531 116 562 112 628 148 660 172V286H0Z"/>
              <g :id="uid+'-pine'">
                <path d="M-2 0L0 -38 2 0M0 -54Q4 -37 10 -33L5 -34Q11 -20 17 -18L8 -20 22 -7 0 -11 -20 -7 -9 -21 -15 -18 -5 -33 -9 -32Z" fill="currentColor"/>
              </g>
              <g :id="uid+'-tea'">
                <path d="M0 1Q-1 -12 7 -32M0 -3Q-5 -13 -17 -19M0 -8Q9 -16 20 -16M2 -17L-6 -26" fill="none" stroke="#55462c" stroke-width="3.5"/>
                <path d="M-6 -12Q-25 -9 -34 -25Q-17 -28 -6 -12M5 -11Q18 -29 33 -20Q25 -8 5 -11M2 -17Q-15 -23 -15 -38Q2 -35 2 -17" fill="#24523b"/>
                <path d="M3 -23Q3 -41 18 -46Q18 -31 3 -23M6 -20Q16 -36 31 -33Q25 -21 6 -20M-12 -21Q-23 -19 -30 -34Q-13 -34 -12 -21" fill="#66814b"/>
                <path d="M-9 -14L-25 -21M8 -13L26 -19M4 -24L14 -39" stroke="#b8c584" stroke-width="1.4" fill="none"/>
              </g>
              <g :id="uid+'-roots'" fill="none" stroke="#ffe6ad" stroke-linecap="round">
                <path d="M0 0Q4 10 -2 18L1 36M1 5Q-13 10 -20 19M0 12L15 17 22 26" stroke-width="3"/>
                <path d="M-2 18L-12 26 -14 34M-10 10L-25 12M-13 12L-12 18M12 16L15 28M0 26L7 30M6 13L13 10" stroke-width="1.6"/>
              </g>
            </defs>
            <path d="M0 0H660V286H0Z" :fill="'url(#'+uid+'-sky)'"/>
            <circle v-if="!showRain" cx="93" cy="55" r="28" :fill="showWind ? '#d99f4b' : '#fff8dc'"/>
            <path d="M0 110L54 76 103 91 195 44 243 69 308 29 363 71 382 61 443 95 574 48 660 68V211H0Z" fill="#93ac9f" opacity=".43"/>
            <path d="M0 124L83 112 160 82 197 103 274 86 326 105 404 66 458 83 575 49 660 91V214H0Z" fill="#729283" opacity=".53"/>
            <path v-if="!showWind" d="M0 93Q48 79 131 92T301 84Q238 106 124 100T0 108M149 119Q195 105 295 112T486 98Q391 125 269 121Z" fill="#f7f4e8" opacity=".86"/>
            <path d="M0 116Q93 169 194 127T399 113L569 61 660 113V232H0Z" fill="#587764" opacity=".55"/>
            <g color="#355f4e" opacity=".83">
              <use v-for="x in [0,18,30,53,62,173,187,208,218,240,411,428,460,479,613,636,658]"
                :key="x" :href="'#'+uid+'-pine'" :transform="'translate('+x+' '+(x<100?179+x*.5:x<300?210-(x-160)*.37:x<500?150-(x-395)*.57:97+(x-600)*.55)+') scale('+(0.4+(x%7)*.094)+')'"/>
            </g>
            <use :href="'#'+uid+'-ground'" :fill="'url(#'+uid+'-earth)'" stroke="#4c6741" stroke-width="9"/>
            <use :href="'#'+uid+'-ground'" :fill="'url(#'+uid+'-grains)'"/>
            <path d="M0 182Q111 249 225 188L223 226Q116 302 0 230Z" fill="#894930" opacity=".4"/>
            <use :href="'#'+uid+'-rock'" fill="#736957" stroke="#dfc292" stroke-width="2"/>
            <path d="M0 255Q82 292 166 273L264 249 341 234 416 195 490 146 561 132 660 194M333 286L418 222 500 169 567 150 660 218M427 286L524 196 573 178 660 246M493 286L599 208" fill="none" stroke="#c1b092" stroke-width="1.8" opacity=".58"/>
            <g v-if="trial.clay">
              <path d="M255 170Q327 223 401 139L402 156Q334 243 255 185Z" fill="#743d28" stroke="#f2cd8f" stroke-width="2"/>
            </g>
            <!-- 蓝色表示可能积水的根区，分开的箭头表示地表径流和入渗。 -->
            <g v-if="showRain" fill="#42859a">
              <path d="M34 193H178Q125 213 34 193Z" stroke="#f5fbe7" stroke-width="2"/>
              <path d="M34 193H178L161 236Q109 263 56 230Z" opacity=".73"/>
              <path v-if="trial.clay" d="M264 166Q327 152 395 137Q334 217 264 173Z" opacity=".83"/>
              <g stroke-linecap="round" fill="none">
                <g :clip-path="'url(#'+uid+'-air)'">
                  <path v-for="n in 28" :key="n" class="tea-rain" :d="'M'+n*24+' -35l-39 248'" stroke="#185771" stroke-dasharray="12 26" stroke-width="2" opacity=".57"/>
                </g>
                <path class="tea-flow" d="M516 76Q466 88 407 116M290 144Q242 150 186 179M6 154L61 185" stroke="#135268" stroke-dasharray="15 5" stroke-width="4"/>
                <path d="M416 104L402 118 423 120M196 166L181 181 202 183M52 171L66 187 46 187" stroke="#135268" stroke-width="4"/>
                <path v-if="!trial.clay" d="M291 166V206L283 195M291 206L298 195M372 155V189L364 178M372 189L380 178" stroke="#d0f5ff" stroke-width="4"/>
              </g>
            </g>
            <g v-if="showWind" fill="none" stroke-linecap="round" stroke-width="4">
              <path d="M654 19H473Q453 19 462 9M629 34H579M506 34H453Q426 34 392 51" stroke="#36584d"/>
              <path d="M602 86Q590 73 602 60T602 38M490 86Q476 80 485 65T485 47M599 50L602 37 614 45M481 57L485 46 496 52" stroke="#9f5320"/>
              <path d="M469 105Q562 57 654 126L654 146Q555 90 464 131Z" fill="#e6b76d" opacity=".64"/>
              <path d="M570 86L578 98 576 110M578 98L591 101M521 87L517 96 523 110" stroke="#805334" stroke-width="2.5"/>
            </g>
            <g v-for="(s,i) in sites" :key="s.name" :transform="'translate('+s.x+' '+s.y+')'">
              <path :d="'M0 43V'+(280-s.y)" stroke="#f1e5bb" stroke-width="2" stroke-dasharray="4 6"/>
              <use :href="'#'+uid+'-roots'" :transform="i===2 ? 'scale(1 .66)' : undefined"/>
              <circle v-if="current===i" cy="-21" r="39" fill="#fff9de" fill-opacity=".45" stroke="#704d1d" stroke-width="3"/>
              <use :href="'#'+uid+'-tea'"/>
            </g>
          </svg>
          <div class="tea-points">
            <button v-for="(s,i) in sites" :key="s.name" type="button" ref="nextSite"
              :aria-pressed="current===i" :style="{'--i':i}" @click="place(i)">{{ s.name }}</button>
          </div>
        </div>
        <div class="tea-data">
          <div>
            <span v-for="(s,i) in sites" :key="s.name">{{ i===1 && trial.clay ? '避风，有黏层' : s.ground }}</span>
          </div>
          <div v-if="trial.rain !== undefined" :class="{reading:showRain}">
            <span v-for="(s,i) in sites" :key="s.name">雨<b>后</b> · {{ result(i,'rain') }}</span>
          </div>
          <div v-if="trial.wind !== undefined" :class="{reading:showWind}">
            <span v-for="(s,i) in sites" :key="s.name"><b>晴</b>风 · {{ result(i,'wind') }}</span>
          </div>
        </div>
        <figcaption>
          <span v-if="tested">{{ showRain ? '蓝色为积水，箭头示水流' : '深绿为风，赭色箭头示失水' }} · </span>三处坡地均为假设情境，非实测。
        </figcaption>
      </figure>
      <section class="tea-ledger" aria-label="选址调查">
        <header>
          <span>{{ !started ? '初选坡位' : !tested ? '预判与检验' : !both ? '对读剖面' : '复核选址' }}</span>
          <button v-if="started" type="button" class="tea-restart" @click="reset">重新预判</button>
        </header>
        <div aria-live="polite">
          <template v-if="!started">
            <h6>{{ selected?.name ?? '雾里的三株茶树' }}</h6>
            <p>{{ selected?.clue ?? '在图上选一株茶树。再让三处坡地经历同样的连雨和晴风，看看你的选择能否经得起两次考验。' }}</p>
            <fieldset>
              <legend>你想先检验哪种风险？</legend>
              <label><input v-model="trial.sky" type="radio" value="rain" :name="uid+'-sky'"/><CloudRain :size="18" aria-hidden="true"/>连雨后，根部长时间积水</label>
              <label><input v-model="trial.sky" type="radio" value="wind" :name="uid+'-sky'"/><Wind :size="18" aria-hidden="true"/>晴天起风，土壤留不住水</label>
            </fieldset>
            <button v-if="selected" type="button" class="tea-primary" @click="run">初选这面坡</button>
          </template>
          <template v-else>
            <p class="tea-original">初选 · {{ sites[trial.first!].name }}</p>
            <template v-if="!tested">
              <h6>{{ trial.sky === 'rain' ? '预判积水处' : '预判失水处' }}</h6>
              <p>{{ trial.sky === 'rain' ? '沿两侧山坡追踪雨水。它会在哪里汇集，能顺利渗下去吗？' : '对照风力与土层厚薄。哪一处吹到的风多，能存的水却少？' }}</p>
              <p>{{ selected ? '我的预判 · ' + selected.name : '请在剖面上选出一处。' }}</p>
              <button type="button" class="tea-primary" :disabled="!selected" @click="run">
                {{ trial.sky === 'rain' ? '模拟连雨' : '模拟晴风' }}
              </button>
            </template>
            <template v-else>
              <h6>{{ trial.sky === 'rain' ? '雨水的去向' : '风吹过山脊' }}</h6>
              <p>{{ trial.clay && showRain ? '假设山腰浅层多了一层兜水的黏土，横向排水也不畅。同样的雨量下，山腰的茶根旁也会积水。' : weather[trial.sky].result }}</p>
              <dl>
                <div v-if="trial.rain !== undefined"><dt>预判积水</dt><dd>{{ sites[trial.rain].name }}</dd><dd>原剖面 · 谷底</dd></div>
                <div v-if="trial.wind !== undefined"><dt>预判易干</dt><dd>{{ sites[trial.wind].name }}</dd><dd>原剖面 · 山脊</dd></div>
              </dl>
              <template v-if="!both">
                <p v-if="selected">图上所选 · {{ selected.name }}{{ selected[trial.sky] }}</p>
                <button type="button" class="tea-primary" @click="changeSky(alternate)">
                  {{ alternate === 'wind' ? '再看晴风天' : '再看连雨天' }}
                </button>
              </template>
              <template v-else>
                <div class="tea-decision">
                  <h6>{{ trial.clay ? '换土后' : '复核后' }} · {{ current === undefined ? '在图上重新选址' : name(current) }}</h6>
                  <p>{{ verdict || '你可以保留初选、换一处，也可以先不下结论。' }}</p>
                  <button type="button" :aria-pressed="current === 'wait'" @click="decide('wait')">暂缓选址</button>
                </div>
                <label v-if="trial.choice !== undefined" class="tea-contrast">
                  <input type="checkbox" :checked="trial.clay" @change="changeSoil" />
                  对照试验 · 给山腰加一层黏土
                </label>
              </template>
            </template>
          </template>
        </div>
      </section>
      <footer>
        <div>
          <p v-if="trial.mapNote"><b>地图点读</b>　{{ trial.mapNote }}</p>
          <p>实地还要比较海拔、坡向、云雾和光照。{{ hasTea ? '遥感判读不能代替现场调查，选址前还要核对现行保护范围。' : '选址前还要核对现行保护范围。' }}</p>
        </div>
        <a href="#experience-02">返回物产图鉴 ↗</a>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.tea-investigation {
  --pine:#163e32;--rust:#976628;--rule:#d7d3bf;--soft:#e7eee5;--sheet:#f7f4e8;
  container-type:inline-size;min-width:0;
}
.tea-work {
  display:grid;grid-template-columns:minmax(0,1.64fr) minmax(305px,1fr);
  align-items:start;background:var(--sheet);color:#203d32;scroll-margin-top:calc(var(--header-height) + 58px);
  font:16px/1.75 "Microsoft YaHei","PingFang SC",sans-serif;color-scheme:light;
}
.tea-work p {margin:.65em 0;line-height:1.75}
.tea-work button {
  display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 13px;
  min-height:42px;border:1px solid #718478;border-radius:2px;background:transparent;
  color:var(--pine);font:16px/1.4 var(--kai);scroll-margin-block:112px;
}
.tea-work button.tea-primary,.tea-work button[aria-pressed=true] {background:var(--pine);border-color:var(--pine);color:var(--sheet)}
.tea-work button:disabled {opacity:1;background:var(--soft);color:#51655c;border-color:var(--rule)}
@media(hover:hover) {
  .tea-work button:not(:disabled):hover {background:#d5e4d6;color:var(--pine)}
  .tea-work button:is(.tea-primary,[aria-pressed=true]):not(:disabled):hover {background:#315a4b;color:#fff}
}
.tea-work :is(a,button,input):focus-visible {outline:3px solid var(--rust);outline-offset:2px;position:relative;z-index:1}
.tea-work .slope-map {margin:0;min-width:0;color:#203d32}
.tea-tools,.tea-ledger header,.tea-work footer {display:flex;align-items:center;justify-content:space-between;gap:6px 16px;flex-wrap:wrap}
.tea-tools {padding:14px clamp(12px,2cqw,28px) 0;color:#576653;font:16px/1.5 var(--kai)}
.tea-weather {display:flex;gap:3px}
.tea-work .tea-weather button {padding:5px 10px}
.tea-work .tea-map-button {padding-inline:9px}
.tea-work h5,.tea-work h6 {margin:0;font:400 clamp(23px,2.2cqw,31px)/1.4 var(--kai);color:var(--pine);text-wrap:pretty}
.tea-work h5 {padding:13px clamp(12px,2cqw,28px) 16px}
.tea-work h6 {font-size:clamp(21px,2cqw,28px)}
.tea-cut {position:relative;background:var(--soft)}
.tea-cut>svg {display:block;width:100%;height:auto}
.tea-points,.tea-data>div {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch}
.tea-work .tea-points button {padding:7px 2px;border:0;border-radius:0;font-size:clamp(18px,1.6cqw,23px)}
/* 图中每株茶树与下方地名共用一个原生按钮，触屏和键盘的选取范围一致。 */
.tea-work .tea-points button::before {content:"";position:absolute;inset:0 auto 0 calc(var(--i)*100%/3);width:calc(100%/3)}
.tea-work .tea-points button:focus-visible {position:static;outline-offset:-3px;outline-color:#bd8637}
.tea-data {background:#fdfaf0;border-bottom:1px solid var(--rule);text-align:center;font-size:clamp(14px,1.26cqw,17px)}
.tea-data {padding-block:6px}
.tea-data span+span {border-left:1px solid var(--rule)}
.tea-data span {padding-inline:3px;text-wrap:balance}
.tea-data b {font-weight:inherit}
.tea-data .reading {font-weight:600;color:var(--pine)}
.tea-work figcaption {padding:10px clamp(12px,2cqw,28px);font:15px/1.55 var(--kai);color:#536355}
.tea-ledger {min-width:0;align-self:stretch;padding:14px clamp(14px,2.2cqw,34px) 24px;border-left:1px solid var(--rule)}
.tea-ledger header {min-height:43px;border-bottom:1px solid var(--rule);margin-bottom:16px;color:var(--rust);font:18px var(--kai)}
.tea-ledger .tea-restart {border:0;padding:4px;background:transparent;font-size:15px;text-decoration:underline;text-underline-offset:4px}
.tea-ledger p.tea-original {color:var(--rust);font:17px var(--kai)}
.tea-ledger fieldset {margin:20px 0 15px;padding:0;min-width:0;border:0}
.tea-ledger legend {padding:0 0 8px;font:19px/1.5 var(--kai)}
.tea-ledger fieldset label {display:flex;align-items:center;gap:9px;margin:0;padding-block:5px;min-height:46px;border-top:1px solid var(--rule);cursor:pointer;font-size:15px}
.tea-ledger fieldset label:last-child {border-bottom:1px solid var(--rule)}
.tea-ledger fieldset input[type=radio] {margin:0;padding:0;width:17px;height:17px;accent-color:var(--pine);flex:none;cursor:pointer}
.tea-ledger dl {margin:10px 0 14px;color:#435b4e;font-size:14px}
.tea-ledger dl div {display:grid;grid-template-columns:auto 1fr auto;gap:5px 10px;padding:6px 0;border-bottom:1px solid var(--rule)}
.tea-ledger dd {margin:0}
.tea-ledger dd:first-of-type {color:var(--rust)}
.tea-decision h6 {font-size:22px}
.tea-ledger .tea-contrast {display:flex;align-items:center;gap:8px;min-height:44px;cursor:pointer;margin:12px 0 0;border-top:1px solid var(--rule);font:17px/1.5 var(--kai)}
.tea-contrast input {flex:none;accent-color:var(--pine);cursor:pointer;margin:0;width:18px;height:18px}
.tea-work footer {grid-column:1/-1;border-top:1px solid var(--rule);padding:8px clamp(12px,2cqw,28px);font:16px/1.55 var(--kai)}
.tea-work footer div {flex:1 1 380px;overflow-wrap:anywhere}
.tea-work footer p {margin:3px 0}
.tea-work footer a {display:inline-flex;align-items:center;min-height:42px;color:var(--pine);text-underline-offset:4px}
@container (min-width:841px) {
  .tea-work footer a {margin-right:50px}
}
@container (max-width:840px) {
  .tea-work {grid-template-columns:minmax(0,1fr);font-size:15px}
  .tea-ledger {padding:0 14px 16px;border-left:0;border-top:1px solid var(--rule)}
  .tea-ledger header {margin-bottom:10px}
  .tea-work button {min-height:44px}
  .tea-ledger dl {margin:6px 0 10px}
}
@container (max-width:500px) {
  .tea-tools {gap:4px;padding:7px 8px 0;font-size:14px}
  .tea-work .tea-weather button,.tea-work .tea-map-button {padding-inline:6px;font-size:15px;gap:3px}
  .tea-work h5 {font-size:21px;padding-block:8px 12px}
  .tea-data {font:15px/1.55 var(--kai)}
  .tea-data span {padding:2px}
  .tea-ledger fieldset {margin:10px 0}
}
@container (max-width:370px) {
  .tea-data {font-size:14px}
  .tea-data b {display:none}
}
@container (max-width:335px) {
  .tea-weather svg {display:none}
  .tea-tools span {max-width:6em}
  .tea-ledger fieldset label {gap:6px;font-size:14px}
  .tea-ledger dl div {gap:5px}
}
@media (prefers-reduced-motion:no-preference) {
  .story-journey:not(.story-still) .tea-rain {animation:rainfall 1.8s linear 2}
  .story-journey:not(.story-still) .tea-flow {animation:runoff 1.8s linear 2}
  @keyframes rainfall {to{stroke-dashoffset:-190}}
  @keyframes runoff {to{stroke-dashoffset:-100}}
}
</style>
