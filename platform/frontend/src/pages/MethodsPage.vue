<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, BookOpen, Check, Download, LockKeyhole, Medal } from 'lucide-vue-next'
import { useActivityRoute, useActivityRouter, useInlineStudy } from '../inlineStudy'
import { hasMethodCredit, methodProgress as progress, saveMethodCredits, useStudyModules } from '../modules'
import { byId, core, currentId, tasks } from '../course/methods'
import { backpackOpen, checkPlantScroll, plantBagOpen, plantGiftOpen, plantScrollClaimed } from '../course/plantBook'
import { reactToStudy, useGuideDraft } from '../companion'
import { demoMode } from '../demo'
import { intro } from '../course/botany/plants'
import { challenges } from '../course/botany/challenges'
import { badges, exportStudy, progressOf, stagePassed, syncSteps, useLog, waiting } from '../course/botany/learning'
import { correct, diagnosticCount, feedbackFor, ready, regionAt, type Illustration, type Task } from '../course/botany/model'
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
const { log, passed, draft, visited, submit, visit } = useLog(task,index,active)
// 演示模式只展示已打包的参考图，课堂实景由登录后的服务按需提供。
const extraPhotos = computed(() => step.value.reveal?.map(p =>
  demoMode && p.asset==='p02' ? {asset:'p01',label:'A · 回看原图中的树冠'} : p))
const garden = ref(''), file = ref(''), explored = ref<string[]>([])
const currentPanel = ref<HTMLElement>(), outcome = ref<HTMLElement>()
const tabs = [
  {id:'intro',name:'林中示范'}, {id:'core',name:'入门学习'}, {id:'challenge',name:'识别挑战'}, {id:'files',name:'植物图鉴'},
] as const
const moduleNames = {望:'看形态',闻:'读气味记录',问:'查资料，问专家',切:'辨表面和质地',识:'综合识别'}
const doneCount = computed(() => challenges.filter(t=>stagePassed(t,t.steps.length-1)).length)
const last = computed(() => index.value===task.value.steps.length-1)
const trail = computed(() => ({path:'/',query:route.query.demo ? {demo:route.query.demo} : {},hash:'#experience-03'}))
const checked = ref(false), note = ref('')
const attempts = computed(() => log.value?.attempts || 0)
// 第一次只给观察方向，第二次按本题材料作对照，第三次再给示范。
const assist = computed(() => attempts.value >= 2 && !passed.value)
const hints = computed(() => log.value && !passed.value ? feedbackFor(step.value,draft.value,attempts.value) : '')
const review = computed(() => !assist.value || !checked.value || !step.value.pairs ? []
  : Object.keys(step.value.pairs).filter(id=>draft.value.pairs[id]!==step.value.pairs![id]))
const photos = computed(() => step.value.photos || [])
const matching = computed(() => step.value.type==='match')
const exercise = computed(() => !['explore','locate','match'].includes(step.value.type))
const split = computed(() => photos.value.length===1 || !!step.value.panorama)
// 已经完成整项才公布照片出处，避免外部链接中的物种名提示下一步。
const reveal = computed(() => stagePassed(task.value,task.value.steps.length-1)
  || (task.value.id==='W03' && index.value===1 && passed.value))
