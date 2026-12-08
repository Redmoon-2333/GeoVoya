<script setup lang="ts">
import { computed, ref } from 'vue'
import BeltSlope from './BeltSlope.vue'
import FieldInstrument from './FieldInstrument.vue'
import { topicDrafts, downloadText } from '../curriculum'
import { storyScenes, type StoryScene } from '../course/chapters'

const props = defineProps<{ scene: StoryScene; notes: Record<string, string> }>()
const emit = defineEmits<{ record: [code: string, text: string] }>()
const observation=ref('')
const stationSide=ref<'left'|'right'>('left')
function inspectStation(i:number){ if(stationSide.value==='left'){if(right.value===i)right.value=left.value;left.value=i}else{if(left.value===i)left.value=right.value;right.value=i} }

const group = ref('云雾茶')
const reflection = ref('')
const stations = [
  { h: 300, t: 18.52, rh: 87.09 }, { h: 600, t: 17.14, rh: 91.26 },
  { h: 900, t: 15.80, rh: 87.61 }, { h: 1200, t: 14.58, rh: 89.88 },
  { h: 1500, t: 13.15, rh: 87.03 },
]
const left = ref(0), right = ref(4)
const cards: Record<string, [string, string][]> = {
  '01': [['浙江省','西天目山位于浙江西北部。'],['杭州临安','在临安辨认东西天目的位置关系。'],['仙人顶','对照仙人顶照片，沿山脊线辨认两侧沟谷。']],
  '02': [['天目青顶','茶树的嫩芽、嫩叶用于制茶。'],['石笋干','采收竹的幼嫩竹笋，加工成笋干。'],['山核桃','食用部分主要是种仁。'],['白果','银杏的种子，外层肉质部分去除后可见硬壳。'],['药枣','山茱萸的成熟果肉可作药材。'],['猕猴桃','采收猕猴桃藤本植物的果实。']],
  '03': [['看树干','沿石阶观察两侧树干，再用下方识别练习比对树形和叶片。'],['读栽杉故事','相传古道旁部分柳杉由寺中僧人栽植。栽树和持续护林都可能改变今天的林相。']],
  '04': [['山下 · 禅源寺','从寺院沿古道上山，留意石阶与山势的关系。'],['山上 · 开山老殿','对照古道与老殿的位置，思考人们怎样沿山路往来。匾额与游记原文待核。']],
  '06': [['低洼积水地','排水困难，根部长时间积水，不适宜。'],['湿润缓坡','土层疏松、排水良好，有一定光照，是三个教学示例中较合适的坡地。'],['干燥迎风坡','风大、土层薄，保水条件较差。']],
  '07': [['历史影像','观察 2010 年照片中树干和枝冠的形态。'],['团队记录','用围栏和标牌作尺度参照，比较两张照片的视角。单株记录不能说明整片柳杉林的变化。']],
  '08': [['看树冠','记录树冠是否稀疏。比较时要留意季节和拍摄角度。'],['查枝干','记录照片可见的裸露、裂隙或凹洞。仅凭外观不能确定病因。'],['读土样','判断酸化需要带采样地点、时间和方法的 pH 记录。把缺少的数据记作待查证据。']],
  '10': [['基部萌蘖','从老树基部长出新枝，可逐渐形成新干，与原株相连。'],['种子更新','种子萌发形成幼苗。要判断种群能否延续，还需调查幼苗存活和更新条件。']],
}
const titles: Record<string,string> = {'01':'由省域走近山峰','02':'翻阅临安物产图鉴','03':'沿石阶观察杉林','04':'从山门走向老殿','05A':'山地剖面 · 植被重建','05':'任选两站，比一比山间寒暖','06':'替茶树选一面坡','07':'对读老大树王影像','08':'辨认证据与待查线索','09':'揭开林缘的土层','10':'辨别两种更新方式','11':'合卷 · 小组科考手记'}
const subjectByScene: Record<string,string> = {'06':'tea','09':'bamboo','10':'relict'}
const subject = computed(() => topicDrafts[subjectByScene[props.scene.code] || ''])
const fieldDraft = ref(props.notes['topic-'+props.scene.code] || '')
function exportJournal() {
  const rows = storyScenes.flatMap(s => [props.notes[s.code], props.notes['topic-'+s.code]].filter(Boolean).map(text => s.title+' · '+text))
  downloadText('天目山科考手记.md', rows.join('\n\n'))
}
const entries = computed(() => cards[props.scene.code] || [])

const recordText = computed(() => {
  if (props.scene.code === '05') return [stations[left.value]!, stations[right.value]!].map(s => s.h+' m：'+s.t+' ℃，'+s.rh+'% RH').join('；')
  return observation.value
})
const topicScene: Record<string,string> = {'云雾茶':'06','柳杉':'08','毛竹':'09','孑遗植物':'10'}
</script>

