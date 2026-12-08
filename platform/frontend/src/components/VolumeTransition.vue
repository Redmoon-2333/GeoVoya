<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'

export type TurnMode = 'scroll' | 'ink' | 'mist' | 'collect'
export type VolumeTurn = (mode: TurnMode, label: string, title: string, reveal: () => void) => void
const sheet = ref<HTMLElement>()
const inscription = ref<HTMLElement>()
const running = ref(false)
const heading = ref('')
const chapter = ref('')
const kind = ref<TurnMode>('scroll')
let sequence = 0
let animations: Animation[] = []
function stop() {
  sequence++
  for (const animation of animations) animation.cancel()
  animations = []
  running.value = false
}
async function play(mode: TurnMode, label: string, title: string, reveal: () => void) {
  stop()
  const token = sequence
  kind.value = mode
  chapter.value = label
  heading.value = title
  running.value = true
  await nextTick()
  if (sequence !== token || !sheet.value || !inscription.value) return
  function animate(el: HTMLElement, frames: Keyframe[], duration: number, delay = 0, easing = 'cubic-bezier(.65,0,.25,1)') {
    const animation = el.animate(frames, { duration, delay, easing, fill:'both' })
    animations.push(animation)
    return animation.finished
  }
  const entrance: Record<TurnMode, Keyframe[]> = {
    scroll: [{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],
    ink: [{clipPath:'ellipse(0% 0% at 12% 48%)'},{clipPath:'ellipse(155% 155% at 12% 48%)'}],
    mist: [{opacity:0,filter:'blur(9px)'},{opacity:1,filter:'blur(0px)'}],
    collect: [{opacity:0,transform:'scale(1.04)'},{opacity:1,transform:'scale(1)'}],
  }
  try {
    await animate(sheet.value, entrance[mode], 1450)
    if (sequence !== token) return
    reveal()
    await animate(inscription.value,[{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],650)
    // Hold the fully visible inscription before the original manuscript fade.
    await animate(sheet.value,[{opacity:1},{opacity:0}],1100,1400,'ease-in-out')
  } catch (error) {
    if (sequence === token) throw error
  } finally {
    if (sequence === token) stop()
  }
}
defineExpose({play,stop})
onBeforeUnmount(stop)
</script>

<template>
  <div v-if="running" ref="sheet" class="volume-turn" :class="'turn-'+kind" aria-hidden="true">
    <div class="turn-painting"></div><div class="turn-rod"></div>
    <div ref="inscription" class="turn-inscription"><small>{{ chapter }}</small><strong>{{ heading }}</strong><i>天目<br>寻境</i></div>
  </div>
</template>

<style scoped>
.volume-turn{position:fixed;inset:0;z-index:48;overflow:hidden;pointer-events:none;background:repeating-linear-gradient(0deg,#5a472919 0 1px,transparent 1px 4px),linear-gradient(95deg,#a68d63,#ecddbc 12%,#c7b18c 94%,#8a724f)}
.turn-painting{position:absolute;inset:6% 4%;background:linear-gradient(90deg,#19352f30,#122a2266),url('/lessons/mountain-weather/assets/painting.jpg') center/cover;box-shadow:0 0 0 1px #796344,0 0 0 5px #d2c09a,0 0 0 6px #8f7952}
.turn-inscription{opacity:0;position:absolute;left:14%;top:17%;height:66%;display:flex;align-items:flex-start;gap:clamp(10px,2vw,32px);writing-mode:vertical-rl;color:#fff3d4;text-shadow:0 2px 12px #11291f;font-family:var(--kai)}
.turn-inscription small{letter-spacing:.22em}.turn-inscription strong{font:600 clamp(27px,min(5vw,6vh),65px)/1.2 var(--kai);letter-spacing:.1em}
.turn-inscription i{writing-mode:horizontal-tb;background:#914237;border:2px double #e8b797;color:#ffebc8;font:16px/1.1 var(--kai);padding:3px}
.turn-scroll .turn-rod{position:absolute;inset:0 auto 0 0;width:18px;background:linear-gradient(90deg,#423222,#d6b580,#7e6244,#33291f);animation:cross-sheet 1.45s cubic-bezier(.65,0,.25,1) forwards}
@keyframes cross-sheet{to{transform:translateX(100vw)}}
.turn-collect .turn-painting{inset:9% 23%;border-left:12px ridge #a48c60;box-shadow:6px 8px 22px #372a1d80}
.turn-collect .turn-inscription{left:32%}
</style>
