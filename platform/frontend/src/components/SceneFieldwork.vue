<script setup lang="ts">
import { computed, ref } from 'vue'
import { Mail, Leaf } from 'lucide-vue-next'
import { letters, useMail } from '../course/mountainMail'
import MountainMail from './MountainMail.vue'
import BeltSlope from './BeltSlope.vue'
import FieldInstrument from './FieldInstrument.vue'
import { topicDrafts } from '../curriculum'
import FieldJournal from './FieldJournal.vue'
import CedarObservation from './CedarObservation.vue'
import type { StoryScene } from '../course/chapters'
import fieldbook from '../../../backend/app/fieldbook.json'

const props = defineProps<{ scene: StoryScene; notes: Record<string, string> }>()
const emit = defineEmits<{ record: [code: string, text: string] }>()
const observation=ref('')
const mail = useMail()
const atDesk = computed(() => props.scene.code === '02')
const mailView = computed(() => atDesk.value && mail.value.open)
const traveling = computed(() => mail.value.open && mail.value.selected === props.scene.code
  ? letters.find(l => l.code === props.scene.code)
  : undefined)
const titles: Record<string,string> = {'01':'由省域走近山峰','02':'临安山货簿','03':'沿石阶观察杉林','04':'从山门走向老殿','05A':'山地剖面 · 植被重建','06':'替茶树选一面坡','07':'对读老大树王影像','08':'树冠变稀，土壤能解释吗？','09':'揭开林缘的土层','10':'辨别两种更新方式','11':'合卷 · 小组科考手记'}
const subjectByScene: Record<string,string> = {'06':'tea','09':'bamboo','10':'relict'}
const subject = computed(() => topicDrafts[subjectByScene[props.scene.code] || ''])
const fieldDraft = ref(props.notes['topic-'+props.scene.code] || '')
const reading = computed(() => fieldbook.find(card => card.scenes.includes(props.scene.code)))

</script>

<template>
  <section v-if="titles[scene.code]" class="field-scroll">
    <CedarObservation v-if="scene.code==='08'" :saved="notes['tour-08']" @record="emit('record', 'tour-08', $event)" />
    <header class="field-heading"><span>场景 {{ scene.code }}</span><h4>{{ mailView ? '山家来信' : titles[scene.code] }}</h4>
      <button v-if="atDesk" type="button" class="mail-toggle" :aria-pressed="mailView" @click="mail.open = !mail.open">
        <Leaf v-if="mailView" :size="18"/><Mail v-else :size="18"/> {{ mailView ? '回山货桌' : '拆开山家来信' }}
      </button>
    </header>
    <aside v-if="traveling" class="post-trail">
      <Mail :size="20"/><div><strong>{{ traveling.sender }}想知道</strong>　{{ traveling.question }}<p>{{ traveling.look }}</p></div>
    </aside>
    <MountainMail v-if="mailView" />
    <BeltSlope v-if="scene.code==='05A'" @record="observation=$event"/>
    <FieldInstrument v-else-if="scene.code!=='11' && !mailView" :scene="scene" :notes="notes" @observe="observation=$event"/>
    <FieldJournal v-else-if="scene.code==='11'" :notes="notes" @record="emit('record', '11', $event)" />
    <div v-if="scene.code!=='11' && !mailView" class="field-note-strip">
      <div><strong>观察手记</strong><p aria-live="polite">{{ observation || notes[scene.code] || '完成上方观察后，可在这里留下一条记录。' }}</p></div>
      <button :disabled="!observation || notes[scene.code]===observation" @click="emit('record',scene.code,observation)">{{ notes[scene.code]===observation ? '已记入手记' : '记入手记' }}</button>
    </div>
    <a v-if="traveling && notes[scene.code]" class="back-to-post" href="#experience-02">带着手记回山下，给{{ traveling.sender }}回信 ↗</a>
    <details v-if="reading && !mailView" class="topic-leaf fieldbook-reading">
      <summary>{{ reading.title }}</summary>
      <div class="fieldbook-text"><p>{{ reading.answer }}</p><small>{{ reading.sources.join('、') }}</small></div>
    </details>
    <details v-if="subject" class="topic-leaf">
      <summary>{{ subject.product }}</summary>
      <div class="topic-work"><div><ol><li v-for="question in subject.questions" :key="question">{{ question }}</li></ol>
      <p>可用来检验判断的资料：{{ subject.needs }}。</p></div><div>
      <label>我的判断和证据<textarea v-model="fieldDraft" rows="3"></textarea></label>
      <button :disabled="!fieldDraft.trim() || fieldDraft.trim()===notes['topic-'+scene.code]" @click="emit('record','topic-'+scene.code,fieldDraft.trim())">收录专题草记</button></div></div>
    </details>
  </section>
</template>

<style scoped>
.mail-toggle,.post-trail,.back-to-post {display:flex;align-items:center;gap:10px;color:#17503a;font:18px/1.6 var(--kai)}
.mail-toggle {margin-left:auto;border:1px solid #8c9e82;border-radius:3px;padding:7px 14px;background:#fffcf0;min-height:44px}
.field-heading .mail-toggle:hover {background:#e3ecd9;color:#164630}
.post-trail {background:#f9f4e1;border-left:3px solid #995834;padding:14px 18px;margin-bottom:18px}
.post-trail strong {color:#814828}
.post-trail p {font-size:16px}
.back-to-post {min-height:52px;text-decoration:underline;text-underline-offset:4px}
@media(max-width:600px){
  .field-heading:has(.mail-toggle) {align-items:center;gap:7px}
  .field-heading:has(.mail-toggle)>span {display:none}
  .mail-toggle {font-size:16px;padding-inline:7px;gap:4px}
}
@media(max-width:373px){.field-heading .mail-toggle {font-size:14px}.mail-toggle svg{display:none}}

.fieldbook-text { max-width: 60em; padding: 0 clamp(1rem, 3vw, 2.5rem) 1.25rem; line-height: 1.85; }
.fieldbook-text small { color: var(--muted, #c8c8ac); }
</style>
