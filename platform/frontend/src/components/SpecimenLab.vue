<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { BookOpen, Check, ChevronRight, CircleHelp, Focus, Image as ImageIcon, Minus, Plus, Search } from 'lucide-vue-next'
import { assetLabel, matchesAnswer, methods, safeSource } from '../course/methods'
import { answerHistory, expeditionGuideQuestion, recordAnswer, useGuideDraft } from '../companion'
import { methodProgress } from '../modules'
import { localState } from '../localState'
import './specimen-lab.css'

const props = defineProps<{ initialQuestion?: string }>()
const emit = defineEmits<{ advance: []; focus: [index: number]; answer: [correct: boolean] }>()
const route = methods.default_route.map(id => methods.questions.find(item => item.question_id === id)!)
const phases = ['望', '闻', '问', '切']
const phaseTitles: Record<string, string> = { 望: '比对形态', 闻: '查阅气味记录', 问: '核验来源', 切: '辨析纹理' }
const completed = computed(() => methodProgress.value.completed_question_ids)
function resume(id?: string) {
  const next = route.findIndex(q => !completed.value.includes(q.question_id))
  const requested = route.findIndex(q => q.question_id === id)
  if (requested >= 0 && (next < 0 || requested <= next || completed.value.includes(id!))) return requested
  return next < 0 ? route.length - 1 : next
}
const index = ref(resume(props.initialQuestion))
const question = computed(() => route[index.value]!)
const known = computed(() => completed.value.includes(question.value.question_id))
const selection = ref<string[]>([])
const pairings = ref<Record<string, string>>({})
const draft = localState<{ question: string; answer: string[] | Record<string, string>; retry: boolean } | null>('specimen-draft-v1', null)
const swatch = ref('')
const verdict = ref<'retry' | 'correct'>()
const cardsOpen = ref(false), sourceOpen = ref(false), fieldNoteOpen = ref(false)
const photoIndex = ref(0), zoom = ref(1)
const origin = ref({ x: 50, y: 50 })
const missingImage = ref(false), photoRetry = ref(0)
const paper = ref<HTMLElement>()
const count = computed(() => route.filter(q => completed.value.includes(q.question_id)).length)
const attempts = computed(() => methodProgress.value.attempt_count[question.value.question_id] || 0)
const cards = computed(() => methods.cards.filter(card => question.value.card_ids.includes(card.card_id)))
const assets = computed(() => question.value.asset_ids.map(id => methods.assets.find(asset => asset.asset_id === id)!))
const photo = computed(() => assets.value[photoIndex.value] || assets.value[0]!)
const blind = computed(() => question.value.question_id === 'L3' && !known.value)
const swatches = computed(() => Object.values(question.value.answer_keys).filter((id, i, all) => all.indexOf(id) === i).reverse())
const photoMatch = computed(() => question.value.type === 'match' && question.value.question_id === 'L3')
const completeAnswer = computed(() => question.value.type === 'match'
  ? question.value.options.every(option => pairings.value[option.id])
  : selection.value.length > 0)
