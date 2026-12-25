<script setup lang="ts">
import { computed, ref } from 'vue'
import BeltSlope from './BeltSlope.vue'
import FieldInstrument from './FieldInstrument.vue'
import { topicDrafts } from '../curriculum'
import FieldJournal from './FieldJournal.vue'
import CedarObservation from './CedarObservation.vue'
import { localProducts, type StoryScene } from '../course/chapters'
import fieldbook from '../../../backend/app/fieldbook.json'

const props = defineProps<{ scene: StoryScene; notes: Record<string, string> }>()
const emit = defineEmits<{ record: [code: string, text: string] }>()
const observation=ref('')
const cards: Record<string, [string, string][]> = {
  '01': [['浙江省','西天目山位于浙江西北部。'],['杭州临安','在临安辨认东西天目的位置关系。'],['仙人顶','对照仙人顶照片，沿山脊线辨认两侧沟谷。']],
  '02': localProducts.map(item => [item.name, item.description]),
  '03': [['看树干','沿石阶观察两侧树干，再用下方识别练习比对树形和叶片。'],['读栽杉故事','相传古道旁部分柳杉由寺中僧人栽植。栽树和持续护林都可能改变今天的林相。']],
  '04': [['山下 · 禅源寺','从寺院沿古道上山，留意石阶与山势的关系。'],['山上 · 开山老殿','对照古道与老殿的位置，思考人们怎样沿山路往来。留意哪些路段沿山脊延伸。']],
  '06': [['低洼积水地','排水困难，根部长时间积水，不适宜。'],['湿润缓坡','土层疏松、排水良好，有一定光照，是三个教学示例中较合适的坡地。'],['干燥迎风坡','风大、土层薄，保水条件较差。']],
  '07': [['历史影像','观察 2010 年照片中树干和枝冠的形态。'],['团队记录','用围栏和标牌作尺度参照，比较两张照片的视角。单株记录不能说明整片柳杉林的变化。']],
  '08': [['看树冠','记录树冠是否稀疏。比较时要留意季节和拍摄角度。'],['查枝干','记录照片可见的裸露、裂隙或凹洞。仅凭外观不能确定病因。'],['读土样','比较土样时，先核对采样地点、时间和土层深度。一次测得的 pH 值不能说明土壤在逐年变酸。']],
  '10': [['基部萌蘖','从老树基部长出新枝，可逐渐形成新干，与原株相连。'],['种子更新','种子萌发形成幼苗。要判断种群能否延续，还需调查幼苗存活和更新条件。']],
}
const titles: Record<string,string> = {'01':'由省域走近山峰','02':'翻阅临安物产图鉴','03':'沿石阶观察杉林','04':'从山门走向老殿','05A':'山地剖面 · 植被重建','06':'替茶树选一面坡','07':'对读老大树王影像','08':'辨认证据与待查线索','09':'揭开林缘的土层','10':'辨别两种更新方式','11':'合卷 · 小组科考手记'}
const subjectByScene: Record<string,string> = {'06':'tea','09':'bamboo','10':'relict'}
const subject = computed(() => topicDrafts[subjectByScene[props.scene.code] || ''])
const fieldDraft = ref(props.notes['topic-'+props.scene.code] || '')
const entries = computed(() => cards[props.scene.code] || [])
const reading = computed(() => fieldbook.find(card => card.scenes.includes(props.scene.code)))

</script>

<template>
  <section v-if="titles[scene.code]" class="field-scroll">
    <CedarObservation v-if="scene.code==='08'" :saved="notes['tour-08']" @record="emit('record', 'tour-08', $event)" />
    <header class="field-heading"><span>场景 {{ scene.code }}</span><h4>{{ titles[scene.code] }}</h4></header>
    <BeltSlope v-if="scene.code==='05A'" @record="observation=$event"/>
    <FieldInstrument v-else-if="scene.code!=='11'" :scene="scene" :entries="entries" @observe="observation=$event"/>
    <FieldJournal v-else :notes="notes" @record="emit('record', '11', $event)" />
    <div v-if="scene.code!=='11'" class="field-note-strip">
      <div><strong>观察手记</strong><p aria-live="polite">{{ observation || notes[scene.code] || '完成上方观察后，可在这里留下一条记录。' }}</p></div>
      <button :disabled="!observation || notes[scene.code]===observation" @click="emit('record',scene.code,observation)">{{ notes[scene.code]===observation ? '已记入手记' : '记入手记' }}</button>
    </div>
    <details v-if="reading" class="topic-leaf fieldbook-reading">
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
.fieldbook-text { max-width: 60em; padding: 0 clamp(1rem, 3vw, 2.5rem) 1.25rem; line-height: 1.85; }
.fieldbook-text small { color: var(--muted, #c8c8ac); }
</style>
