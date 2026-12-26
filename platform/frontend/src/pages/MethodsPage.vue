<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, CircleCheck, Download, Eye, Leaf, LockKeyhole, MapPin, Medal, MousePointerClick, ScanLine } from 'lucide-vue-next'
import { useActivityRoute, useActivityRouter, useInlineStudy } from '../inlineStudy'
import { hasMethodCredit, methodProgress as progress, saveMethodCredits, useStudyModules } from '../modules'
import { byId, core, currentId, tasks } from '../course/methods'
import { backpackOpen, checkPlantScroll, plantBagOpen, plantGiftOpen, plantScrollClaimed } from '../course/plantBook'
import { reactionHost, reactToStudy, useGuideDraft } from '../companion'
import { demoMode } from '../demo'
import { intro } from '../course/botany/plants'
import { challenges } from '../course/botany/challenges'
import { badges, exportStudy, progressOf, stagePassed, syncSteps, useLog, waiting } from '../course/botany/learning'
import { correct, diagnosticCount, emptyResponse, feedbackFor, ready, regionAt, requiredEvidence, type Illustration, type Task } from '../course/botany/model'
import { scenes } from '../course/botany/images'
import PlantScene from '../components/botany/PlantScene.vue'
import EvidenceBench from '../components/botany/EvidenceBench.vue'
import PlantLens from '../components/botany/PlantLens.vue'
import PlantFiles from '../components/botany/PlantFiles.vue'
import ObservationSheet from '../components/botany/ObservationSheet.vue'
import FieldChoices from '../components/botany/FieldChoices.vue'
import MethodSorting from '../components/MethodSorting.vue'

const route = useActivityRoute(), router = useActivityRouter(), inline = useInlineStudy()
const { methodCount } = useStudyModules()
const unlocked = computed(() => methodCount.value === core.length)
const preferred = () => core.find(t => !progress.value.completed_question_ids.includes(t.id)) || core[0]!
const initial = preferred()
const state = ref({ item:initial, index:Math.min(progressOf(initial),initial.steps.length-1) })
const task = computed(() => state.value.item)
const index = computed(() => state.value.index)
const step = computed(() => task.value.steps[index.value]!)
const advanced = computed(() => task.value.module==='识')
const routeTasks = computed(() => advanced.value ? challenges : core)
const position = computed(() => routeTasks.value.findIndex(t=>t.id===task.value.id))
type Tab = 'intro'|'core'|'challenge'|'files'
const tab = ref<Tab>('core')
const reading = computed(() => tab.value==='intro' || tab.value==='files')
const active = computed(() => !reading.value && (!inline?.enabled.value || inline.active.value==='methods'))
const { log, passed: completed, draft: recorded, visited, submit, visit } = useLog(task,index,active)
// 重练只用本题的临时答案，原来的首答、得分和导出记录都保留。
const practice = ref<{ answer: ReturnType<typeof emptyResponse>; attempts: number }>()
const draft = computed(() => practice.value?.answer ?? recorded.value)
const passed = computed(() => completed.value && !practice.value)
// 演示模式只展示已打包的参考图，课堂实景由登录后的服务按需提供。
const extraPhotos = computed(() => step.value.reveal?.map(p =>
  demoMode && p.asset==='p02' ? {asset:'p01',label:'A · 回看原图中的树冠'} : p))
