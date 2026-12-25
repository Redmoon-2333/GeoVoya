<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { NotebookPen } from 'lucide-vue-next'

const props = defineProps<{ saved?: string }>()
const emit = defineEmits<{ record: [text: string] }>()
const draft = ref(props.saved ?? '')
const observation = computed(() => draft.value.trim())
const unchanged = computed(() => observation.value === props.saved)

// 别的标签页也可能修改手记。只在本页没有未收录的文字时跟着更新。
watch(() => props.saved, (text, previous) => {
  if (draft.value.trim() === (previous ?? '')) draft.value = text ?? ''
})
function record() {
  if (observation.value && !unchanged.value) emit('record', observation.value)
}
</script>

<template>
  <form class="cedar-observation" @submit.prevent="record">
    <label for="cedar-view"><NotebookPen :size="19" aria-hidden="true" />柳杉全景观察</label>
    <p id="cedar-prompt">记下观察点和树冠的差异。转到树的另一侧，这些差异还在吗？</p>
    <textarea id="cedar-view" v-model="draft" rows="2" maxlength="300" aria-describedby="cedar-prompt"
      placeholder="我站在……，向……看。换到另一侧后……" @keydown.ctrl.enter.prevent="record" @keydown.meta.enter.prevent="record"></textarea>
    <div>
      <span role="status">{{ unchanged ? '已收录，可在终章的「沿途证据」里查看。' : '先写看得见的现象，原因留到专题里讨论。' }}</span>
      <button :disabled="!observation || unchanged">{{ unchanged ? '已收录全景观察' : saved ? '更新全景观察' : '收录全景观察' }}</button>
    </div>
  </form>
</template>

<style scoped>
.cedar-observation { padding:clamp(16px,2vw,28px); background:#f5ecd6; color:#20392e; border-block-end:1px solid #bdab87 }
.cedar-observation label, .cedar-observation div { display:flex; align-items:center; gap:8px }
.cedar-observation label { font:600 20px/1.5 var(--kai) }
.cedar-observation p { margin:4px 0 10px; font:17px/1.55 var(--kai) }
.cedar-observation textarea { display:block; width:100%; padding:10px 12px; border:1px solid #99886a; background:#fffcf1; color:inherit; font:17px/1.6 var(--kai); resize:vertical }
.cedar-observation div { flex-wrap:wrap; justify-content:space-between; margin-top:10px; font:15px/1.6 var(--kai) }
.cedar-observation textarea::placeholder { color:#687262; opacity:1 }
.cedar-observation button { background:#204835; color:#fff3d4; border:0; padding:8px 18px; min-height:44px; font:16px var(--kai) }
.cedar-observation button:disabled { background:#d8d7c4; color:#4a5547; cursor:default; opacity:1 }
.cedar-observation div {padding-right:54px}
.cedar-observation :focus-visible { outline:2px solid #426c47; outline-offset:3px }
</style>
