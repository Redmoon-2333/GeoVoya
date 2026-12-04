<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ForestAnchor, JourneyObservation } from '../course/journeyObservation'
import type { createJourneyWorld } from '../course/journeyWorld'

const props = defineProps<{
  position: number
  visible: boolean
  motion: boolean
  observation?: JourneyObservation
  forestPreview: boolean
  passed: number[]
  revealing: boolean
  overlooking: boolean
  skipReveal: boolean
}>()
const emit = defineEmits<{ ready: [boolean]; anchor: [ForestAnchor | undefined]; revealed: [] }>()
const canvas = ref<HTMLCanvasElement>()
let world: ReturnType<typeof createJourneyWorld> | undefined
let resizeObserver: ResizeObserver | undefined
let frame = 0
let last = 0
let alive = true
let contextLost = false
let position = 0
let forestStop: number | undefined
let startedReveal = 0
let revealed = false

function targetStop() {
  if (props.observation?.intro) return props.observation.stop
  return props.forestPreview ? 0 : undefined
}

function animate(now: number) {
  frame = 0
  if (!world || !props.visible || document.hidden || contextLost) return
  const immediate = !props.motion || Math.abs(position - props.position) > 2.35
  const time = last ? Math.min(50, now - last) : 17
  last = now
  const ease = immediate ? 1 : 1 - Math.exp(-time / 96)
  const target = targetStop()
  position += (props.position - position) * ease
  forestStop = target === undefined || forestStop === undefined ? target : forestStop + (target - forestStop) * ease
  let reveal: number | undefined
  if (props.revealing) {
    if (!startedReveal) startedReveal = now
    const progress = !props.motion || props.skipReveal ? 1 : Math.min(1, (now - startedReveal) / 4300)
    reveal = progress * progress * (3 - 2 * progress)
    if (progress === 1 && !revealed) { revealed = true; emit('revealed') }
  } else {
    if (props.overlooking) reveal = 1
  }
  const settled = Math.abs(props.position - position) + Math.abs((target ?? 0) - (forestStop ?? 0)) < .008
  if (settled) {
    position = props.position
    forestStop = target
    last = 0
  }
  const anchor = world.draw(position, forestStop, props.passed, reveal)
  emit('anchor', props.observation ? anchor : undefined)
  if (!settled || (reveal !== undefined && reveal < 1)) schedule()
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
  emit('anchor', undefined)
}

watch(() => [props.position, props.visible, props.motion, props.observation, props.forestPreview, props.passed, props.overlooking, props.skipReveal], schedule)
watch(() => props.revealing, active => {
  if (!active) { startedReveal = 0; revealed = false }
  schedule()
})

onMounted(async () => {
  const element = canvas.value
  if (!element) return
  try {
    const { createJourneyWorld: build } = await import('../course/journeyWorld')
    if (!alive) return
    world = build(element)
    position = props.position
    forestStop = targetStop()
    resize()
    world.draw(position, forestStop, props.passed, undefined)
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
