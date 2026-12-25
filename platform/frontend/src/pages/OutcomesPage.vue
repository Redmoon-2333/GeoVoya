<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { onBeforeActivityUpdate, useActivityRoute, useActivityRouter } from '../inlineStudy'
import { Archive, ArrowRight, Check, Download, Eye, FilePlus2, FileText, History, Paperclip, Save, Upload, X } from 'lucide-vue-next'
import { useFieldworkStore } from '../stores/fieldwork'
import { formatDate, request } from '../api'
import { failureMessage, notify, reportError } from '../notice'
import { photoCredit } from '../curriculum'
import { useUnsaved } from '../useUnsaved'
import { useGuideDraft } from '../companion'
import type { Artifact, ArtifactFields, Attachment } from '../types'
import { useFieldNotes } from '../course/fieldNotes'
import { outcomeTemplates } from '../course/outcomeTemplates'

const store = useFieldworkStore()
const route = useActivityRoute(), router = useActivityRouter()
const preview = ref<HTMLDialogElement>()
const selectedId = ref('')
const saving = ref(false)
const saveError = ref('')
const uploading = ref(false)
const detailsLoading = ref(false)
const detailsError = ref('')
const fileInput = ref<HTMLInputElement>()
const revisions = ref<Artifact[]>([])
const appliedTemplate = ref('')
const activeTemplate = computed(() => outcomeTemplates.find((item) => item.id === appliedTemplate.value))
const attachments = ref<Attachment[]>([])
const form = reactive<ArtifactFields>({ theme_id: 'cryptomeria', title: '', summary: '', content: '', evidence_ids: [], status: 'draft' })
const notes = useFieldNotes()
const conclusion = computed(() => notes.value['11']?.trim() || '')
const withConclusion = computed(() => [form.content, '小组手记 · ' + conclusion.value].filter(Boolean).join('\n\n'))
const quoted = computed(() => !!conclusion.value && form.content.includes(conclusion.value))
function quoteConclusion() {
  if (conclusion.value && !quoted.value && withConclusion.value.length <= 30000) form.content = withConclusion.value
}
const baseline = ref(JSON.stringify(form))
const dirty = computed(() => JSON.stringify(form) !== baseline.value)
useGuideDraft('/outcomes', () => ({ label: '当前成果', saved: !dirty.value, data: { ...form, content: form.content.slice(0, 6000) } }))
const confirmLeave = useUnsaved(dirty)
const current = computed(() => store.artifacts.find((item) => item.id === selectedId.value))
const cited = computed(() => store.board.filter((item) => item.theme_id === form.theme_id))
const removedCitations = computed(() => form.evidence_ids.filter((id) => !cited.value.some((item) => item.id === id)))
// 只提示下一个需要补齐的项目。
const blocker = computed(() => {
  if (!form.title.trim()) return '先填写成果标题，才能保存草稿。'
  if (removedCitations.value.length) return ''
  if (!form.content.trim()) return '归档前，请在正文里写清你的发现和依据。'
  if (cited.value.length && !form.evidence_ids.length) return '请勾选至少一条论证板证据，再点「保存并归档」。'
  return ''
})

async function loadDetails(id: string) {
  detailsLoading.value = true
  detailsError.value = ''
  try {
    const result = await Promise.all([request<Artifact[]>(`/artifacts/${id}/versions`), request<Attachment[]>(`/artifacts/${id}/attachments`)])
    if (selectedId.value === id) [revisions.value, attachments.value] = result
  } catch (cause) { if (selectedId.value === id) detailsError.value = failureMessage(cause, '未能读取附件和修订记录。') }
  finally { if (selectedId.value === id) detailsLoading.value = false }
}
function load(item?: Artifact) {
  selectedId.value = item?.id || ''
  saveError.value = ''
  Object.assign(form, { theme_id: item?.theme_id || 'cryptomeria', title: item?.title || '', summary: item?.summary || '', content: item?.content || '', evidence_ids: [...(item?.evidence_ids || [])], status: item?.status || 'draft' })
  baseline.value = JSON.stringify(form)
  appliedTemplate.value = ''
  revisions.value = []; attachments.value = []; detailsError.value = ''; detailsLoading.value = false
  if (item) void loadDetails(item.id)
}
function select(item?: Artifact) {
  const id = item?.id || 'new'
  if (route.query.artifact === id) { if (confirmLeave()) load(item); return }
  router.replace({ query: { ...route.query, artifact: id } })
}
onBeforeActivityUpdate((to, from) => to.query.artifact === from.query.artifact || confirmLeave())
watch(() => route.query.artifact, id => {
  if (id === selectedId.value) return
  load(id === 'new' ? undefined : store.artifacts.find(item => item.id === id) || store.artifacts.find(item => item.status === 'draft') || store.artifacts[0])
}, { immediate: true })
function applyTemplate(id: string) {
  const template = outcomeTemplates.find((item) => item.id === id)
  if (!template) return
  if (form.content.trim() && !window.confirm('使用这份提纲会替换现在的正文。确定替换吗？')) return
  appliedTemplate.value = template.id
  form.content = template.content
}
async function save(status: 'draft' | 'archived') {
  saving.value = true
  saveError.value = ''
  const values = { ...form, evidence_ids: [...form.evidence_ids], status }
  try {
    const result = await store.saveArtifact(values, selectedId.value || undefined)
    selectedId.value = result.id
    form.status = status
    baseline.value = JSON.stringify(values)
    await router.replace({ query: { ...route.query, artifact: result.id } })
    await loadDetails(result.id)
    notify(status === 'archived' ? '个人成果已归档，可在「修订记录」中回看。' : '成果草稿已保存。')
  } catch (cause) { saveError.value = reportError(cause, '研究成果未保存。') }
  finally { saving.value = false }
}
async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || !selectedId.value) return
  if (file.size > 10 * 1024 * 1024) { notify('单个附件不能超过 10 MB。请压缩文件或换一个附件。', true); input.value = ''; return }
  uploading.value = true
  const id = selectedId.value
  try {
    const body = new FormData(); body.append('file', file)
    await request(`/artifacts/${id}/attachments`, { method: 'POST', body })
    if (selectedId.value === id) await loadDetails(id)
    notify('附件已添加到这份研究成果。')
  } catch (cause) { reportError(cause, '附件未添加，请重新选择文件后再试。') }
  finally { uploading.value = false; input.value = '' }
}
</script>