const garden = ref(''), file = ref(''), explored = ref<string[]>([])
const currentPanel = ref<HTMLElement>(), outcome = ref<HTMLElement>()
const coach = ref<HTMLElement>()
// 书页切换只会隐藏已读的活动，将小目的反馈位置交还给当前页。
watch([active,coach],([current,host],_,onCleanup) => {
  if (!current || !host) return
  reactionHost.value=host
  onCleanup(() => { if (reactionHost.value===host) reactionHost.value=undefined })
},{flush:'post'})
const tabs = [
  {id:'intro',name:'林中示范'}, {id:'core',name:'入门学习'}, {id:'challenge',name:'识别挑战'}, {id:'files',name:'植物图鉴'},
] as const
const doneCount = computed(() => challenges.filter(t=>stagePassed(t,t.steps.length-1)).length)
const last = computed(() => index.value===task.value.steps.length-1)
const trail = computed(() => ({path:'/',query:route.query.demo ? {demo:route.query.demo} : {},hash:'#experience-03'}))
const checked = ref(false), note = ref('')
const attempts = computed(() => practice.value?.attempts ?? log.value?.attempts ?? 0)
// 第一次只给观察方向，第二次按本题材料作对照，第三次再给示范。
const assist = computed(() => attempts.value >= 2 && !passed.value)
const hints = computed(() => log.value && !passed.value ? feedbackFor(step.value,draft.value,attempts.value) : '')
const review = computed(() => !assist.value || !checked.value || !step.value.pairs ? []
  : Object.keys(step.value.pairs).filter(id=>draft.value.pairs[id]!==step.value.pairs![id]))
const photos = computed(() => step.value.photos || [])
const matching = computed(() => step.value.type==='match')
const exercise = computed(() => !['explore','locate','match'].includes(step.value.type))
const subject = computed(() => task.value.id==='W02' && index.value===1)
const split = computed(() => !matching.value && !subject.value && photos.value.length < 3 &&
  (step.value.type!=='locate' || photos.value.length===1) &&
  (!!photos.value.length || !!step.value.panorama || !!step.value.material))
const recordOnly = computed(() => !!step.value.material && !photos.value.length)
const pairingHint = ref('')
const showPairingHint = ref(false)
function guidePairing(message:string, show=false) {
  pairingHint.value=message
  showPairingHint.value=show
}
const routeStrip = ref<HTMLElement>()
// 相邻两步可能都是选择题，标题要说明这一步在做什么。
const stageTitles:Record<string,string[]> = {
  W03:['选材料','配对','辨样本'],
  H02:['比样本','补记录'],
  Q01:['核资料','填表'],
  Q02:['分资料','选方法'],
  C01:['标记','选材料','作比较'],
  C02:['填表','对样本','选方案'],
}
const stageNames = {explore:'观察',locate:'标记',match:'配对',choice:'判断',identify:'核验',matrix:'整理'}
const stageName = (i:number) => stageTitles[task.value.id]?.[i] || stageNames[task.value.steps[i]!.type]
const taskNumber = (i:number) => String(i+1).padStart(2,'0')
// 完成辨认后再标出物种名。W03 需要提前展示两份对照样本。
const reveal = computed(() => !practice.value && (stagePassed(task.value,task.value.steps.length-1)
  || (task.value.id==='W03' && index.value===1 && passed.value)))
function zoomHint(picture:Illustration): [number,number] | undefined {
  if (!assist.value || step.value.type==='locate') return
  if (task.value.id==='W01') return [50,24]
  const box = picture.focus?.[0]
  if (box) return [box[0]+box[2]/2,box[1]+box[3]/2]
  // 其余照片保留完整轮廓，双样本交由学生自行选择放大部位。
}
const board = computed(() => step.value.targets || [])
const available = ref<Record<string,string>>({})
const required = computed(() => [
  ...photos.value,...board.value.flatMap(item => item.photos || []),
  ...(subject.value ? step.value.reveal || [] : []),
])
const loaded = computed(() => required.value.every(p=>available.value[p.asset]==='ready'))
const canSubmit = computed(() => !passed.value && loaded.value && ready(step.value,draft.value,visited.value))
const diagnostics = computed(() => diagnosticCount(step.value,visited.value))
const completeCards = computed(() => step.value.material?.kind!=='fold' ||
  step.value.material.rows.every((_,i) => visited.value.includes('card-'+i)))
