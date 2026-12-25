<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight, Check, Download, NotebookPen, Save } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { request } from '../api'
import { notify, reportError } from '../notice'
import { useUnsaved } from '../useUnsaved'
import { useStudyModules } from '../modules'
import { reactToStudy, useGuideDraft } from '../companion'
import GuideConversationArchive from '../components/GuideConversationArchive.vue'

const store = useFieldworkStore()
const { modules, completed, currentTask, methodCount, observationDone, noteDone, lessonNotes } = useStudyModules()
const text = ref(store.data?.reflection?.text || '')
const baseline = ref(text.value)
const dirty = computed(() => text.value !== baseline.value)
useGuideDraft('/feedback', () => ({ label: '当前反思', saved: !dirty.value, data: { text: text.value } }))
const saving = ref(false)
const saveError = ref('')
useUnsaved(dirty)
async function save() {
  saving.value = true
  saveError.value = ''
  const value = text.value
  try {
    await request('/reflection', { method: 'PUT', body: JSON.stringify({ text: value }) })
    await store.refresh()
    baseline.value = value
    reactToStudy('proud', '反思已保存。下次调查时，可以先回来看还有哪些问题值得追问。')
    notify('学习反思已保存。')
  } catch (cause) { saveError.value = reportError(cause, '学习反思未保存。') }
  finally { saving.value = false }
}
</script>

<template>
  <div class="page-heading"><div><StudyHeading><span class="step-number">05</span> 学习反馈</StudyHeading><p>把最初的想法和现在的判断放在一起比一比。</p></div><a href="/api/v1/report/export" class="button secondary" download><Download :size="16" />导出过程记录</a></div>

  <section class="feedback-summary" aria-label="基础任务进度">
    <div><h2>已完成 <strong>{{ completed }}</strong> / 5 个基础任务</h2><p>这里只统计你已保存的记录，不代表能力评分。</p></div>
    <progress :value="completed" max="5" aria-label="已完成的基础学习任务" />
    <StudyLink v-if="completed < 5" :to="currentTask.target" class="button secondary">{{ currentTask.title }}<ArrowRight :size="16" /></StudyLink>
  </section>

  <div class="review-desk">
  <section class="section-band reflection-section">
    <form @submit.prevent="save">
      <div class="section-heading"><div class="section-title"><NotebookPen :size="21" /><h2>我的学习反思</h2></div><span v-if="dirty" class="status-tag amber">未保存</span></div>
      <label class="reflection-prompt" for="reflection-text">哪条证据让你改变或坚定了原来的看法？还有什么值得继续调查？</label>
      <textarea id="reflection-text" v-model="text" rows="5" maxlength="5000" :disabled="saving" placeholder="我原来以为……&#10;看过……以后，我认为……&#10;我还想查一查……" />
      <p v-if="saveError" class="form-error" role="alert">{{ saveError }} 写下的内容还在，请留在本页重试。</p>
      <div class="form-actions"><button type="submit" class="button primary" :disabled="saving || !text.trim()"><Save :size="16" />保存反思</button><span class="muted small">{{ text.length }} / 5000</span></div>
    </form>
  </section>

  <section class="section-band module-progress" aria-labelledby="feedback-route-title">
    <div class="section-heading"><div><h2 id="feedback-route-title">我的五项任务</h2></div></div>
    <div class="module-progress-list">
      <StudyLink v-for="item in modules" :key="item.id" :to="item.target" :class="{ done: item.done, recommended: item.id === currentTask.id && completed < 5 }">
        <span class="journey-number"><Check v-if="item.done" :size="15" /><template v-else>{{ item.number }}</template></span>
        <div><h3>{{ item.title }}</h3><p>{{ item.task }}</p><small v-if="item.id === 'explore'">实景观察：{{ observationDone ? '已保存' : '待记录' }} · 课程笔记：{{ noteDone ? '已保存' : '待记录' }}</small><small v-else>目标 · {{ item.output }}</small></div>
        <span class="status-tag" :class="{ green: item.done, amber: item.state === 'in_progress' }">{{ item.stateLabel }}</span><ArrowRight :size="17" />
      </StudyLink>
    </div>
  </section>

  </div>
  <GuideConversationArchive />
  <section v-if="lessonNotes.length" class="section-band lesson-recap">
    <div class="section-heading"><h2>地带性课程笔记</h2><StudyLink to="/archive" class="text-link">全部课程记录<ArrowRight :size="16" /></StudyLink></div>
    <StudyLink v-for="note in lessonNotes" :key="note.id" :to="`/geography/tianmu?page=${note.id}`" class="note-row"><NotebookPen :size="19" /><div><h3>{{ note.title }}</h3><p>{{ note.text }}</p></div><ArrowRight :size="16" /></StudyLink>
  </section>

  <details class="process-details">
    <summary>从观察到成果，我留下了哪些记录？</summary>
    <p class="muted small">点选下方步骤，回看记录或补上遗漏的内容。</p>
    <div class="feedback-steps"><StudyLink v-for="(step, index) in store.feedback?.steps" :key="step.id" :to="step.href" :class="{ done: step.done }"><span class="path-index"><Check v-if="step.done" :size="17" /><template v-else>{{ index + 1 }}</template></span><div><h3>{{ step.title }}</h3><p>{{ step.description }}</p></div><span class="status-tag" :class="{ green: step.done }">{{ step.done ? '已有记录' : '待补充' }}</span><ArrowRight :size="17" /></StudyLink></div>
    <div class="process-counts"><span>观察 {{ store.feedback?.counts.observations || 0 }}</span><span>收藏 {{ store.feedback?.counts.favorites || 0 }}</span><span>证据分析 {{ store.feedback?.counts.analyses || 0 }}</span><span>论证板 {{ store.feedback?.counts.board || 0 }}</span><span>成果 {{ store.feedback?.counts.artifacts || 0 }}</span><span>入门题 {{ methodCount }} / 10</span></div>
    <div class="dimension-list"><div v-for="item in store.feedback?.dimensions.filter(item => item.title !== '合作探究')" :key="item.title"><h3>{{ item.title }}</h3><p>{{ item.note }}</p><span class="status-tag">{{ item.status }}</span></div></div>
  </details>
</template>
