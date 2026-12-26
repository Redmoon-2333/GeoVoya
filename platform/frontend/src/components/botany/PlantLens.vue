<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { X } from 'lucide-vue-next'
import type { Illustration, Mark, DetailPoint } from '../../course/botany/model'
import { credits } from '../../course/botany/images'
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
  target?: boolean
}>()
const emit = defineEmits<{
  detail:[asset:string]
  point:[asset:string,x:number,y:number]
  select:[]
  state:[asset:string,status:'loading'|'ready'|'failed']
  inspect:[asset:string]
}>()
const credit = computed(() => credits[props.image.asset])
const label = computed(() => props.reveal && props.image.reveal || props.image.label)
const modal = ref<HTMLDialogElement>()
const aiming = computed(() => !!props.regions?.length && !props.reveal && props.regions.some(r=>!props.marked?.includes(r.id)))
const boxes = computed(() => props.regions?.length
  ? props.regions.filter(r => r.asset === props.image.asset && (props.reveal || props.assist || props.marked?.includes(r.id))).flatMap(r => r.boxes)
  : props.reveal ? props.image.focus || [] : [])
function open() {
  emit('inspect',props.image.asset)
  modal.value?.showModal()
}
const expanded = ref(false)
onBeforeUnmount(() => modal.value?.close())
</script>
<template>
  <figure class="plant-lens">
    <PhotoCanvas :asset="image.asset" :label="label" :boxes="boxes" :interactive="aiming" :target="target"
      :pins="pins" :visited="visited" :magnify="magnify" @detail="emit('detail',$event)"
      @state="(id,state) => emit('state',id,state)" @open="expanded=true;open()" @select="emit('select')"
      @point="(x,y) => emit('point',image.asset,x,y)"/>
    <figcaption>
      <strong>{{label}}</strong>
      <small v-if="credit" class="full-credit">{{ credit.internal ? (image.asset==='p06' ? '根系示意图' : '天目山实景') : '外部参考' }} · {{credit.creator}} ·
        <a v-if="credit.licenseUrl" :href="credit.licenseUrl" target="_blank" rel="noreferrer">{{credit.license}}</a>
        <template v-else>{{credit.license}}</template>
        <a v-if="reveal && credit.source" :href="credit.source" target="_blank" rel="noreferrer">原图出处 ↗</a>
      </small>
      <button v-if="credit" type="button" class="brief-credit" @click="expanded=true;open()">
        {{credit.internal ? '课程资料' : '外部参考'}} · 署名
      </button>
    </figcaption>
    <Teleport to="body">
      <dialog ref="modal" class="plant-lightbox" aria-label="大图观察" @click.self="modal?.close()" @close="expanded=false">
        <section v-if="expanded">
          <header><strong>{{label}}</strong><button type="button" aria-label="关闭大图" @click="modal?.close()"><X :size="21"/></button></header>
          <PhotoCanvas full :asset="image.asset" :label="label" :boxes="boxes" :interactive="aiming"
            @point="(x,y) => emit('point',image.asset,x,y)"/>
          <div v-if="regions?.length" aria-live="polite"><slot/></div>
          <footer v-if="credit">
            {{ credit.creator }} ·
            <a v-if="credit.licenseUrl" :href="credit.licenseUrl" target="_blank" rel="noreferrer">{{credit.license}}</a>
            <template v-else>{{credit.license}}</template>
            <span v-if="credit.creator!=='GeoVoya'"> · 等比缩放并转为 WebP</span>
            <a v-if="reveal && credit.source" :href="credit.source" target="_blank" rel="noreferrer">查看原图出处 ↗</a>
            <span v-else-if="!credit.internal"> · 答完本项可查原图</span>
          </footer>
        </section>
      </dialog>
    </Teleport>
  </figure>
</template>
<style scoped>
.plant-lens{min-width:0;container-type:inline-size;margin:0;align-self:stretch;background:var(--field);border:1px solid var(--hairline);overflow:hidden;border-radius:6px}
.plant-lens figcaption{margin:0;padding:9px 12px;display:grid;gap:3px;text-align:left}
.plant-lens strong{font:500 15px/1.5 var(--display);color:var(--ink)}
.plant-lens small,.plant-lightbox footer{font:12px/1.55 "Microsoft YaHei",sans-serif;color:var(--muted);overflow-wrap:anywhere}
.plant-lens a,.plant-lightbox a{color:var(--accent);margin-inline:3px;text-underline-offset:2px}
.plant-lightbox{width:min(94vw,1240px);max-height:96dvh;background:var(--overlay);border:1px solid var(--line);border-radius:8px;color:var(--ink);margin:auto;padding:0;overscroll-behavior:contain}
.plant-lightbox::backdrop{background:#03120fe6}
.plant-lightbox header,.plant-lightbox footer,.plant-lightbox section>div:not(.lens-view){padding:10px 16px}
.plant-lightbox header{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:16px}
.plant-lightbox header button{display:grid;place-items:center;color:var(--ink);background:none;border:1px solid var(--line);width:40px;height:40px;cursor:pointer;flex:none}
.brief-credit{display:none}
@container (max-width:215px){
  .full-credit{display:none}
  .brief-credit{display:block;color:var(--muted);font:12px/1.5 "Microsoft YaHei",sans-serif;padding:2px 0;border:0;text-align:left;text-decoration:underline;text-underline-offset:3px;cursor:pointer;background:none;min-height:28px}
}
@container (max-width:180px){.plant-lens figcaption{padding:6px}.plant-lens strong{font-size:13px}}
</style>