// 进度只反映已做的操作，检查正确性仍由题目本身负责。
const smallHint = computed(() => {
  const current=step.value, answer=draft.value
  if (passed.value) return ''
  if (!loaded.value) return required.value.some(p=>available.value[p.asset]==='failed') ? '照片未能打开，请点「重新加载」' : '正在打开照片…'
  if (!completeCards.value) {
    const read = current.material!.rows.filter((_,i)=>visited.value.includes('card-'+i)).length
    return '展开每份资料后再作答，已读 '+read+' / '+current.material!.rows.length
  }
  switch(current.type) {
    case 'locate': return '点照片标记特征，已找到 '+answer.marks.length+' / '+current.regions!.length+' 处'
    case 'explore': {
      const need=current.minimum ?? 2
      return diagnostics.value>=need ? '已找到 '+diagnostics.value+' 处辨认线索，可以收好记录了' : '选部位看特写，已找到辨认线索 '+diagnostics.value+' / '+need+' 处'
    }
    case 'match': return pairingHint.value
    case 'matrix': return '已填写 '+Object.keys(answer.pairs).length+' / '+current.options!.length+' 格'
    case 'identify': {
      if (!answer.choice.length) return '先选判断，再选依据'
      const left=requiredEvidence(current,answer).length-answer.evidence.length
      return left ? '还需选择 '+left+(answer.choice.includes('unknown')?' 份材料':' 条依据') : '判断和依据已选好'
    }
    default: {
      const count = current.correct!.length
      const left = count-answer.choice.length
      if (!left) return count===1 ? '已选好，可直接改选' : '已选满，点已选项可取消'
      return count===1 ? '请选择一项' : '还需选择 '+left+' 项'
    }
  }
})
const known = (t:Task) => hasMethodCredit(t.id)
// 老档案已完成的项目仍可点开重做。下一项优先去未完成的任务。
const remaining = (t:Task) => !known(t) && !stagePassed(t,t.steps.length-1)
const nextTask = computed(() => routeTasks.value.slice(position.value+1).find(remaining)
  || routeTasks.value.find(remaining))
const unsaved = computed(() => tasks.filter(t=>stagePassed(t,t.steps.length-1) && !known(t)))
function retryCredits() {
  const wasOpen = unlocked.value
  saveMethodCredits(unsaved.value.map(t=>t.id))
  if (!wasOpen && unlocked.value && !plantScrollClaimed.value) plantGiftOpen.value=true
}
function updateImage(id:string,status:string) { available.value[id]=status }
function getPhotos(id:string) { return board.value.find(t => t.id===id)?.photos || [] }
function showPhoto(p:Illustration) { return reveal.value && p.reveal ? p.reveal : p.label }

function present(item:Task,num?:number) {
  const limit=Math.min(progressOf(item),item.steps.length-1)
  state.value={ item,index:Math.max(0,Math.min(num ?? limit,limit)) }
  tab.value=item.module==='识'?'challenge':'core'
}
watch(() => [route.query.question,route.query.botany] as const, ([value,view]) => {
  if (view==='intro' || (view==='files' && unlocked.value)) { tab.value=view;return }
  if (!value && !view) {
    if (!methodCount.value && !Object.keys(progress.value.attempt_count).length) tab.value='intro'
    else present(preferred())
    return
  }
  const selected = byId.get(currentId(String(value || preferred().id)))
  const item = selected && (selected.module!=='识' || unlocked.value) ? selected : preferred()
  if (item.id!==task.value.id || reading.value) present(item)
  if (value!==item.id) void router.replace({query:{...route.query,question:item.id,botany:undefined}})
},{immediate:true})
watch([task,index],() => {
  practice.value=undefined
  note.value=''
  guidePairing('')
  checked.value=!!log.value
  available.value={}
},{flush:'sync',immediate:true})

// 平板与手机上目录横排。只滚动目录本身，不带动题目上下跳动。
watch([task,routeStrip],() => {
  const list=routeStrip.value
  if (!list || list.scrollWidth<=list.clientWidth) return
  const button=list.querySelector<HTMLElement>('[aria-current="step"]')
  if (button) list.scrollLeft=button.offsetLeft-(list.clientWidth-button.offsetWidth)/2
},{flush:'post'})