const reply = computed(() => question.value.type === 'match' ? { ...pairings.value } : [...selection.value])
function saveDraft() {
  draft.value = { question: question.value.question_id, answer: reply.value, retry: verdict.value === 'retry' }
}
const photoName = computed(() => blind.value ? sampleName(photo.value.asset_id) : photo.value.caption)
const letter = (i: number) => String.fromCharCode(65 + i)
function sampleName(id: string) { return '样片 ' + letter(swatches.value.indexOf(id)) }
const fieldNotes: Record<string, { title: string; note: string }> = {
  H1: { title: '翻开气味记录', note: '记录对象为香樟枝叶。教师提供的材料经揉搓后，记录者写下了“樟脑样芳香”。' },
  H2: { title: '对照两种记录', note: '嗅觉记录写下了芳香。照片另存了一项可以独立复核的材料——叶片。' },
  Q1: { title: '核对拍摄来源', note: '识别软件给出了“天目铁木”的候选名。照片的来源页记载了杭州的观察记录。' },
  Q2: { title: '核对观察范围', note: '目前能核对的是一株银杏的影像。材料中没有同地点幼苗的调查记录。' },
}
const fieldNote = computed(() => fieldNotes[question.value.question_id])
const evidence = computed(() => methods.references.filter(reference => cards.value.some(card => card.source_ids.includes(reference.id))))
const direction = computed(() => {
  if (photoMatch.value) return '先选样片，再点对应的部位标签。'
  if (question.value.type === 'match') return '先取分类印章，再点词条盖章。'
  return question.value.type === 'multi' ? '勾选所有有依据的线索。' : '选择一项判断。'
})
function readCards() {
  cardsOpen.value = !cardsOpen.value
  if (cardsOpen.value) {
    for (const id of question.value.card_ids) {
      if (!methodProgress.value.visited_card_ids.includes(id)) methodProgress.value.visited_card_ids.push(id)
    }
  }
}
function openPhoto(i: number) {
  photoIndex.value = i
  zoom.value = 1
  origin.value = { x: 50, y: 50 }
  missingImage.value = false
  photoRetry.value = 0
  sourceOpen.value = false
}
function changeZoom(delta: number) { zoom.value = Math.max(1, Math.min(3, zoom.value + delta)) }
function moveLens(event: PointerEvent) {
  if (zoom.value === 1) return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  origin.value = { x: Math.max(0, Math.min(100, (event.clientX - rect.left) / rect.width * 100)), y: Math.max(0, Math.min(100, (event.clientY - rect.top) / rect.height * 100)) }
}
function keyboardLens(event: KeyboardEvent) {
  if (zoom.value === 1 || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
  event.preventDefault()
  origin.value = {
    x: Math.max(0, Math.min(100, origin.value.x + (event.key === 'ArrowLeft' ? -12 : event.key === 'ArrowRight' ? 12 : 0))),
    y: Math.max(0, Math.min(100, origin.value.y + (event.key === 'ArrowUp' ? -12 : event.key === 'ArrowDown' ? 12 : 0))),
  }
}
function prepare() {
  selection.value = []
  pairings.value = {}
  swatch.value = ''
  verdict.value = undefined
  cardsOpen.value = false
  fieldNoteOpen.value = false
  openPhoto(0)
  if (known.value) {
    // Older records can establish completion without storing the individual attempt.
    const stored = answerHistory.value.slice().reverse().find(a => a.correct && a.question_id === question.value.question_id)
    const answer = stored?.answer || question.value.answer_keys
    if (Array.isArray(answer)) selection.value = [...answer]
    else pairings.value = { ...answer }
  } else if (draft.value?.question === question.value.question_id) {
    const answer = draft.value.answer
    if (question.value.type === 'match' && answer && typeof answer === 'object' && !Array.isArray(answer)) {
      for (const opt of question.value.options) if (swatches.value.includes(answer[opt.id])) pairings.value[opt.id] = answer[opt.id]!
    } else if (Array.isArray(answer)) {
      selection.value = answer.filter(id => question.value.options.some(opt => opt.id === id))
    }
    if (draft.value.retry && completeAnswer.value) verdict.value = 'retry'
  }
  expeditionGuideQuestion.value = question.value.question_id
  emit('focus', index.value)
  void nextTick(() => { if (paper.value) paper.value.scrollTop = 0 })
}
onMounted(prepare)
watch(index, prepare)
watch(() => props.initialQuestion, id => { if (id) index.value = resume(id) })
onBeforeUnmount(() => { if (expeditionGuideQuestion.value === question.value.question_id) expeditionGuideQuestion.value = undefined })
function choose(id: string) {
  if (known.value) return
  verdict.value = undefined
  if (question.value.type === 'single') selection.value = [id]
  else selection.value = selection.value.includes(id) ? selection.value.filter(item => item !== id) : [...selection.value, id]
  saveDraft()
}
function take(id: string) {
  swatch.value = id
  if (photoMatch.value) openPhoto(assets.value.findIndex(asset => asset.asset_id === id))
}
function assign(id: string) {
  if (!swatch.value || known.value) return
  verdict.value = undefined
  pairings.value = { ...pairings.value, [id]: swatch.value }
  saveDraft()
}
function submit() {
  if (!completeAnswer.value || known.value || verdict.value) return
  const q = question.value, answer = reply.value
  const correct = matchesAnswer(q, answer)
  methodProgress.value.attempt_count[q.question_id] = attempts.value + 1
  recordAnswer({ question_id: q.question_id, answer, correct, attempted_at: new Date().toISOString() })
  if (correct) methodProgress.value.completed_question_ids.push(q.question_id)
  verdict.value = correct ? 'correct' : 'retry'
  if (correct) draft.value = null
  else saveDraft()
  emit('answer', correct)
}
function advance() {
  if (!known.value) return
  if (index.value < route.length - 1) index.value++
  else if (count.value === route.length) emit('advance')
  else index.value = resume()
}
function phaseIndex(phase: string) {
  const pending = route.findIndex(q => q.module === phase && !completed.value.includes(q.question_id))
  return pending >= 0 ? pending : route.findIndex(q => q.module === phase)
}
function phaseUnlocked(phase: string) {
  const target = phaseIndex(phase)
  return !route.slice(0, target).some(q => !completed.value.includes(q.question_id))
}
useGuideDraft('/methods', () => ({
  label: '野外标本台', saved: known.value || !!verdict.value || (!selection.value.length && !Object.keys(pairings.value).length),
  data: { question_id: question.value.question_id, answer: reply.value, correct: known.value ? true : verdict.value === 'retry' ? false : null },
}))
</script>

<template>
  <section class="specimen-lab" :data-question="question.question_id" aria-label="望闻问切标本台">
    <div class="sl-top">
      <div class="sl-index" aria-label="观察方法">
        <button v-for="phase in phases" :key="phase" type="button" :disabled="!phaseUnlocked(phase)" :aria-current="phase === question.module ? 'step' : undefined" @click="index = phaseIndex(phase)">{{ phase }}</button>
      </div>
      <span>已核验 <b>{{ count }}</b> / {{ route.length }}</span>
    </div>
    <div ref="paper" class="sl-paper" tabindex="-1">
      <header class="sl-heading">
        <div><span>{{ phaseTitles[question.module] }}</span><small>{{ String(index + 1).padStart(2, '0') }} / {{ route.length }}</small></div>
        <h2>{{ question.prompt }}</h2>
      </header>
      <figure v-if="photo" class="sl-plate">
        <div class="sl-optics">
          <button v-if="!missingImage" type="button" class="sl-photo" :aria-label="photoName + '，点击切换放大倍率，方向键移动观察区域'" @pointermove="moveLens" @keydown="keyboardLens" @click="zoom = zoom === 3 ? 1 : zoom + 1">
            <img :key="photo.path + photoRetry" :src="photo.path + (photoRetry ? '?retry=' + photoRetry : '')" :alt="photoName" :style="{ transform: 'scale(' + zoom + ')', transformOrigin: origin.x + '% ' + origin.y + '%' }" @error="missingImage = true" />
          </button>
          <button v-else type="button" class="sl-retry" @click="missingImage = false; photoRetry++"><ImageIcon :size="15" />重新载入样片</button>
          <div class="sl-focus-mark" aria-hidden="true"></div>
          <div class="sl-zoom" aria-label="样片倍率">
            <button type="button" aria-label="缩小样片" :disabled="zoom === 1" @click="changeZoom(-1)"><Minus :size="14"/></button>
            <span>{{ zoom }}×</span>
            <button type="button" aria-label="放大样片" :disabled="zoom === 3" @click="changeZoom(1)"><Plus :size="14"/></button>
          </div>
        </div>
        <div v-if="assets.length > 1 && !photoMatch" class="sl-tabs" aria-label="可对照样片">
          <button v-for="(asset, i) in assets" :key="asset.asset_id" type="button" :aria-pressed="i === photoIndex" @click="openPhoto(i)">{{ asset.caption }}</button>
        </div>
        <figcaption><div><strong>{{ photoName }}</strong><span>{{ assetLabel(photo) }}</span></div><button type="button" :aria-expanded="sourceOpen" @click="sourceOpen = !sourceOpen">图源</button></figcaption>
        <div v-if="sourceOpen" class="sl-credit">
          {{ photo.creator }} · <a v-if="safeSource(photo.license_url)" :href="safeSource(photo.license_url)" target="_blank" rel="noopener noreferrer">{{ photo.license }}</a><span v-else>{{ photo.license }}</span>
          <a v-if="safeSource(photo.source_url)" :href="safeSource(photo.source_url)" target="_blank" rel="noopener noreferrer">原始来源</a>
          <p v-if="photo.notes">{{ photo.notes }}</p>
        </div>
      </figure>
      <div v-if="fieldNote" class="sl-fieldnote">
        <button type="button" :aria-expanded="fieldNoteOpen" @click="fieldNoteOpen = !fieldNoteOpen"><BookOpen :size="15" />{{ fieldNote.title }}<span>{{ fieldNoteOpen ? '收起' : '翻阅' }}</span></button>
        <p v-if="fieldNoteOpen">{{ fieldNote.note }}</p>
      </div>
      <div class="sl-direction"><Focus :size="15" /><span>{{ known ? '本题已核验。' : direction }}</span></div>
      <div v-if="question.type !== 'match'" class="sl-options">
        <button v-for="option in question.options" :key="option.id" class="sl-choice" type="button" :disabled="known" :aria-pressed="selection.includes(option.id)" :data-specimen-action="'option:' + option.id" @click="choose(option.id)">
          <span class="sl-key" :class="{ 'sl-square': question.type === 'multi' }"><Check v-if="selection.includes(option.id)" :size="14"/><template v-else>{{ option.id }}</template></span><span>{{ option.text }}</span>
        </button>
      </div>
      <div v-else class="sl-match">
        <div class="sl-swatches" aria-label="样片或分类印章">
          <button v-for="id in swatches" :key="id" type="button" :aria-pressed="swatch === id" :disabled="known && !photoMatch" :data-specimen-action="'source:' + id" @click="take(id)">
            <img v-if="photoMatch" :src="assets.find(a => a.asset_id === id)?.path" alt="" />
            <span>{{ photoMatch ? sampleName(id) : id }}</span>
          </button>
        </div>
        <div class="sl-slots" aria-label="配对结果">
          <button v-for="option in question.options" :key="option.id" type="button" :disabled="known || !swatch" :data-filled="!!pairings[option.id]" :data-specimen-action="'slot:' + option.id" @click="assign(option.id)">
            <span>{{ option.text }}</span><strong>{{ pairings[option.id] ? (photoMatch ? sampleName(pairings[option.id]!) : pairings[option.id]) : '待配对' }}</strong>
          </button>
        </div>
      </div>
      <div v-if="known || verdict === 'retry'" class="sl-verdict" :class="{ retry: !known }" role="status">
        <Check v-if="known" :size="17"/><Search v-else :size="17"/>
        <p><strong>{{ known ? '鉴定已收录' : '再观察一次' }}</strong>{{ known ? question.feedback_correct : attempts > 1 ? question.hint_2 : question.hint_1 }}</p>
      </div>
      <section v-if="cardsOpen" class="sl-cardnotes" aria-label="鉴定参考">
        <article v-for="card in cards" :key="card.card_id"><h3>{{ card.title }}</h3><p>{{ card.body }}</p></article>
        <div v-if="evidence.length" class="sl-sources"><b>参考资料</b><template v-for="reference in evidence" :key="reference.id">
          <a v-if="safeSource(reference.url)" :href="safeSource(reference.url)" target="_blank" rel="noopener noreferrer">{{ reference.title }}</a><span v-else>{{ reference.title }}</span>
        </template></div>
      </section>
    </div>
    <footer class="sl-actions">
      <button type="button" class="sl-help" data-specimen-action="help" :aria-expanded="cardsOpen" @click="readCards(); if (cardsOpen) nextTick(() => paper?.querySelector('.sl-cardnotes')?.scrollIntoView({ block: 'nearest' }))"><CircleHelp :size="15"/>{{ cardsOpen ? '合上图鉴' : '查阅图鉴' }}</button>
      <button v-if="known" type="button" class="sl-submit" data-specimen-action="advance" @click="advance">{{ index === route.length - 1 ? '合起鉴定册' : '下一份标本' }}<ChevronRight :size="15"/></button>
      <button v-else type="button" class="sl-submit" data-specimen-action="check" :disabled="!completeAnswer || !!verdict" @click="submit">核验判断<Check :size="15"/></button>
    </footer>
  </section>
</template>
