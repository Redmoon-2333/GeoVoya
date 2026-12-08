<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'

type TurnMode = 'chapter' | 'fade'
type ChapterInscription = { label: string; title: string; caption: string }

const mode = ref<TurnMode>()
const chapter = ref<ChapterInscription>()
const layer = ref<HTMLElement>()
const scroll = ref<HTMLElement>()
const rod = ref<HTMLElement>()
const inscription = ref<HTMLElement>()
let sequence = 0
let animations: Animation[] = []

function stop() {
  sequence++
  for (const animation of animations) animation.cancel()
  animations = []
  mode.value = undefined
}

function animate(element: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
  const animation = element.animate(frames, { fill: 'both', ...options })
  animations.push(animation)
  return animation.finished
}

async function play(next: TurnMode, reveal: () => void, text?: ChapterInscription) {
  stop()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate) {
    reveal()
    return
  }

  const token = sequence
  chapter.value = text
  mode.value = next
  await nextTick()
  if (sequence !== token || !layer.value) return
  try {
    if (next === 'chapter' && scroll.value && rod.value && inscription.value) {
      // Match the handoff's scroll entrance, inscription, hold and dissolve.
      const rollout = { duration: 1450, easing: 'cubic-bezier(.65,0,.25,1)' }
      await Promise.all([
        animate(scroll.value, [{ transform: 'translateX(-105%)' }, { transform: 'translateX(0)' }], rollout),
        animate(rod.value, [{ transform: 'translateX(-30px)' }, { transform: 'translateX(100vw)' }], rollout),
      ])
      if (sequence !== token) return
      reveal()
      await animate(inscription.value, [
        { opacity: 0, transform: 'translateY(calc(-50% + 12px))' },
        { opacity: 1, transform: 'translateY(-50%)' },
      ], { duration: 650 })
      if (sequence !== token) return
      await animate(layer.value, [{ opacity: 1 }, { opacity: 0 }], {
        delay: 1400, duration: 1100, easing: 'ease-in-out',
      })
    } else {
      await animate(layer.value, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-in' })
      if (sequence !== token) return
      reveal()
      await nextTick()
      if (sequence !== token) return
      await animate(layer.value, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-out' })
    }
  } catch (error) {
    // stop() cancels pending phases when a different destination wins.
    if (sequence === token) throw error
  } finally {
    if (sequence === token) stop()
  }
}

defineExpose({ play, stop })
onBeforeUnmount(stop)
</script>

<template>
  <Teleport to="body" :disabled="mode !== 'chapter'">
    <div v-if="mode" ref="layer" class="volume-turn" :data-mode="mode" aria-hidden="true">
      <template v-if="mode === 'chapter'">
        <div ref="scroll" class="scroll-silk">
          <div class="scroll-painting"></div>
          <div class="scroll-mounting"></div>
          <span class="scroll-folio">天目山志 <i></i> 研学长卷</span>
          <span class="scroll-colophon">山川有序　草木有时</span>
        </div>
        <div ref="rod" class="scroll-rod"></div>
        <div ref="inscription" class="scroll-inscription">
          <small>天目山水长卷 · {{ chapter?.label }}</small>
          <strong>{{ chapter?.title }}</strong>
          <span>{{ chapter?.caption }}</span>
          <b class="scroll-seal">天目<br>寻境</b>
        </div>
      </template>
    </div>
  </Teleport>
</template>

<style scoped>
.volume-turn {position:fixed;inset:0;z-index:100;overflow:hidden;pointer-events:none}
.volume-turn[data-mode="chapter"] {pointer-events:auto;touch-action:none}
.volume-turn[data-mode="fade"] {background:#142b24;opacity:0}
.scroll-silk {
  position:absolute;inset:0;overflow:hidden;transform:translateX(-105%);
  background:
    repeating-linear-gradient(0deg,#54432a15 0,transparent 1px 4px),
    repeating-linear-gradient(90deg,#fff4d215 0,transparent 1px 5px),
    radial-gradient(ellipse,#e6d7b4,#a18b64);
  box-shadow:inset 0 0 90px #4c382d55;
}
.scroll-painting {
  position:absolute;inset:7% 5%;
  background:linear-gradient(90deg,#14282055,#14282018 45%,#10241e99),url('/lessons/mountain-weather/assets/painting.jpg') center/cover;
  box-shadow:0 0 0 1px #7d6946,0 0 0 5px #cdbb94,0 0 0 6px #8d754f,inset 0 0 80px #15271f66;
  animation:painting-breath 6s ease-out both;
}
@keyframes painting-breath {
  from {background-position:center,49% center}
  to {background-position:center,52% center}
}
.scroll-mounting {position:absolute;inset:3% 2%;border:1px solid #6c593b77}
.scroll-mounting::before,.scroll-mounting::after {
  content:'◆';position:absolute;top:-10px;padding:0 10px;background:#c5b28a;color:#7e6444;font-size:14px;
}
.scroll-mounting::before {left:3%}
.scroll-mounting::after {right:3%}
.scroll-folio,.scroll-colophon {
  position:absolute;color:#403523;font:400 clamp(10px,1vw,15px)/1.9 var(--kai,TianmuReading,STKaiti,KaiTi,serif);letter-spacing:.065em;
}
.scroll-folio {left:8%;top:3.6%}
.scroll-folio i {display:inline-block;width:32px;margin:0 8px;vertical-align:middle;border-top:1px solid #78603d}
.scroll-colophon {right:8%;bottom:3.4%}
.scroll-rod {
  position:absolute;inset:0 auto 0 0;width:34px;transform:translateX(-30px);
  background:linear-gradient(90deg,#3a2c1c,#9b784a 18%,#e0c38b 45%,#8b6537 80%,#30271b);
  box-shadow:4px 0 22px #0008;
}
.scroll-inscription {
  position:absolute;right:9%;top:50%;width:min(43%,570px);padding:clamp(20px,4vw,55px);
  transform:translateY(-50%);opacity:0;text-align:left;
  background:linear-gradient(90deg,#142820ed,#142820a8 85%,#14282000);
  border-left:1px solid #d6b77b;color:#fff0ca;text-shadow:0 2px 10px #0009;
}
.scroll-inscription small,.scroll-inscription span {display:block;font:400 clamp(14px,1.6vw,22px)/1.9 var(--kai,TianmuReading,STKaiti,KaiTi,serif);letter-spacing:.065em}
.scroll-inscription small {font-size:clamp(10px,1.1vw,15px);color:#f0d9a4}
.scroll-inscription strong {
  display:block;margin:18px 0;font:700 clamp(34px,5.7vw,94px)/1.18 var(--brush,TianmuBrush,STXingkai,KaiTi,serif);
  letter-spacing:.07em;text-wrap:balance;text-shadow:0 2px 2px #101b15,0 5px 22px #0009;
}
.scroll-seal {
  display:inline-block;margin-top:24px;padding:5px 7px;transform:rotate(-4deg);border:3px double #e8c9a0;
  background:#8c382d;color:#fff1d5;font:700 19px/1.1 var(--kai,TianmuReading,STKaiti,KaiTi,serif);letter-spacing:.1em;
}
@media(max-width:700px) {
  .scroll-painting {inset:8% 5%}
  .scroll-inscription {right:9%;top:55%;width:74%;padding:20px}
  .scroll-folio,.scroll-colophon {font-size:10px}
  .scroll-seal {margin-top:12px}
}
@media(max-height:460px) {
  .scroll-inscription {top:50%;padding-block:12px}
  .scroll-inscription strong {font-size:clamp(28px,7vh,44px);margin:8px 0}
  .scroll-seal {margin-top:8px}
}
@media(prefers-reduced-motion:reduce) {
  .scroll-painting {animation:none}
}
</style>
