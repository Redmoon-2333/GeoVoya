<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ArrowUpRight, Download, Feather } from 'lucide-vue-next'
import { entriesAt } from '../course/fieldNotes'
import { storyScenes } from '../course/chapters'
import { downloadText } from '../curriculum'

const props = defineProps<{ notes: Record<string, string> }>()
const emit = defineEmits<{ record: [text: string] }>()
const topics = [
  { name: '云雾茶', code: '06' }, { name: '柳杉', code: '08' },
  { name: '毛竹', code: '09' }, { name: '孑遗植物', code: '10' },
]
const saved = props.notes['11'] || ''
const initialTopic = topics.find(topic => saved.startsWith(topic.name + ' · '))
const group = ref(initialTopic || topics[0]!)
const reflection = ref(initialTopic ? saved.slice(initialTopic.name.length + 3) : saved)
const draft = computed(() => group.value.name + ' · ' + reflection.value.trim())
const writing = ref<HTMLTextAreaElement>()
const entries = computed(() => storyScenes
  .filter(scene => scene.code !== '11')
  .map(scene => ({ ...scene, list: entriesAt(props.notes, scene.code) }))
  .filter(scene => scene.list.length))

// 保留引用时的原话，重访样地再改手记时，旧结论不会跟着变化。
function cite(code: string, label: string, text: string, use: '依据' | '疑点') {
  const quote = '〔' + code + ' · ' + label + '〕' + text
  if (reflection.value.includes(quote)) return
  reflection.value = [reflection.value.trimEnd(), use + ' ' + quote].filter(Boolean).join('\n') + '\n'
  nextTick(() => {
    const field = writing.value
    if (!field) return
    field.focus({ preventScroll: true })
    field.setSelectionRange(field.value.length, field.value.length)
    field.scrollTop = field.scrollHeight
    field.scrollIntoView({ block: 'nearest' })
  })
}
function exportJournal() {
  const rows = storyScenes.flatMap(scene => entriesAt(props.notes, scene.code).map(item =>
    scene.title + ' · ' + (item.key === scene.code ? '' : item.label + ' · ') + item.text))
  downloadText('天目山科考手记.md', rows.join('\n\n'))
}
</script>

<template>
  <div class="field-journal">
    <section class="journal-leaf evidence-leaf" aria-labelledby="journal-evidence">
      <header>
        <h5 id="journal-evidence">沿途证据</h5>
        <span>{{ entries.length }} 处记录</span>
      </header>
      <ol v-if="entries.length" class="evidence-list">
        <li v-for="s in entries" :key="s.code">
          <a :href="'#experience-' + s.code"><span>{{ s.code }}</span> {{ s.title }} <ArrowUpRight :size="14"/></a>
          <div v-for="item in s.list" :key="item.key" class="evidence-clip">
            <p><b>{{ item.label }}</b> {{ item.text }}</p>
            <span v-if="reflection.includes('〔'+s.code+' · '+item.label+'〕'+item.text)">已摘入结论</span>
            <div v-else role="group" :aria-label="s.title + item.label">
              <button type="button" @click="cite(s.code,item.label,item.text,'依据')">用作依据</button>
              <button type="button" @click="cite(s.code,item.label,item.text,'疑点')">列为疑点</button>
            </div>
          </div>
        </li>
      </ol>
      <p v-else class="empty-observations">从一处观察开始。回到专题，选择「记入手记」，就能把发现带回这里。</p>
      <details class="journal-route">
        <summary>回看山行足迹</summary>
        <nav aria-label="我的山行足迹">
          <a v-for="s in storyScenes" :key="s.code" :href="s.code === '00' ? '#story-departure' : '#experience-'+s.code">
            <span>{{ s.code }}</span> {{ s.title }}
          </a>
        </nav>
      </details>
    </section>
    <section class="journal-leaf writing-leaf" aria-labelledby="journal-conclusion">
      <header><h5 id="journal-conclusion">小组结论</h5><Feather :size="21" aria-hidden="true"/></header>
      <fieldset class="journal-topics">
        <legend>小组专题</legend>
        <label v-for="topic in topics" :key="topic.code">
          <input v-model="group" type="radio" name="journal-topic" :value="topic">
          <span>{{ topic.name }}</span>
        </label>
      </fieldset>
      <a class="revisit" :href="'#experience-'+group.code">回到该专题 <ArrowUpRight :size="14"/></a>
      <p class="journal-prompt" v-if="entries.length">哪条记录支持你们的解释？哪一条值得再查？把它摘进结论，写下理由。</p>
      <label class="writing-area">小组结论与证据
        <textarea ref="writing" v-model="reflection" rows="6" placeholder="根据哪项观察，你们怎样解释？还缺什么证据？"></textarea>
      </label>
      <div class="journal-actions">
        <button type="button" :disabled="!reflection.trim() || draft === notes['11']" @click="emit('record', draft)">
          {{ draft === notes['11'] ? '已收录结论' : '收录小组结论' }}
        </button>
        <button v-if="entries.length || notes['11']" class="journal-export" type="button" @click="exportJournal">
          <Download :size="15"/> 导出手记供小组交流
        </button>
      </div>
      <p v-if="notes['11'] && notes['11'] !== draft" class="saved-conclusion">已收录：{{ notes['11'] }}</p>
    </section>
  </div>
