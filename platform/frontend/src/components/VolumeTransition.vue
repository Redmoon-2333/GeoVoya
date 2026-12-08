<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'

export type TurnMode = 'scroll' | 'ink' | 'mist' | 'collect'
export type VolumeTurn = (mode: TurnMode, label: string, title: string, reveal: () => void) => void
type TurnSpread = { label: string; summary: string; scene: string; lead: string; image: string; activity: string }
const spread = ref<TurnSpread>()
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
async function play(mode: TurnMode, label: string, title: string, reveal: () => void, page?: TurnSpread) {
  stop()
  spread.value = page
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
    await Promise.all([
      animate(sheet.value, entrance[mode], 480),
      ...(page ? [animate(inscription.value, [{opacity:0,translate:'0 9px'},{opacity:1,translate:'0 0'}],250,90)] : []),
    ])
    if (sequence !== token) return
    reveal()
    await animate(inscription.value, page ? [{opacity:1},{opacity:1}] : [{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],250)
    await animate(sheet.value,[{opacity:1,offset:0},{opacity:1,offset:.3},{opacity:0}],650,0,'ease-in-out')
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
  <div v-if="running" ref="sheet" class="volume-turn" :class="['turn-'+kind, { 'scene-turn': spread }]" aria-hidden="true">
    <div class="turn-painting" :style="spread ? { '--turn-image': 'url('+spread.image+')' } : undefined"></div><div class="turn-rod"></div>
    <div v-if="spread" ref="inscription" class="turn-spread">
      <div class="turn-chapter"><small>{{ spread.label }}</small><strong>{{ chapter }}</strong><p>{{ spread.summary }}</p></div>
      <div class="turn-scene"><small>场景 {{ spread.scene }}<template v-if="spread.activity"> · {{ spread.activity }}</template></small><strong>{{ heading }}</strong><p>{{ spread.lead }}</p></div>
    </div>
    <div v-else ref="inscription" class="turn-inscription"><small>{{ chapter }}</small><strong>{{ heading }}</strong><i>天目<br>寻境</i></div>
  </div>
</template>

<style scoped>
.volume-turn{position:fixed;inset:0;z-index:48;overflow:hidden;pointer-events:none;background:repeating-linear-gradient(0deg,#5a472919 0 1px,transparent 1px 4px),linear-gradient(95deg,#a68d63,#ecddbc 12%,#c7b18c 94%,#8a724f)}
.turn-painting{position:absolute;inset:6% 4%;background:linear-gradient(90deg,#19352f12 35%,#10271dc2),url('/lessons/mountain-weather/assets/painting.jpg') center/cover;box-shadow:0 0 0 1px #796344,0 0 0 5px #d2c09a,0 0 0 6px #8f7952}
.turn-inscription {
  position:absolute; inset:50% 10% auto auto; transform:translateY(-50%);
  width:min(78%, 56rem); display:grid; justify-items:end; gap:clamp(10px,2vh,22px);
  opacity:0; text-align:right; color:#fff3d4; text-shadow:0 2px 8px #12271d;
  font-family:var(--kai);
}
.turn-inscription small {letter-spacing:.18em}
.turn-inscription strong {font:400 clamp(27px,4.3vw,72px)/1.2 var(--brush);text-wrap:balance}
.turn-inscription i{writing-mode:horizontal-tb;background:#914237;border:2px double #e8b797;color:#ffebc8;font:16px/1.1 var(--kai);padding:3px}
.turn-scroll .turn-rod{position:absolute;inset:0 auto 0 0;width:18px;background:linear-gradient(90deg,#423222,#d6b580,#7e6244,#33291f);animation:cross-sheet .48s cubic-bezier(.65,0,.25,1) forwards}
@keyframes cross-sheet{to{transform:translateX(100vw)}}
.turn-collect .turn-painting{inset:9% 23%;border-left:12px ridge #a48c60;box-shadow:6px 8px 22px #372a1d80}
.turn-collect .turn-inscription{right:27%;width:46%}
.scene-turn .turn-painting {
  inset:6% 4%;border:0;background:linear-gradient(90deg,#10251bd6,#173125a6 55%,#10251bc9),var(--turn-image) center/cover;
}
.turn-spread {
  position:absolute;inset:50% 10% auto;transform:translateY(-50%);opacity:0;display:grid;grid-template-columns:1fr 1fr;gap:6vw;
  color:#fff3d5;font:clamp(15px,1.35vw,22px)/1.75 var(--kai);text-shadow:0 2px 12px #10251b;
}
.turn-spread strong {display:block;margin:.3em 0;font:400 clamp(28px,3.6vw,64px)/1.25 var(--brush);text-wrap:balance}
.turn-spread p {margin:0}
.turn-spread small {color:#f2d6a2;letter-spacing:.12em}
.turn-scene {border-inline-start:1px solid #d3be9070;padding-inline-start:3vw}
@media(max-width:640px) {
  .turn-spread {grid-template-columns:1fr;gap:14px;line-height:1.5}
  .turn-scene {border:0;border-top:1px solid #d3be9070;padding:12px 0 0}
}
</style>
