<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, Check, ChevronRight, FlipHorizontal2, Leaf, MailOpen, Pin, Sprout, Stamp } from 'lucide-vue-next'
import { localProducts, storyScenes } from '../course/chapters'
import { expeditionStops, productNotes } from '../course/expedition'
import { expeditionActivity, type ActivityId } from '../inlineStudy'
import { useStudyModules, type StudyModule } from '../modules'
import { useFieldworkStore } from '../stores/fieldwork'
import { reportError } from '../notice'
import AtlasTransect from './AtlasTransect.vue'
import '../atlas-investigation.css'

const FieldSheet = defineAsyncComponent(() => import('./AtlasActivityHost.vue'))
const props = defineProps<{ stop: string }>()
const emit = defineEmits<{ advance: []; finish: []; focus: [index: number] }>()
const route = useRoute(), router = useRouter()
const store = useFieldworkStore()
const { modules, completed, observationDone, noteDone } = useStudyModules()
const feature = ref(0), wipe = ref(50), flipped = ref(false), pending = ref(false)
const body = ref<HTMLElement>()
const images = computed(() => storyScenes.find(scene => scene.code === props.stop)?.images ?? [])
const historic = storyScenes.find(scene => scene.code === '07')!.images![0]!
const stationIndex = computed(() => expeditionStops.findIndex(stage => stage.code === props.stop))
const nextStop = computed(() => expeditionStops[stationIndex.value + 1])
const activity = computed(() => expeditionActivity(route.query.work))
const desk = computed(() => {
  if (activity.value === 'explore' && props.stop === '05' && (!route.query.view || route.query.view === 'photo')) return 'observation'
  if (activity.value === 'tianmu' && props.stop === '05A' && (!route.query.page || route.query.desk === 'section')) return 'section'
  if (activity.value === 'inquiry' && props.stop === '08' && route.query.tab === 'workbench') return 'evidence'
  if (activity.value === 'outcomes') return 'letter'
  if (activity.value === 'feedback') return 'reflection'
  return 'reference'
})
const activityTitles: Record<ActivityId,string> = {
  methods:'植物辨认', explore:'实景取样册', tianmu:'山地带谱笔记', atlas:'星球植被图鉴', inquiry:'专题探究',
  outcomes:'给下一组的回信', feedback:'回程反思', archive:'科考档案', library:'课程资料',
}
const instructions: Record<string,[string,string]> = {
  '00':['山口的档案袋','上一组把一张旧照留在山口，等一封回信。'],
  '01':['远眺取景','拨动取景框，在近处山坡与远处山脊之间找一条层次分界。'],
  '02':['山货签','从竹匾上挑一件山货，翻看它与山林的联系。'],
  '04':['读出旧照的日期','翻到背面，把照片上的线索随身带到半山。'],
  '05':['选定复查样点','选择一张实景照片，写下另一组同学能再次找到的细节。'],
  '05A':['把样点放回山体','移动海拔标记，比较植被带，再把判断记在剖面旁。'],
  '06':['试一场山雨','茶树喜湿，根部却怕积水。看坡形怎样改变水的去向。'],
  '07':['重叠两次取景','拨动分界线，寻找两幅照片中都能辨认的树干轮廓。'],
  '08':['把观察写成证据','带上半山的观察，区分照片里的事实、你的解释和仍缺的证据。'],
  '09':['追踪林缘外的新笋','从最外侧竹竿向外追踪。地表与地下会给出两条不同的边界。'],
  '10':['循着新枝向下找','切换观察位置，找到新枝与老银杏相接之处。'],
  '11':['山口收信处','把一路留下的证据交给下一组，并告诉他们还值得复查什么。'],
}
const title = computed(() => instructions[props.stop]?.[0] ?? '山行手记')
const description = computed(() => instructions[props.stop]?.[1])
const nodes = computed(() => store.nodes.slice(0,3))
const observation = computed(() => [...store.observations].filter(item => item.fact.trim()).sort((a,b) => b.updated_at.localeCompare(a.updated_at))[0])
const observedNode = computed(() => observation.value && store.nodes.find(item => item.id === observation.value?.node_id))
const letter = computed(() => [...store.artifacts].filter(item => item.status === 'archived').sort((a,b) => b.updated_at.localeCompare(a.updated_at))[0])
const samples = computed(() => nodes.value.map(node => ({ node, resource:store.resource(node.resource_id) })))