</template>

<style scoped>
.evidence-clip {margin:8px 0 12px;white-space:pre-wrap;overflow-wrap:anywhere}
.evidence-clip b,.evidence-clip span {font-weight:400;color:#80522a;font-size:15px}
.evidence-clip button {border-bottom:1px solid #bfb292;margin:4px 16px 0 0;padding:5px 0;font:16px/1.6 var(--kai);min-height:40px;color:var(--accent)}
.evidence-clip button:hover {border-color:currentColor}
.evidence-clip button+button {color:#855521}
.field-journal p.journal-prompt {margin:4px 0 18px;color:#415544}
.field-journal .saved-conclusion {margin-top:14px;white-space:pre-wrap}
.writing-leaf textarea {scroll-margin-bottom:30px}
.field-journal {
  display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);
  background:#efe6cf;color:#293d31;border-block:3px double #a99169;
  box-shadow:0 5px 18px #09160e18;font-family:var(--kai);
}
.journal-leaf {min-width:0;padding:clamp(22px,3vw,46px)}
.evidence-leaf {background:linear-gradient(90deg,#f6f1df,#fcf9ed 93%,#e3dac0);border-inline-end:1px solid #b5a282}
.writing-leaf {background:linear-gradient(90deg,#e4dbc5,#fcf9ef 4%,#f9f5e9)}
.journal-leaf header {display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #baab8d;padding-bottom:14px;margin-bottom:18px;color:#5e5946}
.journal-leaf h5 {margin:0;color:#2f493b;font:400 clamp(25px,2.15vw,38px)/1.2 var(--brush)}
.journal-leaf header span,.journal-topics legend,.writing-area,.field-journal .journal-route summary {font-size:15px}
.evidence-list {list-style:none;padding:0;margin:0}
.evidence-list li {border-bottom:1px solid #c2b497;padding:12px 0}
.evidence-list li:first-child {padding-top:0}
.field-journal .evidence-list a,.field-journal .journal-route a,.field-journal .revisit {color:#2c4b38;text-decoration:none}
.field-journal a:hover {text-decoration:underline}
.evidence-list a span,.journal-route a span {color:#895a35;font-variant-numeric:tabular-nums}
.evidence-list a {font-size:19px}
.field-journal p {font:16px/1.75 var(--kai);overflow-wrap:anywhere}
.field-journal .empty-observations {margin:1.5rem 0}
.journal-route {margin-top:20px}
.journal-route summary {cursor:pointer;min-height:44px;padding:10px 0;color:#536047}
.journal-route nav {display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:2px 10px}
.journal-route a {padding-block:8px;font-size:15px}
.journal-topics {display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;border:0}
.journal-topics legend {padding:0 0 6px}
.journal-topics label {position:relative;cursor:pointer;margin:0}
.journal-topics input {position:absolute;opacity:0;inset:0;width:100%;height:100%;cursor:pointer}
.journal-topics span {display:block;padding:6px 10px;border:1px solid #b5a381}
.journal-topics input:checked + span {border-color:#425840;color:#faf0da;background:#425840}
.journal-topics input:focus-visible + span {outline:2px solid #a45432;outline-offset:2px}
.field-journal .revisit {display:inline-flex;align-items:center;gap:4px;min-height:40px}
.field-journal .writing-area textarea {resize:vertical;max-width:100%;margin-top:6px;padding:6px 8px;border:0;border-block:1px solid #a29374;border-radius:0;color:#283c30;font:16px/32px var(--kai);background:repeating-linear-gradient(transparent 0 31px,#cbbb9f 31px 32px) 0 6px/100% 32px}
.journal-actions {display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:12px}
.field-journal .journal-actions button {display:inline-flex;align-items:center;gap:6px;background:#344e3b;color:#fff4d8;border:1px solid #344e3b;padding:8px 14px}
.field-journal .journal-actions .journal-export {background:transparent;border-color:transparent;color:#314936}
.field-journal .journal-actions button:disabled {opacity:.6}
@media(max-width:800px){
  .field-journal {grid-template-columns:1fr}
  .evidence-leaf {border-inline-end:0;border-bottom:1px solid #b5a282}
}
</style>