function focusPanel() {
  void nextTick(() => {
    currentPanel.value?.focus({preventScroll:true})
    currentPanel.value?.scrollIntoView({block:'start',behavior:'instant'})
  })
}
function select(item:Task,num?:number) {
  if (item.module==='识' && !unlocked.value) return
  present(item,num)
  if (route.query.question!==item.id || route.query.botany) void router.replace({query:{...route.query,botany:undefined,question:item.id}})
  focusPanel()
}
function switchTab(next:Tab,id='') {
  if (!unlocked.value && (next==='challenge'||next==='files')) return
  if (next==='core') { select(advanced.value ? preferred() : task.value);return }
  if (next==='challenge') { select(advanced.value ? task.value : challenges.find(t=>!known(t)) || challenges[0]!);return }
  file.value=id
  tab.value=next
  void router.replace({query:{...route.query,botany:next,question:task.value.id}})
}
function continueStudy(){
  if (!last.value) select(task.value,index.value+1)
  else if (!unlocked.value && unsaved.value.length) retryCredits()
  else if (nextTask.value) select(nextTask.value)
  else if (advanced.value) switchTab('files',task.value.plant)
  else switchTab('challenge')
}
function changed() { checked.value=false;note.value='' }
function togglePractice() {
  if (!matching.value || !completed.value) return
  practice.value = practice.value ? undefined : { answer:emptyResponse(), attempts:0 }
  guidePairing('')
  changed()
}
function grade(success:boolean,locating=false) {
  if (passed.value) return
  const claimed = unlocked.value
  if (practice.value) {
    if (success) practice.value=undefined
    else practice.value.attempts++
  } else submit(success)
  checked.value=true
  const earned = success && !claimed && unlocked.value && !plantScrollClaimed.value
  if (earned) plantGiftOpen.value=true
  if (success) reactToStudy('celebrate',earned?'十项观察任务都完成了，收下这卷植物图鉴吧。':step.value.lesson)
  else if (!locating) reactToStudy('encourage',hints.value)
  // 找错部位时保持原视野。标齐后，直接展示解析和下一步。
  if ((!locating || success) && !earned) void nextTick(() => {
    if (!document.querySelector('.plant-lightbox[open]')) outcome.value?.scrollIntoView({block:'nearest'})
  })
}
function mark(asset:string,x:number,y:number) {
  if (passed.value || !loaded.value || step.value.type!=='locate') return
  const hit = regionAt(step.value,asset,x,y)
  if (!hit) { note.value='';grade(false,true);return }
  checked.value=false
  if (draft.value.marks.includes(hit.id)) { note.value='这个部位已经标过了。再找一处。';return }
  visit(hit.id)
  draft.value.marks=[...draft.value.marks,hit.id]
  note.value='已标记「'+hit.label+'」。'
  if (canSubmit.value) grade(true,true)
}
function check() {
  if (canSubmit.value) grade(correct(step.value,draft.value,visited.value))
}
async function openCollection() {
  try {
    if (!await checkPlantScroll()) { plantGiftOpen.value=true;return }
  } catch { /* 背包内提供重新读取的入口。 */ }
  backpackOpen.value=true
  plantBagOpen.value=true
}
useGuideDraft('/methods',() => ({
  label:reading.value?'观察资料':'当前作答',saved:reading.value||checked.value||passed.value,
  data:reading.value?{reading:true}:{
    question_id:task.value.id,step_index:index.value,route_name:advanced.value?'识别挑战':'入门学习',
    answer:matching.value || step.value.type==='matrix' ? {...draft.value.pairs} : [...draft.value.choice],
    targets:board.value.map(({id,text})=>({id,text})),
    evidence:[...draft.value.evidence],images:photos.value.map(showPhoto),
    viewed_parts:step.value.observations?.filter(item=>visited.value.includes(item.asset)).map(item=>item.label),
    records:step.value.material?.rows.filter((_,i) => step.value.material?.kind!=='fold' || visited.value.includes('card-'+i)),
    checked:checked.value || passed.value,correct:checked.value || passed.value ? passed.value : null,
  },
}))
</script>
<template>
  <div class="plant-study">
    <header class="plant-toolbar">
      <div class="plant-heading">
        <StudyHeading><span class="step-number">01</span> 望闻问切</StudyHeading>
        <p v-if="tab==='intro'">入门约 20–25 分钟</p>
      </div>
      <nav aria-label="植物观察方式">
        <button v-for="item of tabs" :key="item.id" type="button" :aria-pressed="tab===item.id"
          :disabled="!unlocked && (item.id==='challenge' || item.id==='files')" @click="switchTab(item.id)">
          <LockKeyhole v-if="!unlocked && (item.id==='challenge'||item.id==='files')" :size="14"/>
          {{item.name}}
        </button>
      </nav>
      <div class="plant-progress" aria-live="polite">
        <span>入门 {{methodCount}} / {{core.length}}</span>
        <progress :value="methodCount" :max="core.length" aria-label="入门任务完成进度"/>
        <span v-if="unlocked">识别 {{doneCount}} / {{challenges.length}}</span>
        <span v-else>完成后解锁挑战和图鉴</span>
      </div>
      <button type="button" class="export-study" @click="exportStudy"><Download :size="16"/>导出学习记录</button>
    </header>

    <div v-if="tab==='intro'" class="guide-walk">
      <div class="desk-intro">
        <div><h3>{{garden?scenes[garden]:'站在柳杉林里，先看哪里？'}}</h3>
          <p>{{garden?'拖动全景，沿着树干向上找树冠。':demoMode?'选一张部位图，比较树冠、枝叶和球果。':'点照片中的「＋」看树干和树脚，也可以从部位图里选一张特写。'}}</p>
        </div>
        <button class="button primary" @click="select(preferred())">{{methodCount?'继续学习':'开始入门学习'}} <ArrowRight :size="18"/></button>
      </div>
      <div v-if="!demoMode" class="intro-tabs" aria-label="观察场景">
        <button :aria-pressed="!garden" @click="garden=''"><Leaf :size="16"/>观察树木</button>
        <button v-for="id of ['x84','x83','x93']" :key="id" :aria-pressed="garden===id" @click="garden=id"><ScanLine :size="16"/>{{scenes[id]}} · 全景</button>
      </div>
      <PlantScene v-if="garden" :scene="garden"/>
      <EvidenceBench v-else :overview="demoMode?undefined:'p40'" :items="intro" :visited="explored" teaching @visit="id => !explored.includes(id) && explored.push(id)"/>
      <div class="field-methods">
        <p><b>望</b>由远到近，看树形和器官。</p>
        <p><b>闻</b>读气味记录，比较观察条件。</p>
        <p><b>问</b>问专家、查植物志，核实出处。</p>
        <p><b>切</b>读表面与质地记录，分清看见和摸到的特征。</p>
      </div>
    </div>
    <PlantFiles v-else-if="tab==='files'" :initial="file"/>
    <section v-else ref="currentPanel" tabindex="-1" class="plant-desk" :data-task="task.id" :data-stage="index+1">
      <div class="task-route">
        <div class="step-nav">
          <span>{{advanced?'未知样本':'观察任务'}} <b>{{taskNumber(position)}} / {{routeTasks.length}}</b></span>
          <button aria-label="上一项" :disabled="position===0" @click="select(routeTasks[position-1]!)"><ChevronLeft :size="18"/></button>
          <button aria-label="切换到下一项" :disabled="position===routeTasks.length-1" @click="select(routeTasks[position+1]!)"><ChevronRight :size="18"/></button>
        </div>
        <nav ref="routeStrip" class="route-strip" :aria-label="advanced?'未知样本':'学习任务'">
          <button v-for="(item,i) in routeTasks" :key="item.id" :data-code="item.id" :aria-current="item.id===task.id?'step':undefined"
            :class="{done:known(item)}" :aria-label="item.id+' '+item.title+(known(item)?'，已完成':'')" @click="select(item)">
            <span class="route-index"><Check v-if="known(item)" :size="16"/><template v-else>{{taskNumber(i)}}</template></span>
            <span v-if="!advanced" class="route-method">{{item.module}}</span>
            <span class="route-name">{{item.title}}</span>
          </button>
        </nav>
      </div>
      <article class="task-sheet">
        <div class="specimen-title">
          <span class="method-stamp">{{task.module}}</span>
          <div class="task-heading">
            <h3>{{task.title}}</h3>
          </div>
          <div v-if="task.steps.length>1" class="stage-tabs" aria-label="本项学习环节">
            <button v-for="(_,i) in task.steps" :key="i" :disabled="i>progressOf(task)" :aria-current="index===i?'step':undefined"
              :title="i>progressOf(task)?'完成上一步后开启':stageName(i)" @click="select(task,i)">
              <Check v-if="stagePassed(task,i)" :size="15"/>
              <LockKeyhole v-else-if="i>progressOf(task)" :size="13"/>
              <span v-else>{{i+1}}</span>{{stageName(i)}}
            </button>
          </div>
        </div>
        <p v-if="index===0" class="plant-scene-note">{{task.scene}}</p>
        <div :key="task.id+'-'+index" class="question-content plant-question" :class="{split, 'records-only':recordOnly}" :data-kind="step.type">
          <div v-if="matching" class="pair-heading">
            <h4 class="question-prompt">{{step.prompt}}</h4>
            <div class="pair-count">
              <span>{{Object.keys(draft.pairs).length}} / {{step.options!.length}}</span>
              <button v-if="completed" type="button" class="text-link" @click="togglePractice">{{practice?'退出重练':'再练一次'}}</button>
            </div>
          </div>
          <h4 v-else class="question-prompt">{{step.prompt}}</h4>
          <div v-if="step.panorama || photos.length || recordOnly" class="materials-pane">
            <ObservationSheet v-if="step.material && recordOnly" :data="step.material" :visited="visited" :assist="assist" @visit="visit"/>
            <PlantScene v-if="step.panorama && !demoMode" :scene="step.panorama"/>
            <div v-else-if="step.panorama" class="field-reference">
              <PlantLens :image="{asset:'p29',label:'银杏枝叶 · 图鉴对照'}" reveal />
              <p>调查对象是天目山“五世同堂”古银杏。手里有古树的照片和图鉴，林下的小树还没有清点过。上图供认叶用。</p>
            </div>
            <div v-if="photos.length" class="photo-line" :class="{trio:photos.length===3,assisted:assist}">
              <PlantLens v-for="p of photos" :gallery="subject || (photos.length>1 && step.type!=='locate')" :key="p.asset" :image="p" :reveal="reveal"
                :regions="step.regions" :assist="assist" :magnify="zoomHint(p)" :marked="draft.marks"
                @state="updateImage" @point="mark" @inspect="visit">
                <span v-if="passed">{{step.lesson}}</span>
                <span v-else>{{smallHint}} · {{checked?hints:note || '点选照片上的特征部位'}}</span>
              </PlantLens>
            </div>
            <div v-if="subject" class="photo-line trio reference-line">
              <PlantLens v-for="p of step.reveal" gallery :key="p.asset" :image="p" :reveal="reveal" :magnify="zoomHint(p)" @state="updateImage" @inspect="visit"/>
            </div>
          </div>

          <div class="decision-pane">
            <p v-if="smallHint && (!exercise || !completeCards || !loaded || step.type==='matrix')" class="small-guidance" :class="{'sr-only': matching && loaded && !showPairingHint}" role="status">
              <MapPin v-if="step.type==='locate'" :size="18"/><Eye v-else-if="step.type==='explore'" :size="18"/><MousePointerClick v-else :size="18"/>
              {{smallHint}}
            </p>
            <div v-if="step.type==='locate'" class="field-marks" aria-live="polite">
              <span v-for="r in step.regions" :key="r.id" :class="{found:draft.marks.includes(r.id)}">
                <CircleCheck v-if="draft.marks.includes(r.id)" :size="17"/><span v-else class="unmarked"/>{{r.label}}
              </span>
            </div>
            <ObservationSheet v-if="step.material && !recordOnly" :data="step.material" :visited="visited" :assist="assist" @visit="visit"/>
            <EvidenceBench v-if="step.observations" :items="step.observations" :visited="visited" :reveal="reveal" @visit="visit"/>
            <MethodSorting v-if="matching" v-model="draft.pairs" :options="step.options!" :targets="board" :review="review" :locked="passed"
              @guidance="guidePairing" @update:model-value="changed">
              <template #picture="{id}">
                <div v-if="getPhotos(id).length" class="sort-pictures" :class="{pair:getPhotos(id).length>1}">
                  <PlantLens v-for="picture in getPhotos(id)" :key="picture.asset" :image="picture" :reveal="reveal" gallery :magnify="zoomHint(picture)"
                    @state="updateImage" @inspect="visit"/>
                </div>
              </template>
            </MethodSorting>
            <FieldChoices v-if="exercise && (completeCards || passed)" :step="step" :locked="passed" :response="draft" :review="review" @change="changed"/>
            <div v-if="!passed && step.type!=='locate'" class="check-line">
              <span v-if="exercise && completeCards && loaded && step.type!=='matrix'" class="choice-state" role="status">
                <CircleCheck v-if="canSubmit" :size="16"/>{{smallHint}}
              </span>
              <button class="button primary grade-button" :disabled="!canSubmit" @click="check">
                {{step.type==='explore'?'收好观察记录':attempts?'再检查一次':'检查答案'}}<ArrowRight :size="16"/>
              </button>
            </div>
          </div>
          <section ref="outcome" class="answer-note" aria-live="polite" :hidden="!passed && !checked && !note" :class="{right:passed,wrong:checked&&!passed}">
            <div class="feedback-text">
              <b v-if="passed"><Check :size="17"/>{{last?'本项已完成':'这一步完成了'}}</b>
              <b v-else-if="checked">{{attempts===1?'换个角度看':attempts===2?'再作一次对照':'观察示范'}}</b>
              <div ref="coach" class="coach-response"/>
              <p>{{passed?step.lesson:checked?hints:note}}</p>
            </div>
            <div v-if="passed" class="move-on">
              <button v-if="last && advanced" class="text-link" @click="switchTab('files',task.plant)">查阅档案</button>
              <button class="button primary go-next" @click="continueStudy">
                {{!last?'下一步':!unlocked && unsaved.length?'重新保存进度':nextTask?'下一项':advanced?'打开植物图鉴':'进入识别挑战'}} <ArrowRight :size="16"/>
              </button>
            </div>
          </section>
          <div v-if="passed && step.reveal && !subject" class="extra-material">
            <h4>{{demoMode?'回看树冠，再比较三类特写':'补拍的四类材料'}}</h4>
            <div class="photo-line results">
              <PlantLens v-for="p of extraPhotos" gallery :key="p.asset" :image="p" reveal/>
            </div>
          </div>
        </div>
      </article>
    </section>

    <details class="plant-achievements">
      <summary><Medal :size="17"/>我的观察记录 · {{badges.filter(b=>b.earned).length}} / {{badges.length}} 项成就</summary>
      <div><article v-for="b in badges" :key="b.id" :class="{earned:b.earned}" :data-badge="b.id">
        <strong>{{b.name}}　{{b.count}} / {{b.goal}}</strong><span>{{b.description}}</span>
      </article></div>
    </details>
    <button v-if="unsaved.length" class="text-link restore-credit" @click="retryCredits">有 {{unsaved.length}} 项完成进度未保存，点此重试</button>
    <button v-if="waiting" class="text-link sync-status" @click="syncSteps">课堂记录待同步 · 点击重试</button>
    <div v-if="unlocked" class="gift-links">
      <button class="button secondary" @click="openCollection"><BookOpen :size="17"/>{{plantScrollClaimed?'展开背包里的图鉴':'领取植物图鉴'}}</button>
      <StudyLink :to="trail" class="text-link">进入 720 云阳坡全景 <ArrowRight :size="16"/></StudyLink>
    </div>
  </div>
</template>
<style scoped src="./plant-study.css"></style>
