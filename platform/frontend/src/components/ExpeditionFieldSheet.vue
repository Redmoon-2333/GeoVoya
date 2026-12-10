<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { provideActivity, onBeforeActivityUpdate, useActivityRouter, type ActivityId } from '../inlineStudy'
import { geographyState, saveGeographyState } from '../course/geography'
import { bands } from '../curriculum'
import { useFieldworkStore } from '../stores/fieldwork'
import { useUnsaved } from '../useUnsaved'
import { reactToStudy, useGuideDraft } from '../companion'
import { notify, reportError } from '../notice'
import { localState } from '../localState'
import type { PanoramaHotspot } from '../types'
import InlineActivity from './InlineActivity.vue'
import ObservationForm from './ObservationForm.vue'
import EvidenceWorkbench from './EvidenceWorkbench.vue'
import OutcomesPage from '../pages/OutcomesPage.vue'
import FeedbackPage from '../pages/FeedbackPage.vue'

const LocalPanorama = defineAsyncComponent(() => import('./LocalPanorama.vue'))
const props = defineProps<{ activity: ActivityId; desk: 'observation' | 'section' | 'evidence' | 'letter' | 'reflection' | 'reference'; band: number }>()
const emit = defineEmits<{ band: [index: number] }>()
const { study, scope } = provideActivity(props.activity)
const route = scope.route
const router = useActivityRouter()
const store = useFieldworkStore()
const node = computed(() => store.nodes.find(item => item.id === route.query.node) ?? store.nodes.find(item => item.id === store.lastNode) ?? store.nodes[0])
const resource = computed(() => node.value ? store.resource(node.value.resource_id) : undefined)
const panoramas = computed(() => store.catalog?.panorama_samples || [])
const panoramaId = ref(panoramas.value[0]?.id || '')
const panorama = computed(() => panoramas.value.find(item => item.id === panoramaId.value) ?? panoramas.value[0])
const lookingAround = ref(false)
const hotspot = ref<PanoramaHotspot>()
const panoramaNotes = localState<Record<string, string>>('expedition-panorama-notes', {})
const noteId = 'VE01'
const note = ref(geographyState.value.notes[noteId]?.text || '')
const baseline = ref(note.value)
const dirtyObservation = ref(false)
const noteError = ref('')
const collecting = ref(false)
const selectedBand = computed(() => bands[props.band] ?? bands[0]!)
const dirty = computed(() => props.desk === 'section' ? note.value !== baseline.value : props.desk === 'observation' && dirtyObservation.value)
const confirmLeave = useUnsaved(dirty)
onBeforeActivityUpdate((to, from) => (
  to.query.node === from.query.node && to.query.desk === from.query.desk
) || confirmLeave())
if (props.desk === 'section') {
  useGuideDraft('/geography/tianmu', () => ({
    label: '剖面台课程笔记', saved: !dirty.value, data: { page_id: noteId, text: note.value },
  }))
}

watch(() => [props.desk, node.value?.id] as const, ([desk, id]) => {
  if (desk === 'observation' && id) void store.rememberNode(id).catch(reportError)
}, { immediate: true })

function saveNote() {
  if (!note.value.trim()) return
  const state = geographyState.value
  noteError.value = ''
  try {
    saveGeographyState({
      ...state, visited: [...new Set([...state.visited, noteId])],
      notes: { ...state.notes, [noteId]: { text: note.value.trim(), updated_at: new Date().toISOString() } },
    })
    note.value = baseline.value = note.value.trim()
    reactToStudy('proud', '带谱笔记已夹进随身手记。')
    notify('课程笔记已保存。')
  } catch {
    noteError.value = '浏览器暂时无法保存。输入仍在当前纸页，可重试。'
  }
}

async function collect(resourceId: string) {
  if (collecting.value) return
  collecting.value = true
  try {
    await store.collect(resourceId)
    await router.replace({ query: { ...route.query, resource: resourceId } })
  } catch (error) { reportError(error) }
  finally { collecting.value = false }
}
</script>

