<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { imagePath, scenes } from '../../course/botany/images'
import PlantLens from './PlantLens.vue'

const LocalPanorama = defineAsyncComponent(() => import('../LocalPanorama.vue'))
const props = defineProps<{ scene: string }>()
const flat = ref(false)
watch(() => props.scene, () => { flat.value = false })
const sample = computed(() => ({
  id: props.scene, title: scenes[props.scene] || '林中观察', image: imagePath(props.scene),
  filename:'', source:'天目山研学项目组 · 仅限本项目课堂', source_version:'2026-08',
  scope:'转动全景，看看树冠和林下的环境。图鉴中的特写另有来源。',status:'course',hotspots:[],
}))
</script>
<template>
  <div class="plant-scene">
    <LocalPanorama v-if="!flat" :key="scene" :panorama="sample" observation @unavailable="flat=true"/>
    <PlantLens v-else :image="{ asset:scene,label:sample.title+' · 全景展开图' }" reveal/>
    <button type="button" class="text-link" @click="flat=!flat">{{ flat?'打开 360° 全景':'查看全景展开图' }}</button>
  </div>
</template>
<style scoped>
.plant-scene{min-width:0}
.plant-scene :deep(.panorama-container){height:clamp(270px,43vh,540px);min-height:0;border-radius:5px}
.plant-scene :deep(.local-panorama){background:var(--field);padding:8px;border:1px solid var(--hairline);border-radius:6px}
.plant-scene :deep(.panorama-caption){font-size:13px;padding:8px;align-items:start}
.plant-scene :deep(.panorama-caption p){margin:2px 0}
.plant-scene :deep(.panorama-toolbar){flex-wrap:wrap;gap:5px;padding:5px}
.plant-scene>.text-link{display:flex;width:fit-content;margin-left:auto;min-height:42px}
@media(max-width:720px){.plant-scene :deep(.panorama-caption){display:grid;gap:4px}.plant-scene :deep(.panorama-toolbar .muted:last-child){display:none}}
</style>
