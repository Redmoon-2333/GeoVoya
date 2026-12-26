<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useInlineStudy } from '../inlineStudy'
import { Lightbulb, LoaderCircle, Send, Settings2, Volume2, VolumeX, X } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { failureMessage, guideErrorText, notify } from '../notice'
import { focusIfActive } from '../focus'
import XiaomuAvatar from './XiaomuAvatar.vue'
import { reaction, reactionHost, type CompanionMood } from '../companion'
import { localState } from '../localState'
import { useLearningContext } from '../useLearningContext'
import fieldbook from '../../../backend/app/fieldbook.json'
import GuideAISettings from './GuideAISettings.vue'
import { guideConnection, refreshGuideConnection, sharedGuideAI } from '../guideConnection'
import GuideMarkdown from './GuideMarkdown.vue'
import { beginGuideTurn, completeGuideTurn, failGuideTurn, guideMessages as messages } from '../guideHistory'

const open = ref(false)
const settings = ref(false)
const question = ref('')
const asking = ref(false)
const input = ref<HTMLInputElement>(), launcher = ref<HTMLButtonElement>(), error = ref('')
const checkingConnection = ref(false)
const serviceLabel = computed(() => {
  if (checkingConnection.value && !guideConnection.value) return '正在连接小目…'
  if (!guideConnection.value) return '暂时无法确认连接'
  if (!guideConnection.value.configured) return 'AI 未连接'
  return guideConnection.value.source === 'session' ? `AI · ${guideConnection.value.model}` : '课程 AI 已启用'
})
async function show() {
  open.value = true; await nextTick(); focusIfActive(input.value)
  checkingConnection.value = true
  try { await refreshGuideConnection() }
  catch { guideConnection.value = undefined }
  finally { checkingConnection.value = false }
}
async function close() { open.value = false; settings.value = false; await nextTick(); focusIfActive(launcher.value) }
async function returnToChat() { settings.value = false; await nextTick(); focusIfActive(input.value) }
function escape(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value && !event.defaultPrevented && !document.querySelector('dialog[open]')) close()
}
onMounted(() => document.addEventListener('keydown', escape))
onBeforeUnmount(() => { document.removeEventListener('keydown', escape); clearTimeout(reactionTimer); if (speech.value) window.speechSynthesis?.cancel() })
const store = useFieldworkStore()
const route = useRoute()
const inlineStudy = useInlineStudy()
const contextPath = computed(() => inlineStudy?.enabled.value ? inlineStudy.currentPath.value : route.path)
const { capture, summary } = useLearningContext(contextPath)
const activeReaction = ref<typeof reaction.value>()
const mood = computed<CompanionMood>(() => activeReaction.value?.mood || (asking.value ? 'think' : open.value ? 'wave' : 'idle'))
const speech = localState('xiaomu-speech', false)
const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window
let reactionTimer: ReturnType<typeof setTimeout> | undefined
function speak(text: string) {
  if (!speech.value || !speechSupported) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = text === 'Excellent!' ? 'en-US' : 'zh-CN'
  window.speechSynthesis.speak(utterance)
}
function toggleSpeech() { speech.value = !speech.value; if (!speech.value) window.speechSynthesis?.cancel() }
function dismissReaction() { activeReaction.value = undefined; clearTimeout(reactionTimer) }
watch(reaction, value => {
  if (!value) return
  clearTimeout(reactionTimer)
  activeReaction.value = value
  speak(value.text.startsWith('Excellent') ? 'Excellent!' : value.text)
  reactionTimer = setTimeout(dismissReaction, value.mood === 'encourage' ? 14000 : 10000)
})
watch(contextPath, dismissReaction)
watch(reactionHost, dismissReaction)
watch(() => route.fullPath, dismissReaction)
const hint = computed(() => {
  switch (contextPath.value) {
    case '/': return '打开邀请函，看看研学路线图。想知道某一站要做什么，可以直接问我。'
    case '/methods': return '先说说你从图里看到了什么。拿不准时，可以让我给一点提示。'
    case '/library': return '试着搜「海拔」，对照土壤带和植被带的分布。哪些高度值得再查一查？'
    case '/explore': return '先写下照片里能直接看到的细节，再把猜测写到「我的疑问与初步解释」里。'
    case '/inquiry': return '你的判断需要什么证据？想想要比较哪两个地点，或同一地点的哪两个时段。'
    case '/geography/tianmu': return '沿山地比较各海拔带的气候、土壤与植被，先描述差异再找依据。'
    case '/geography/quadrat': return '先看种—面积曲线，挑选具有代表性的样地。测量时把实操记录和自动补全的记录分开，报告中说明逐株数据来自教学模拟。'
    case '/geography/atlas': return '选两处纬度相近的地方，看看干湿条件和植被有什么不同。注意区分示意图和实测资料。'
    case '/archive': return '在收藏的照片下点「分析资料」，写下它能帮你回答哪个问题。'
    case '/outcomes': return '先写下你的判断，再从论证板勾选相关证据。它能说明什么，还有什么解释不了？'
    case '/feedback': return '回看一条观察，看看你的解释因哪些资料发生了变化。'
    default: return '从一张实景照片开始，留下你的独立观察。'
  }
})
const prompts = computed(() => {
  if (contextPath.value === '/geography/quadrat') {
    return fieldbook.filter(card => ['quadrat-siting', 'tree-diameter', 'species-area', 'survey-quantities'].includes(card.id)).map(card => card.title)
  }
  const scene = route.hash.match(/^#(?:experience|scene)-([\dA-Z]+)$/)?.[1]
  const related = scene && fieldbook.find(card => card.scenes.includes(scene))
  const defaults = store.catalog?.guide_prompts || []
  return related ? [related.title, ...defaults.slice(0, 3)] : defaults
})

async function ask(value = question.value) {
  const text = value.trim()
  if (!text || asking.value) return
  question.value = ''
  const context = capture()
  const history = messages.value.slice(-6).map(m => ({ role: m.role === 'student' ? 'user' as const : 'assistant' as const, content: m.text.slice(0, 4000) }))
  const current = context.methods.current_question
  const turnId = beginGuideTurn({ question: text, task_title: context.current.title, task_label: current?.position ? `第 ${current.position} 题` : '', path: `${context.current.path}${context.current.question_id ? `?question=${encodeURIComponent(context.current.question_id)}` : ''}`, question_id: context.current.question_id })
  asking.value = true
  error.value = ''
  try {
    const reply = await store.askGuide(text, contextPath.value, context, history)
    completeGuideTurn(turnId, reply, 'AI 导学')
    if (open.value) speak(reply.answer)
    await nextTick()
    const chat = document.querySelector('.guide-chat')
    chat?.scrollTo({ top: chat.scrollHeight })
  } catch (cause) {
    error.value = guideErrorText(failureMessage(cause, '暂时没有收到回复，请检查网络后重新发送。'))
    failGuideTurn(turnId, error.value)
    question.value = text
    if (!open.value) notify(error.value, true)
  } finally {
    asking.value = false
  }
}
</script>

<template>
  <Teleport :to="reactionHost || 'body'" :disabled="!reactionHost">
    <aside v-if="activeReaction && !open" class="xiaomu-reaction" aria-live="polite" :data-reaction="activeReaction.mood">
      <div><strong>{{ activeReaction.mood === 'celebrate' ? '做得好！' : activeReaction.mood === 'encourage' ? '我们再看看' : '小目记下了' }}</strong><p>{{ activeReaction.text }}</p></div>
      <button class="icon-button" aria-label="关闭小目反馈" @click="dismissReaction"><X :size="14" /></button>
    </aside>
  </Teleport>
  <button v-if="!open" ref="launcher" class="guide-launcher xiaomu-launcher" :class="{'study-launcher':contextPath==='/methods' || route.hash==='#module-tools'}" title="打开小目导学" aria-label="打开小目导学" @click="show"><XiaomuAvatar :key="activeReaction?.id" :mood="mood" :animated="!!activeReaction" /><span class="xiaomu-name">小目<small>陪你一起考察</small></span></button>
  <section v-else class="guide-panel" aria-label="小目导学助手" role="dialog" @keydown.esc.stop="close">
    <div class="guide-panel-head"><XiaomuAvatar :key="activeReaction?.id" :mood="mood" :animated="!!activeReaction" /><div><h2>小目</h2><p>你的天目山科考伙伴</p></div><button v-if="speechSupported" class="icon-button" :aria-label="speech ? '关闭小目语音' : '开启小目语音'" :aria-pressed="speech" @click="toggleSpeech"><Volume2 v-if="speech" :size="17" /><VolumeX v-else :size="17" /></button><button class="icon-button" aria-label="收起小目" @click="close"><X :size="19" /></button></div>
    <div class="guide-service-bar"><span :class="{ connected: guideConnection?.configured }">{{ serviceLabel }}</span><small v-if="sharedGuideAI && guideConnection && !guideConnection.configured">请稍后再试或联系老师</small><button v-if="!sharedGuideAI" :disabled="asking" :aria-expanded="settings" @click="settings = !settings"><Settings2 :size="14" />AI 设置</button></div>
    <GuideAISettings v-if="settings" @back="returnToChat" @enabled="error = ''" />
    <template v-else>
    <div class="xiaomu-context"><span>正在{{ summary.title }}</span><small>入门题 {{ summary.completed }} / {{ summary.total }}</small></div>
    <div v-if="activeReaction" class="xiaomu-inline-reaction" aria-live="polite" :data-reaction="activeReaction.mood">{{ activeReaction.text }}</div>
    <div v-if="!messages.length" class="guide-message"><Lightbulb :size="20" /><p>{{ hint }}</p></div>
    <div v-else class="guide-chat" aria-live="polite">
      <div v-for="message in messages" :key="message.id" class="guide-chat-message" :class="message.role">
        <GuideMarkdown v-if="message.role === 'guide'" :text="message.text" />
        <span v-else>{{ message.text }}</span>
        <small v-if="message.mode" class="guide-answer-mode">{{ message.mode }}</small>
        <small v-if="message.sources?.length">依据：{{ message.sources.join('；') }}</small>
      </div>
      <div v-if="asking" class="guide-chat-message guide"><LoaderCircle class="spin" :size="15" /><span>正在请小目回答…</span></div>
    </div>
    <div v-if="!messages.length" class="guide-prompts">
      <button class="guide-prompt" @click="ask('我正在做什么，接下来该做什么？')">看看我的学习进度</button>
      <button v-if="contextPath === '/methods'" class="guide-prompt" @click="ask('这道题能给我一点提示吗？')">给我一点提示</button>
      <button v-for="prompt in prompts" :key="prompt" class="guide-prompt" @click="ask(prompt)">{{ prompt }}</button>
    </div>
    <form class="guide-input" @submit.prevent="ask()">
      <input ref="input" v-model="question" maxlength="1200" placeholder="问一个与研学有关的问题…" aria-label="向小目提问" :disabled="asking" />
      <button class="icon-button" type="submit" title="发送问题" aria-label="发送问题" :disabled="asking || !question.trim()"><Send :size="16" /></button>
    </form>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <p class="xiaomu-data-note">提问时，小目会把最近的对话、学习记录和当前草稿发给课程 AI。请勿填写个人隐私。</p>
    </template>
  </section>
</template>