function zoomHint(picture:Illustration): [number,number] | undefined {
  if (!assist.value || step.value.type==='locate') return
  if (task.value.id==='W01') return [50,24]
  const box = picture.focus?.[0]
  if (box) return [box[0]+box[2]/2,box[1]+box[3]/2]
  // 其余照片保留完整轮廓，双样本交由学生自行选择放大部位。
}
const board = computed(() => step.value.targets || [])
const subject = computed(() => task.value.id==='W02' && index.value===1)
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
const smallHint = computed(() => {
  if (passed.value) return '已完成 · 可回看'
  if (!loaded.value) return required.value.some(p=>available.value[p.asset]==='failed') ? '有照片未打开，请重试或切换任务' : '正在打开材料…'
  if (!completeCards.value) return '请先展开三张资料卡'
  switch(step.value.type) {
    case 'locate': return '已标记 '+draft.value.marks.length+' / '+step.value.regions!.length+' 处'
    case 'explore': return '已查看有效细节 '+diagnostics.value+' / '+step.value.minimum+' 处'
    case 'match': return '拖动序号，或先选序号再点目标。也可以用下拉框。'
    case 'matrix': return '每个样本都需要两条记录'
    default: return step.value.type==='identify'?'判断和依据要一起提交':''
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
  note.value=''
  checked.value=!!log.value
  available.value={}
},{flush:'sync',immediate:true})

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
function grade(success:boolean,locating=false) {
  if (passed.value) return
  const claimed = unlocked.value
  submit(success)
  checked.value=true
  const earned = success && !claimed && unlocked.value && !plantScrollClaimed.value
  if (earned) plantGiftOpen.value=true
  if (success) reactToStudy('celebrate',earned?'十项观察任务都完成了，收下这卷植物图鉴吧。':step.value.lesson)
  else if (!locating) reactToStudy('encourage',hints.value)
  if (!locating && !earned) void nextTick(() => outcome.value?.scrollIntoView({block:'nearest'}))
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
  <div class="page-heading plant-heading">
    <div><StudyHeading><span class="step-number">01</span> 望闻问切</StudyHeading>
      <p>从一棵树开始，学会观察、比较和核验。入门学习约 20–25 分钟。</p>
    </div>
    <button type="button" class="button secondary" @click="exportStudy"><Download :size="16"/>导出学习记录</button>
  </div>
  <div class="plant-study">
    <div class="plant-toolbar">
      <nav aria-label="植物观察方式">
        <button v-for="item of tabs" :key="item.id" type="button" :aria-pressed="tab===item.id"
          :disabled="!unlocked && (item.id==='challenge' || item.id==='files')" @click="switchTab(item.id)">
          <LockKeyhole v-if="!unlocked && (item.id==='challenge'||item.id==='files')" :size="14"/>
          {{item.name}}
        </button>
      </nav>
      <span class="plant-progress" aria-live="polite">
        <span>入门学习 {{methodCount}} / {{core.length}}</span>
        <progress :value="methodCount" :max="core.length" aria-label="入门任务完成进度"/>
        <span v-if="unlocked">识别 {{doneCount}} / {{challenges.length}}</span>
        <span v-else>完成后解锁挑战和图鉴</span>
      </span>
    </div>

    <div v-if="tab==='intro'" class="guide-walk">
      <div class="desk-intro">
        <div><h3>站在柳杉林里，先看哪里？</h3>
          <p>{{demoMode?'从树冠看到小枝。这里用图鉴照片做练习，课堂里还可以转动全景看林下。':'选一个部位看看。林中实景和各处的特写来自不同照片，自由观察不计成绩。'}}</p>
        </div>
        <button class="button primary" @click="select(preferred())">{{methodCount?'继续学习':'开始入门学习'}} <ArrowRight :size="16"/></button>
      </div>
      <div v-if="!demoMode" class="intro-tabs" aria-label="观察场景">
        <button :aria-pressed="!garden" @click="garden=''">观察树木</button>
        <button v-for="id of ['x84','x83','x93']" :key="id" :aria-pressed="garden===id" @click="garden=id">{{scenes[id]}} · 全景</button>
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
      <nav class="route-strip" :aria-label="advanced?'未知样本':'学习任务'">
        <button v-for="(item,i) in routeTasks" :key="item.id" :data-code="item.id" :aria-current="item.id===task.id?'step':undefined"
          :class="{done:known(item)}" :aria-label="item.id+' '+item.title+(known(item)?'，已完成':'')" :title="item.title" @click="select(item)">
          <Check v-if="known(item)" :size="14"/><span v-else>{{item.module}}</span>{{String(i+1).padStart(2,'0')}}
        </button>
      </nav>
      <div class="specimen-title">
        <div>
          <small>{{task.id}}　{{moduleNames[task.module]}}</small>
          <h3>{{task.title}}</h3>
        </div>
        <div v-if="task.steps.length>1" class="stage-tabs" aria-label="本项学习环节">
          <button v-for="(s,i) in task.steps" :key="i" :disabled="i>progressOf(task)" :aria-current="index===i?'step':undefined" @click="select(task,i)">
            <Check v-if="stagePassed(task,i)" :size="14"/><span v-else>{{i+1}}</span>
            {{({explore:'观察',locate:'标记',match:'配对',choice:'判断',identify:'核验',matrix:'整理'})[s.type]}}
          </button>
        </div>
      </div>
      <p v-if="index===0" class="plant-scene-note">{{task.scene}}</p>
      <p v-if="known(task) && !progressOf(task)" class="carry-credit">已保留原有入门进度。这组新练习可以重新体验。</p>
      <div :key="task.id+'-'+index" class="question-content plant-question" :class="{split:split&&!matching&&!subject}">
        <h4 class="question-prompt">{{step.prompt}}</h4>
        <div v-if="step.panorama || photos.length" class="materials-pane">
          <PlantScene v-if="step.panorama && !demoMode" :scene="step.panorama"/>
          <div v-else-if="step.panorama" class="field-reference">
            <PlantLens :image="{asset:'p29',label:'银杏枝叶 · 图鉴对照'}" reveal />
            <p>调查对象是天目山“五世同堂”古银杏。手里有古树的照片和图鉴，林下的小树还没有清点过。上图供认叶用。</p>
          </div>
          <div v-if="photos.length" class="photo-line" :class="{trio:photos.length===3,assisted:assist}">
            <PlantLens v-for="p of photos" :key="p.asset" :image="p" :reveal="reveal"
              :regions="step.regions" :assist="assist" :magnify="zoomHint(p)" :marked="draft.marks"
              @state="updateImage" @point="mark" @inspect="visit">
              <span v-if="passed">{{step.lesson}}</span>
              <span v-else>{{smallHint}} · {{checked?hints:note || '点选照片上的特征部位'}}</span>
            </PlantLens>
          </div>
          <div v-if="subject" class="photo-line trio reference-line">
            <PlantLens v-for="p of step.reveal" :key="p.asset" :image="p" :reveal="reveal" :magnify="zoomHint(p)" @state="updateImage" @inspect="visit"/>
          </div>
          <div v-if="step.type==='locate'" class="field-marks" aria-live="polite">
            <span v-for="r in step.regions" :key="r.id" :class="{found:draft.marks.includes(r.id)}">
              <Check v-if="draft.marks.includes(r.id)" :size="15"/>{{r.label}}
            </span>
          </div>
        </div>

        <div class="decision-pane">
          <ObservationSheet v-if="step.material" :data="step.material" :visited="visited" :assist="assist" @visit="visit"/>
          <EvidenceBench v-if="step.observations" :items="step.observations" :visited="visited" :reveal="reveal" @visit="visit"/>
          <p v-if="smallHint && !passed" class="small-guidance" role="status">{{smallHint}}</p>
          <MethodSorting v-if="matching" v-model="draft.pairs" :options="step.options!" :targets="board" :review="review" :locked="passed" @update:model-value="changed">
            <template #picture="{id,put,active:chosen}">
              <div v-if="getPhotos(id).length" class="sort-pictures" :class="{pair:getPhotos(id).length>1}">
                <PlantLens v-for="picture in getPhotos(id)" :key="picture.asset" :image="picture" :reveal="reveal" :target="chosen" :magnify="zoomHint(picture)"
                  @state="updateImage" @inspect="visit" @select="put"/>
              </div>
            </template>
          </MethodSorting>
          <FieldChoices v-if="exercise && (completeCards || passed)" :step="step" :locked="passed" :response="draft" :review="review" @change="changed"/>
          <div v-if="!passed && step.type!=='locate'" class="check-line">
            <button class="button primary grade-button" :disabled="!canSubmit" @click="check">
              {{step.type==='explore'?'收好观察记录':attempts?'再检查一次':'检查答案'}}<ArrowRight :size="16"/>
            </button>
          </div>
        </div>
        <section ref="outcome" class="answer-note" aria-live="polite" :class="{right:passed,wrong:checked&&!passed}">
          <template v-if="passed">
            <div><b><Check :size="17"/>{{last?'本项已完成':'这一步完成了'}}</b><p>{{step.lesson}}</p></div>
            <div class="move-on">
              <button v-if="last && advanced" class="text-link" @click="switchTab('files',task.plant)">查阅档案</button>
              <button class="button primary go-next" @click="continueStudy">
                {{!last?'下一步':!unlocked && unsaved.length?'重新保存进度':nextTask?'下一项':advanced?'打开植物图鉴':'进入识别挑战'}} <ArrowRight :size="16"/>
              </button>
            </div>
          </template>
          <template v-else-if="checked">
            <div><b>{{attempts===1?'换个角度看':attempts===2?'再作一次对照':'观察示范'}}</b>
              <p>{{hints}}</p>
            </div>
          </template>
          <p v-else-if="note">{{note}}</p>
        </section>
        <div v-if="passed && step.reveal && !subject" class="extra-material">
          <h4>{{demoMode?'回看树冠，再比较三类特写':'补拍的四类材料'}}</h4>
          <div class="photo-line results">
            <PlantLens v-for="p of extraPhotos" :key="p.asset" :image="p" reveal/>
          </div>
        </div>
      </div>
      <div class="step-nav">
        <button class="text-link" :disabled="position===0" @click="select(routeTasks[position-1]!)"><ArrowLeft :size="15"/> 上一项</button>
        <span>{{position+1}} / {{routeTasks.length}}</span>
        <button class="text-link" :disabled="position===routeTasks.length-1" @click="select(routeTasks[position+1]!)">切换任务 <ArrowRight :size="15"/></button>
      </div>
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
    <div class="plant-footer">
      <p>只观察，不采摘、不剥皮、不挖根，不品尝未知植物。</p>
      <StudyLink to="/geography/quadrat" class="text-link">把识别方法用于三里亭样方调查 →</StudyLink>
    </div>
  </div>
</template>
<style scoped src="./plant-study.css"></style>