<template>
  <section v-if="titles[scene.code]" class="field-scroll">
    <h4>{{ titles[scene.code] }}</h4>
    <BeltSlope v-if="scene.code==='05A'" @record="observation=$event"/>
    <FieldInstrument v-else-if="!['05','11'].includes(scene.code)" :scene="scene" :entries="entries" @observe="observation=$event"/>
    <template v-else-if="scene.code==='05'">
      <label>点选剖面样点，设置<select aria-label="剖面选择目标" v-model="stationSide"><option value="left">观察站位置</option><option value="right">对照站位置</option></select></label>
      <svg class="transect" viewBox="0 0 400 135" aria-label="实测站海拔剖面示意"><path d="M20 113L110 91 200 68 290 45 380 22V135H20Z" fill="#a0b791"/><g v-for="(st,i) in stations" :key="st.h" role="button" tabindex="0" :aria-label="st.h+' 米样点'" @click="inspectStation(i)" @keydown.enter="inspectStation(i)"><circle :cx="20+90*i" :cy="113-23*i" r="13" :fill="i===left || i===right?'#9b5736':'#486855'"/><text :x="22+88*i" :y="92-21*i" text-anchor="middle">{{ st.h }}</text></g></svg>
      <small>单位 m · 横向间距为示意，未表示实际行走距离。</small>
      <div class="station-pair"><div v-for="side in [0,1]" :key="side">
        <label>{{ side ? '对照站' : '观察站' }}
          <select :value="side ? right : left" @change="side ? right=Number(($event.target as HTMLSelectElement).value) : left=Number(($event.target as HTMLSelectElement).value)">
            <option v-for="(s,i) in stations" :key="s.h" :value="i" :disabled="i === (side ? left : right)">{{ s.h }} m</option>
          </select>
        </label>
        <img :src="'/lessons/mountain-weather/assets/site'+stations[side ? right : left]!.h+'.jpg'" :alt="stations[side ? right : left]!.h+' 米站点照片'" loading="lazy">
        <p>均温 {{ stations[side ? right : left]!.t }} ℃<br>平均相对湿度 {{ stations[side ? right : left]!.rh }}%</p>
      </div></div>
      <small>《山间寒暖录》观测期汇总 · 2026.08.21—11.24</small>
    </template>
    <template v-else-if="scene.code==='11'">
      <nav class="route-trace" aria-label="我的山行足迹"><a v-for="s in storyScenes" :key="s.code" :href="'#scene-'+s.code" :class="{ marked:notes[s.code] || notes['topic-'+s.code] }" :title="s.title">{{ s.code }}</a></nav><p v-if="!Object.keys(notes).length">沿途点击「记入手记」，即可在这里回看。</p>
      <ul><li v-for="s in storyScenes.filter(s => notes[s.code] && s.code!=='11')" :key="s.code"><a :href="'#scene-'+s.code">{{ s.title }}</a> · {{ notes[s.code] }}</li></ul>
      <label>小组专题<select v-model="group"><option v-for="(_,name) in topicScene" :key="name">{{ name }}</option></select></label>
      <a :href="'#scene-'+topicScene[group]">回到该专题</a>
      <label>小组结论与证据<textarea v-model="reflection" rows="3" placeholder="根据哪项观察，你们怎样解释？还缺什么证据？"></textarea></label>
      <button :disabled="!reflection.trim()" @click="emit('record','11',group+' · '+reflection.trim())">收录小组结论</button>
      <p v-if="notes['11']">{{ notes['11'] }}</p>
      <p v-for="s in storyScenes.filter(s => notes['topic-'+s.code])" :key="s.code">{{ s.title }} · {{ notes['topic-'+s.code] }}</p>
      <button v-if="Object.keys(notes).length" @click="exportJournal">导出手记供小组交流</button>
    </template>
    <button v-if="scene.code!=='11'" :disabled="!recordText || notes[scene.code]===recordText" @click="emit('record',scene.code,recordText)">{{ notes[scene.code]===recordText ? '已记入手记' : '记入手记' }}</button>
    <details v-if="subject" class="topic-leaf">
      <summary>{{ subject.product }}</summary>
      <ol><li v-for="question in subject.questions" :key="question">{{ question }}</li></ol>
      <p>可用来检验判断的资料：{{ subject.needs }}。</p>
      <label>我的判断和证据<textarea v-model="fieldDraft" rows="3"></textarea></label>
      <button :disabled="!fieldDraft.trim() || fieldDraft.trim()===notes['topic-'+scene.code]" @click="emit('record','topic-'+scene.code,fieldDraft.trim())">收录专题草记</button>
    </details>
  </section>
</template>