<template>
  <div class="field-station-sheet" :data-desk-kind="desk" @focusin="study.activate(activity)">
    <template v-if="desk === 'observation'">
      <div v-if="resource && node" class="field-station-observation">
        <section class="field-station-source" aria-labelledby="scene-source-title">
          <div class="field-station-tabs" v-if="panoramas.length">
            <button type="button" :aria-pressed="!lookingAround" @click="lookingAround = false">样点照片</button>
            <button type="button" :aria-pressed="lookingAround" @click="lookingAround = true">360° 全景</button>
          </div>
          <template v-if="lookingAround && panorama">
            <label class="field-label" for="station-panorama">全景资料</label>
            <select id="station-panorama" v-model="panoramaId" @change="hotspot = undefined">
              <option value="" disabled>选择全景</option>
              <option v-for="item in panoramas" :key="item.id" :value="item.id">{{ item.title }}</option>
            </select>
            <LocalPanorama :key="panorama.id" :panorama="panorama" @hotspot="hotspot = $event" />
            <p v-if="hotspot">{{ hotspot.prompt }}</p>
            <p class="source-line">{{ panorama.source }} · {{ panorama.source_version }}</p>
          </template>
          <figure v-else>
            <img :src="resource.image" :alt="resource.title" />
            <figcaption><strong id="scene-source-title">{{ node.title }}</strong><p>{{ resource.focus }}</p></figcaption>
          </figure>
          <p v-if="!lookingAround" class="source-line">{{ resource.source }} · {{ resource.source_version }}</p>
        </section>
        <div class="field-station-writing">
          <ObservationForm v-show="!lookingAround" :node-id="node.id" onsite @dirty="dirtyObservation = $event" />
          <template v-if="lookingAround && panorama">
            <label class="field-label" for="station-panorama-note">全景草记</label>
            <p>全景草记按影像保留在浏览器中。用于论证的样点观察可在「样点照片」中保存。</p>
            <textarea id="station-panorama-note" v-model="panoramaNotes[panorama.id]" rows="7" maxlength="4000" />
          </template>
        </div>
      </div>
      <p v-else role="status">正在读取实景样点。</p>
    </template>

    <template v-else-if="desk === 'section'">
      <form class="field-station-profile" @submit.prevent="saveNote">
        <div class="field-station-tabs" aria-label="选择沙盘观察带">
          <button v-for="(item, index) in bands" :key="item.id" type="button" :aria-pressed="band === index" @click="emit('band', index)">{{ item.range }}</button>
        </div>
        <section class="field-station-band">
          <h3>{{ selectedBand.title }}</h3><p>{{ selectedBand.note }}</p>
          <p class="source-line">课程海拔带示意 · VE01</p>
        </section>
        <label class="field-label" for="station-lesson-note">我的带谱笔记</label>
        <textarea id="station-lesson-note" v-model="note" rows="6" maxlength="4000" required placeholder="写下观察到的差异，以及要用哪些资料核对。" />
        <p v-if="noteError" class="form-error" role="alert">{{ noteError }}</p>
        <div class="form-actions">
          <button class="button primary" type="submit" :disabled="!note.trim()">保存课程笔记</button>
          <StudyLink :to="{ path: '/explore', query: { view: 'profile' } }" class="button secondary">排列植被带</StudyLink>
          <StudyLink :to="{ path: '/geography/tianmu', query: { page: noteId } }" class="button secondary">查看完整课程</StudyLink>
        </div>
      </form>
    </template>

    <template v-else-if="desk === 'evidence'">
      <EvidenceWorkbench v-if="store.favorites.length" />
      <section v-else class="field-station-evidence-choices">
        <h3>先把一份原始资料夹上证据板</h3>
        <button v-for="item in store.resources.filter(source => store.theme?.resource_ids.includes(source.id))" :key="item.id"
          class="station-source-choice" type="button" :disabled="collecting" @click="collect(item.id)">
          <img :src="item.thumbnail" alt="" /><span><strong>{{ item.title }}</strong><small>{{ item.source }}</small></span>
        </button>
        <p v-if="!store.resources.length" role="status">正在读取课程资料。</p>
      </section>
    </template>
    <OutcomesPage v-else-if="desk === 'letter'" onsite />
    <FeedbackPage v-else-if="desk === 'reflection'" onsite />
    <InlineActivity v-else :activity="activity" />
  </div>
</template>
