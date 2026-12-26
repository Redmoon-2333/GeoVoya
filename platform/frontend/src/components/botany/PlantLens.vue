<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { Maximize2, X } from 'lucide-vue-next'
import type { Illustration, Mark, DetailPoint } from '../../course/botany/model'
import PhotoCanvas from './PhotoCanvas.vue'

const props = defineProps<{
  image: Illustration
  pins?: DetailPoint[]
  visited?: string[]
  magnify?: [number,number]
  reveal?: boolean
  regions?: Mark[]
  marked?: string[]
  assist?: boolean
  gallery?: boolean
}>()
const emit = defineEmits<{
  detail:[asset:string]
  point:[asset:string,x:number,y:number]
  state:[asset:string,status:'loading'|'ready'|'failed']
  inspect:[asset:string]
}>()
const label = computed(() => props.reveal && props.image.reveal || props.image.label)
const modal = ref<HTMLDialogElement>()
const aiming = computed(() => !!props.regions?.length && !props.reveal && props.regions.some(r=>!props.marked?.includes(r.id)))
const boxes = computed(() => props.regions?.length
  ? props.regions.filter(r => r.asset === props.image.asset && (props.reveal || props.assist || props.marked?.includes(r.id))).flatMap(r => r.boxes)
  // 并排对照时标出观察部位，保留每根枝条的完整轮廓。
  : props.reveal || (props.gallery && props.magnify) ? props.image.focus || [] : [])
function open() {
  expanded.value=true
  emit('inspect',props.image.asset)
  modal.value?.showModal()
}
const expanded = ref(false)
onBeforeUnmount(() => modal.value?.close())
</script>
<template>
  <figure class="plant-lens">
    <PhotoCanvas :asset="image.asset" :label="label" :boxes="boxes" :interactive="aiming" :preview="gallery"
      :pins="pins" :visited="visited" :magnify="gallery ? undefined : magnify" @detail="emit('detail',$event)"
      @state="(id,state) => emit('state',id,state)" @open="open"
      @point="(x,y) => emit('point',image.asset,x,y)"/>
    <figcaption>
      <strong>{{label}}</strong>
      <button v-if="gallery" type="button" :aria-label="'看大图，'+label" @click="open">
        <Maximize2 :size="15" aria-hidden="true"/><span>看大图</span>
      </button>
    </figcaption>
    <Teleport to="body">
      <dialog ref="modal" class="plant-lightbox" aria-label="大图观察" @click.self="modal?.close()" @close="expanded=false">
        <section v-if="expanded">
          <header><strong>{{label}}</strong><button type="button" aria-label="关闭大图" @click="modal?.close()"><X :size="21"/></button></header>
          <PhotoCanvas full :asset="image.asset" :label="label" :boxes="boxes" :interactive="aiming"
            @point="(x,y) => emit('point',image.asset,x,y)"/>
          <div v-if="regions?.length" aria-live="polite"><slot/></div>
        </section>
      </dialog>
    </Teleport>
  </figure>
</template>
<style scoped>
.plant-lens{min-width:0;container-type:inline-size;margin:0;align-self:stretch;background:var(--field);border:1px solid var(--hairline);overflow:hidden;border-radius:6px}
.plant-lens figcaption{margin:0;padding:5px 12px;display:flex;align-items:center;justify-content:space-between;min-height:40px;gap:5px;text-align:left}
.plant-lens strong{font:500 15px/1.5 var(--display);color:var(--ink)}
.plant-lightbox{width:min(94vw,1240px);max-height:96dvh;background:var(--overlay);border:1px solid var(--line);border-radius:8px;color:var(--ink);margin:auto;padding:0;overscroll-behavior:contain}
.plant-lightbox::backdrop{background:#03120fe6}
.plant-lightbox header,.plant-lightbox section>div:not(.lens-view){padding:10px 16px}
.plant-lightbox header{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:16px}
.plant-lightbox header button{display:grid;place-items:center;color:var(--ink);background:none;border:1px solid var(--line);width:40px;height:40px;cursor:pointer;flex:none}
.plant-lens figcaption button {
  display:inline-flex;align-items:center;gap:6px;flex:none;padding:4px 0 4px 5px;
  border:0;color:var(--accent);font-size:13px;cursor:zoom-in;background:none;min-height:32px
}
.plant-lens figcaption button:hover span{text-decoration:underline;text-underline-offset:4px}
@container (max-width:218px){
  .plant-lens figcaption{padding:3px 7px}
  .plant-lens strong{font-size:13px}
  .plant-lens figcaption button span{display:none}
}
@container (max-width:112px){
  .plant-lens figcaption{padding:2px 4px;gap:1px}
  .plant-lens figcaption button{padding:0 2px}
}
</style>