watch(() => props.stop, () => { feature.value = 0; wipe.value = 50; flipped.value = false })
watch([activity, () => props.stop], () => body.value?.closest('.atlas-deskbody')?.scrollTo({top:0}), {flush:'post'})
function focus(index: number) { feature.value = index; emit('focus', index) }
function flip() { flipped.value = !flipped.value; focus(Number(flipped.value)) }
function compare(value: number) {
  wipe.value = value
  const side = value >= 50 ? 1 : 0
  if (feature.value !== side) focus(side)
}
function openWork(work: ActivityId, extra: Record<string,string> = {}, stop = props.stop) {
  return router.push({path:'/',query:{mode:'reader',demo:route.query.demo, stop, work, ...extra}})
}
function closeWork() {
  return router.replace({path:'/',query:{mode:'reader',demo:route.query.demo,stop:props.stop,inspect:'1'}})
}
async function openEvidence() {
  if (pending.value) return
  pending.value = true
  try {
    const node = observedNode.value
    if (node && !store.isFavorite(node.resource_id)) await store.collect(node.resource_id)
    await openWork('inquiry',{ tab:'workbench',question:'symptoms', ...(node ? {resource:node.resource_id,fromNode:node.id} : {}) },'08')
  } catch (error) { reportError(error) }
  finally { pending.value = false }
}
function openLetter() {
  const evidence = store.board.find(item => store.favorites.some(favorite => favorite.id === item.favorite_id && favorite.resource_id === observedNode.value?.resource_id)) ?? store.board[0]
  return openWork('outcomes',evidence ? {evidence:evidence.id} : {},'11')
}
function revisit(id: StudyModule['id']) {
  switch(id) {
    case 'methods': return router.push({path:'/',query:{mode:'reader',demo:route.query.demo,stop:'03',inspect:'1'}})
    case 'explore': return observationDone.value ? openWork('tianmu',{desk:'section',page:'VE01'},'05A') : openWork('explore',{},'05')
    case 'inquiry': return openEvidence()
    case 'outcomes': return openLetter()
    case 'feedback': return openWork('feedback',{},'11')
  }
}
function markFinish() { if (completed.value === modules.value.length) emit('finish') }
</script>

