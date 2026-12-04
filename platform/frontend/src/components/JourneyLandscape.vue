<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { JourneyObservation } from '../course/journeyObservation'
import type { createJourneyWorld } from '../course/journeyWorld'

const props = defineProps<{ position: number; visible: boolean; motion: boolean; observation?: JourneyObservation }>()
const emit = defineEmits<{ ready: [boolean] }>()
const canvas = ref<HTMLCanvasElement>()
let world: ReturnType<typeof createJourneyWorld> | undefined
let resizeObserver: ResizeObserver | undefined
let frame = 0
let last = 0
let alive = true
let contextLost = false
let position = 0
let offset = 0
let confirmed = 0

function targetOffset() {
  return props.observation ? ((props.observation.stop % 5) - 2) * .47 : 0
}

function animate(now: number) {
  frame = 0
  if (!world || !props.visible || document.hidden || contextLost) return
  const immediate = !props.motion || Math.abs(position - props.position) > 2.35
  const time = last ? Math.min(50, now - last) : 17
  last = now
  const ease = immediate ? 1 : 1 - Math.exp(-time / 96)
  const target = targetOffset(), confirmation = Number(!!props.observation?.confirmed)
  position += (props.position - position) * ease
  offset += (target - offset) * ease
  confirmed += (confirmation - confirmed) * ease
  const settled = Math.abs(props.position - position) + Math.abs(target - offset) + Math.abs(confirmation - confirmed) < .008
  if (settled) {
    position = props.position
    offset = target
    confirmed = confirmation
    last = 0
  }
  world.draw(position, offset, confirmed)
  if (!settled) schedule()
}

function schedule() {
  if (world && !frame && props.visible && !document.hidden && !contextLost) frame = requestAnimationFrame(animate)
}

function resize() {
  const element = canvas.value
  if (!element || !world) return
  world.resize(element.clientWidth, element.clientHeight)
  schedule()
}

function lost() {
  contextLost = true
  cancelAnimationFrame(frame)
  frame = 0
  emit('ready', false)
}

watch(() => [props.position, props.visible, props.motion, props.observation], schedule)

onMounted(async () => {
  const element = canvas.value
  if (!element) return
  try {
    const { createJourneyWorld: build } = await import('../course/journeyWorld')
    if (!alive) return
    world = build(element)
    position = props.position
    offset = targetOffset()
    confirmed = Number(!!props.observation?.confirmed)
    resize()
    world.draw(position, offset, confirmed)
    emit('ready', true)
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(element)
    document.addEventListener('visibilitychange', schedule)
  } catch {
    cancelAnimationFrame(frame)
    frame = 0
    world?.dispose()
    world = undefined
    emit('ready', false)
  }
})

onBeforeUnmount(() => {
  alive = false
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  document.removeEventListener('visibilitychange', schedule)
  world?.dispose()
})
</script>

<template>
  <canvas ref="canvas" class="journey-landscape" aria-hidden="true" @webglcontextlost="lost" />
</template>