<template>
  <div class="page-heading"><div><StudyHeading><span class="step-number">04</span> 成果交流</StudyHeading><p>选出与判断有关的证据，写一份倡议书、研究总结或调查报告。</p></div><button class="button secondary" @click="preview?.showModal()"><Eye :size="16"/>预览作品</button></div>

  <div class="outcomes-layout">
    <section class="outcome-editor"><div class="section-heading"><div><h2>{{ current ? '完善研究成果' : '新的研究成果' }}</h2></div><div class="editor-status"><span v-if="dirty" class="status-tag amber">未保存</span><span v-else-if="current" class="status-tag green"><Check :size="13" />第 {{ current.version }} 版已保存</span><button class="icon-button" title="新建成果" aria-label="新建成果" :disabled="saving || uploading" @click="select()"><FilePlus2 :size="20" /></button></div></div>
      <form @submit.prevent="save('draft')"><fieldset :disabled="saving"><label class="field-label" for="outcome-title">成果标题<span class="required-mark"> *</span></label><input id="outcome-title" v-model="form.title" required maxlength="120" :placeholder="activeTemplate?.titleHint || '为你的研究拟一个明确的标题'" /><label class="field-label" for="outcome-summary">核心观点</label><textarea id="outcome-summary" v-model="form.summary" rows="2" maxlength="500" :placeholder="activeTemplate?.summaryHint || '你目前的主要判断是什么？'" /><div class="section-heading template-heading"><h3>选择成果类型</h3><span class="muted small">选一种，填入相应的写作提纲</span></div><div class="template-actions"><button v-for="template in outcomeTemplates" :key="template.id" type="button" class="button secondary compact" :title="template.summaryHint" :disabled="saving" @click="applyTemplate(template.id)">{{ template.label }}</button></div>
        <details v-if="conclusion" class="field-citation">
          <summary>从小组手记摘录结论</summary>
          <p>{{ conclusion }}</p>
          <button type="button" :disabled="quoted || withConclusion.length > 30000" @click="quoteConclusion">
            {{ quoted ? '正文已包含这段结论' : withConclusion.length > 30000 ? '篇幅不足，请摘录关键一句' : '追加到正文末尾' }}
          </button>
          <small>摘录可在正文里修改。引用论证板上的照片和分析，请在下方勾选。</small>
        </details>
        <label class="field-label" for="outcome-content">研究正文</label><textarea id="outcome-content" v-model="form.content" class="outcome-content" rows="12" maxlength="30000" placeholder="研究问题&#10;&#10;观察与证据&#10;&#10;解释与论证&#10;&#10;局限及进一步调查" />
        <div class="section-heading evidence-heading"><h3>引用论证板证据</h3><StudyLink to="/inquiry?tab=board" class="text-link small">回看论证板<ArrowRight :size="14" /></StudyLink></div><div v-if="!cited.length && !removedCitations.length" class="inline-empty"><FileText :size="20" /><span>可以先保存草稿。归档前，请到「专题探究」分析一张照片，把证据加入论证板。</span></div><label v-for="item in cited" :key="item.id" class="evidence-choice"><input v-model="form.evidence_ids" type="checkbox" :value="item.id" /><span><strong>{{ store.resource(item.favorite_id).title }}</strong><small>{{ item.observed }}</small></span></label><p v-if="removedCitations.length" class="validation-note">有证据已移出论证板。请取消勾选，或到证据工作台重新加入后再保存。</p>
        <label v-for="id in removedCitations" :key="id" class="evidence-choice"><input v-model="form.evidence_ids" type="checkbox" :value="id" /><span><strong>{{ store.resource(id)?.title || '原先引用的证据' }}</strong><small>已移出论证板</small></span></label>
      </fieldset><div class="form-actions outcome-actions"><button type="submit" class="button secondary" :disabled="saving || !form.title.trim()"><Save :size="16" />保存草稿</button><button type="button" class="button" :class="form.status === 'archived' && !dirty ? 'secondary' : 'primary'" :disabled="saving || !form.title.trim() || !form.content.trim() || !form.evidence_ids.length" @click="save('archived')"><Archive :size="16" />保存并归档</button><StudyLink v-if="form.status === 'archived' && !dirty" to="/feedback#reflection-text" class="button primary">进入学习反思<ArrowRight :size="16" /></StudyLink><a v-if="current" :href="`/api/v1/artifacts/${current.id}/export`" class="button subtle" download><Download :size="16" />导出已保存版本</a></div><p v-if="saveError" class="form-error" role="alert">{{ saveError }} 写下的内容还在，请留在本页重试。</p><p v-if="blocker" class="action-hint">{{ blocker }}</p><p class="save-caption">{{ current ? `上次保存 ${formatDate(current.updated_at)} · ${current.status === 'archived' ? '已归档' : '草稿'}` : '尚未保存' }}</p></form>
    </section>
    <aside class="outcome-shelf" aria-label="成果档案">
      <details class="outcome-list"><summary>已保存的研究成果 · {{ store.artifacts.length }} 份</summary><button v-for="item in store.artifacts" :key="item.id" class="outcome-list-item" :class="{ active: item.id === selectedId }" :disabled="saving || uploading" @click="select(item)"><FileText :size="19" /><span><strong>{{ item.title }}</strong><small>{{ item.status === 'archived' ? '个人归档' : '草稿' }} · 第 {{ item.version }} 版 · {{ formatDate(item.updated_at) }}</small></span></button><div v-if="!store.artifacts.length" class="list-empty"><FileText :size="27" /><p>还没有保存的成果</p></div></details>
      <div v-if="current" class="outcome-extra"><section><div class="section-heading"><h3><Paperclip :size="17" />成果附件</h3><button class="text-link" :disabled="uploading" @click="fileInput?.click()"><Upload :size="15" />{{ uploading ? '上传中…' : '添加附件' }}</button><input ref="fileInput" type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.md,.txt,.docx,.pptx" @change="upload" /></div><p v-if="detailsLoading" class="muted small">正在读取附件和修订记录…</p><p v-if="detailsError" class="validation-note">{{ detailsError }}<button class="text-link" @click="loadDetails(selectedId)">重试</button></p><p class="muted small">每个文件不超过 10 MB，可添加 PDF、PNG、JPG、WebP、Markdown、TXT、DOCX 或 PPTX。</p><a v-for="item in attachments" :key="item.id" :href="`/api/v1/attachments/${item.id}`" class="attachment-row" download><Paperclip :size="15" /><span>{{ item.filename }}</span><small>{{ Math.max(1, Math.round(item.size / 1024)) }} KB</small><Download :size="15" /></a></section><section><div class="section-heading"><h3><History :size="17" />修订记录</h3><span class="muted small">{{ revisions.length }} 个已保存版本</span></div><details v-for="item in revisions" :key="item.version" class="revision-row"><summary><strong>第 {{ item.version }} 版</strong><span>{{ item.title }}</span><time>{{ formatDate(item.updated_at) }}</time></summary><div class="revision-content"><p>{{ item.summary }}</p><p>{{ item.content || '该版本尚未填写正文。' }}</p><span class="muted small">{{ item.status === 'archived' ? '个人归档' : '草稿' }} · {{ item.evidence_ids.length }} 条证据引用</span></div></details></section></div>
    </aside>
  </div>
  <dialog ref="preview" class="standard-dialog outcome-preview" aria-labelledby="preview-title" @click="($event.target === preview) && preview?.close()"><div class="dialog-toolbar"><span class="tiny-label">{{ current?.status === 'archived' && !dirty ? '已归档' : '草稿预览' }}</span><button class="icon-button" aria-label="关闭作品预览" @click="preview?.close()"><X :size="20"/></button></div><span class="status-tag green">柳杉衰退专题</span><h1 id="preview-title">{{ form.title || '尚未命名的研究成果' }}</h1><p class="preview-summary">{{ form.summary || '尚未填写核心观点。' }}</p><div class="preview-content">{{ form.content || '在编辑区写下研究问题、观察与证据、解释与论证、局限及进一步调查。' }}</div><section><h2>引用的证据</h2><article v-for="item in cited.filter(e => form.evidence_ids.includes(e.id))" :key="item.id" class="preview-evidence"><img :src="store.resource(item.favorite_id).thumbnail" alt=""/><div><h3>{{ store.resource(item.favorite_id).title }}</h3><p>{{ item.observed }}</p><small>{{ photoCredit(store.resource(item.favorite_id).source) }}</small></div></article><p v-if="removedCitations.length" class="source-line">有证据已移出论证板。请核对引用后再保存。</p><p v-else-if="!form.evidence_ids.length" class="source-line">回到编辑页，勾选与正文有关的证据。</p></section><p class="source-line">{{ dirty ? '这里显示的是尚未保存的修改。' : current ? '这里显示的是上次保存的内容。' : '这份成果尚未保存。' }}</p></dialog>
</template>