<template>
  <article ref="body" class="atlas-investigation" :data-investigation="stop">
    <template v-if="activity">
      <button type="button" class="field-back" @click="closeWork"><ArrowLeft :size="16"/> 返回现场工具</button>
      <h2>{{ desk === 'evidence' ? '证据分析' : activityTitles[activity] }}</h2>
      <FieldSheet :key="activity+'-'+desk" :activity="activity" :desk="desk" :band="feature" @band="focus"/>
    </template>
    <template v-else>
      <h2>{{ title }}</h2>
      <p class="field-intent">{{ description }}</p>
      <template v-if="stop === '00'">
        <div class="field-letter">
          <div class="field-letter-top"><MailOpen :size="19"/><span>西天目山 · 巡护站转交</span></div>
          <a class="letter-enclosure" :href="historic.href" target="_blank" rel="noopener" aria-label="打开随信旧照，查看原图和署名">
            <img :src="historic.src" :alt="historic.caption"/><span>随信旧照 · 2010.04</span><small>{{ historic.credit }}</small>
          </a>
          <p>给下一组进山的同学：</p>
          <p>旧相册里的石阶上，杉树的影子一直连到路口。如今抬头，还会看到同一片树荫吗？</p>
          <p>请带回一张能复查的照片，告诉我们，你看到了什么。</p>
          <div class="field-sign">上一组考察者 留</div>
        </div>
      </template>
      <template v-else-if="stop === '01'">
        <div class="field-viewfinder" :style="{'--pan':wipe+'%'}">
          <img src="/lessons/tianmu/landmarks/xianrending-view-1.webp" alt="仙人顶眺望，可见云层和远处山脊"/>
          <span class="field-lens" aria-hidden="true"><img src="/lessons/tianmu/landmarks/xianrending-view-1.webp" alt=""/></span>
          <span class="field-cursor" aria-hidden="true"/>
        </div>
        <label class="range-caption" for="atlas-pan">移动取景框 <span>近坡 / 远岭</span></label>
        <input id="atlas-pan" type="range" :value="wipe" @input="compare(Number(($event.target as HTMLInputElement).value))"/>
        <p class="field-caption">仙人顶远眺 · 项目实地采集</p>
      </template>
      <template v-else-if="stop === '02'">
        <div class="field-basket"><button v-for="(item,i) in localProducts" :key="item.name" type="button" :aria-pressed="i===feature" @click="focus(i)">{{ item.name }}</button></div>
        <div class="field-slip"><Leaf :size="24"/><div><small>{{ localProducts[feature]?.group }}</small><p>{{ productNotes[feature] }}</p></div></div>
      </template>
      <template v-else-if="stop === '04'">
        <button type="button" class="field-postcard" :aria-pressed="flipped" @click="flip">
          <img v-if="!flipped" :src="historic.src" :alt="historic.caption"/>
          <span v-else class="field-postback"><Stamp :size="30"/><b>2010 年 4 月</b><span>老大树王 · 历史影像</span><span>拍摄者 rheins</span></span>
          <span class="postcard-foot"><span>{{ flipped ? '照片背面' : '老大树王' }}</span><span><FlipHorizontal2 :size="14"/> {{ flipped ? '看正面' : '翻到背面' }}</span></span>
        </button>
        <a class="field-caption" :href="historic.href" target="_blank" rel="noopener">{{ historic.credit }} · 查看原图</a>
      </template>
      <template v-else-if="stop === '05'">
        <div class="field-samples"><button v-for="(sample,i) in samples" :key="sample.node.id" type="button" :aria-pressed="feature===i" @click="focus(i)">
          <img :src="sample.resource?.thumbnail" alt=""/><span>{{ sample.node.title }}</span></button></div>
        <p v-if="samples[feature]" class="field-slip"><Pin :size="18"/>{{ samples[feature]!.resource?.focus }}</p>
        <button v-if="samples[feature]" class="field-action" type="button" data-task="observation" @click="openWork('explore',{node:samples[feature]!.node.id})">打开样点并记录 <ArrowRight :size="17"/></button>
        <p v-if="observation" class="field-record"><Check :size="15"/> 已保存观察 · {{ observedNode?.title }}</p>
      </template>
      <template v-else-if="['05A','06','09','10'].includes(stop)">
        <AtlasTransect :stop="stop" :initial-band="feature" @focus="focus"/>
        <div v-if="stop==='05A'" class="field-work-links"><button type="button" class="field-action" data-task="lesson" @click="openWork('tianmu',{page:'VE01',desk:'section'})">写带谱笔记 <ArrowRight :size="17"/></button>
          <button type="button" class="field-text-link" @click="openWork('atlas')">翻看全球图鉴</button></div>
        <button v-else class="field-text-link" type="button" @click="openWork('inquiry',{theme:stop==='06'?'tea':stop==='09'?'bamboo':'relict'})">{{ stop==='06'?'云雾茶适生条件':stop==='09'?'毛竹林缘扩张':'孑遗植物的生境' }} · 查阅专题 <ChevronRight :size="15"/></button>
        <p v-if="stop==='05A' && noteDone" class="field-record"><Check :size="15"/> 已保存带谱笔记</p>
      </template>
      <template v-else-if="stop==='07' && images.length>=2">
        <div class="field-compare" :style="{'--wipe':wipe+'%'}"><img :src="images[1]!.src" :alt="images[1]!.caption"/><img :src="images[0]!.src" :alt="images[0]!.caption"/><i aria-hidden="true"/></div>
        <label for="atlas-wipe" class="range-caption"><span>2010 年 4 月</span><span>项目实景</span></label>
        <input id="atlas-wipe" aria-label="旧照与实景对照分界线" type="range" :value="wipe" @input="compare(Number(($event.target as HTMLInputElement).value))"/>
        <p class="field-caption"><a :href="images[0]!.href" target="_blank" rel="noopener">{{ images[0]!.credit }}</a> / 项目实地采集。两次取景角度有别，比较时留意围栏和树干的位置。</p>
      </template>
      <template v-else-if="stop==='08'">
        <div v-if="observation" class="field-evidence"><img v-if="observedNode" :src="store.resource(observedNode.resource_id)?.thumbnail" alt="所选样点"/><div><small>半山取样 · {{ observedNode?.title }}</small><blockquote>{{ observation.fact }}</blockquote></div></div>
        <div v-else class="field-evidence"><Sprout :size="28"/><p>可以先去半山保存一条自己的观察，也可以在证据夹里直接选择原始资料。</p></div>
        <button class="field-action" type="button" data-task="evidence" :disabled="pending" @click="openEvidence">{{ pending ? '正在整理…' : '打开证据夹' }} <ArrowRight :size="17"/></button>
        <p v-if="store.board.length" class="field-record"><Check :size="15"/> 已有 {{ store.board.length }} 条证据进入论证板</p>
      </template>
      <template v-else-if="stop==='11'">
        <ol class="handover-list" aria-label="回信所需的五项记录"><li v-for="item in modules" :key="item.id"><button type="button" @click="revisit(item.id)">
          <span class="handover-check" :class="{done:item.done}"><Check v-if="item.done" :size="13"/></span>
          <span class="handover-requirement"><b>{{ item.title }}</b><span>{{ item.output }}</span></span><small>{{ item.done ? '已归入' : '去完成' }}</small><ChevronRight :size="14"/></button></li></ol>
        <blockquote v-if="letter" class="handover-letter"><strong>{{ letter.title }}</strong><p>{{ letter.summary || letter.content }}</p></blockquote>
        <button class="field-action" type="button" data-task="finish" :disabled="completed!==modules.length" @click="markFinish">封存回信 <span>{{ completed }} / {{ modules.length }}</span></button>
      </template>
      <footer v-if="nextStop" class="field-next"><button type="button" @click="emit('advance')">{{ stop==='00' ? '收下委托，进山' : '前往' + nextStop.name }} <ArrowRight :size="17"/></button></footer>
    </template>
  </article>
</template>
