<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'

type SceneTurnMode = 'scroll' | 'ink' | 'mist' | 'collect'
export type TurnMode = SceneTurnMode | 'chapter-forward' | 'chapter-back'
export type TurnCovers = { from: string; to: string }
export type VolumeTurn = (mode: TurnMode, label: string, title: string, reveal: () => void) => void
type TurnSpread = { label: string; summary: string; scene: string; lead: string; image: string; activity: string }
const spread = ref<TurnSpread>()
const sheet = ref<HTMLElement>()
const inscription = ref<HTMLElement>()
const running = ref(false)
const heading = ref('')
const chapter = ref('')
const kind = ref<TurnMode>('scroll')
const chapterTurn = computed(() => kind.value === 'chapter-forward' || kind.value === 'chapter-back')
const covers = ref<TurnCovers>()
const leaf = ref<HTMLElement>()
const oldHalf = ref<HTMLElement>()
const curl = ref<HTMLElement>()
const coverStyle = computed(() => {
  if (!chapterTurn.value) return
  const fallback = spread.value?.image || '/lessons/mountain-weather/assets/painting.jpg'
  return {
    '--previous-cover': 'url("'+(covers.value?.from || fallback)+'")',
    '--next-cover': 'url("'+(covers.value?.to || fallback)+'")',
  }
})
let sequence = 0
let animations: Animation[] = []
function stop() {
  sequence++
  for (const animation of animations) animation.cancel()
  animations = []
  running.value = false
}
async function play(mode: TurnMode, label: string, title: string, reveal: () => void, page?: TurnSpread, artwork?: TurnCovers) {
  stop()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { reveal(); return }
  covers.value = artwork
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
  const entrance: Record<SceneTurnMode, Keyframe[]> = {
    scroll: [{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],
    ink: [{clipPath:'ellipse(0% 0% at 12% 48%)'},{clipPath:'ellipse(155% 155% at 12% 48%)'}],
    mist: [{opacity:0,filter:'blur(9px)'},{opacity:1,filter:'blur(0px)'}],
    collect: [{opacity:0,transform:'scale(1.04)'},{opacity:1,transform:'scale(1)'}],
  }
  try {
    if (mode === 'chapter-forward' || mode === 'chapter-back') {
      if (!leaf.value || !oldHalf.value || !curl.value) { reveal(); return }
      const direction = mode === 'chapter-forward' ? -1 : 1
      const rotation = (degrees: number, lift = 0) =>
        `translateZ(${lift}px) rotateY(${direction * degrees}deg)`
      await Promise.all([
        animate(sheet.value, [{ opacity: 0 }, { opacity: 1 }], 150),
        animate(leaf.value, [
          { transform: rotation(0) },
          { transform: rotation(26, 8), offset: .23 },
          { transform: rotation(92, 24), offset: .53 },
          { transform: rotation(158, 9), offset: .81 },
          { transform: rotation(180) },
        ], 880, 75, 'ease-in-out'),
        animate(oldHalf.value, [{opacity:1, offset:0}, {opacity:1, offset:.51}, {opacity:0, offset:1}], 880, 75),
        animate(curl.value, [{opacity:.12},{opacity:.9,offset:.48},{opacity:0}], 880, 75),
        animate(inscription.value, [{opacity:0},{opacity:1}], 240, 720),
      ])
      if (sequence !== token) return
      reveal()
      await animate(sheet.value, [{opacity:1,offset:0},{opacity:1,offset:.18},{opacity:0}], 420, 0, 'ease-out')
      return
    }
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
  <div v-if="running" ref="sheet" class="volume-turn" :class="['turn-'+kind, { 'scene-turn': spread, 'chapter-turn': chapterTurn }]" :style="coverStyle" aria-hidden="true">
    <div class="turn-painting" :style="spread ? { '--turn-image': 'url('+spread.image+')' } : undefined"></div><div class="turn-rod"></div>
    <div v-if="chapterTurn" class="page-fold" aria-hidden="true">
      <div ref="oldHalf" class="previous-half"></div>
      <div ref="leaf" class="turning-leaf">
        <div class="leaf-face leaf-front"></div>
        <div class="leaf-face leaf-back"></div>
        <div ref="curl" class="leaf-curl"></div>
      </div>
      <div class="fold-spine"></div>
    </div>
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

/* The two faces rotate around the gutter of the open volume. */
.chapter-turn {--fold-left:4%;--fold-top:6%;--light-angle:90deg;perspective:200vw}
.chapter-turn .turn-painting {inset:var(--fold-top) var(--fold-left);background:linear-gradient(90deg,#10251bba,#10251b87),var(--next-cover) center/cover}
.page-fold {position:absolute;inset:var(--fold-top) var(--fold-left);perspective:200vw;pointer-events:none}
.previous-half,.turning-leaf {position:absolute;inset-block:0;width:50%}
.previous-half,.leaf-front,.leaf-back {overflow:hidden}
.previous-half::before,.leaf-front::before,.leaf-back::before {
  content:"";position:absolute;inset-block:0;width:200%;
  background:linear-gradient(#142d2385,#142d2385),var(--previous-cover) center/cover
}
.previous-half::before,.leaf-back::before {left:0}
.leaf-front::before {right:0}
.leaf-back::before {background:linear-gradient(90deg,#10251bba,#10251b87),var(--next-cover) center/cover}
.leaf-front::after,.leaf-back::after {content:"";position:absolute;inset:0;background:linear-gradient(var(--light-angle),#3a271850,transparent 12%,transparent 88%,#55392388)}
.turn-chapter-back .previous-half::before,.turn-chapter-back .leaf-back::before {left:auto;right:0}
.turn-chapter-back .leaf-front::before {right:auto;left:0}
.previous-half {left:0}
.turning-leaf {left:50%;transform-origin:left center;transform-style:preserve-3d;will-change:transform}
.leaf-face,.leaf-curl {position:absolute;inset:0;backface-visibility:hidden}
.leaf-back {transform:rotateY(180deg)}
.leaf-curl {
  inset-inline-start:auto;width:24%;transform:translateZ(1px);border-radius:0 1.4em 1em 0;
  background:linear-gradient(var(--light-angle),transparent 4%,#291f1644 54%,#e2c48c88 90%,#65472e);
  box-shadow:5px 3px 18px #1d160f55
}
.fold-spine {position:absolute;inset:0 auto 0 49.5%;width:1%;background:linear-gradient(90deg,transparent,#221b1366,transparent)}
.chapter-turn .turn-spread,.chapter-turn .turn-inscription {z-index:1}
.turn-chapter-back {--light-angle:270deg}
.turn-chapter-back .previous-half {left:50%}
.turn-chapter-back .turning-leaf {left:0;transform-origin:right center}
.turn-chapter-back .leaf-curl {inset-inline:0 auto;border-radius:1.4em 0 0 1em;box-shadow:-5px 3px 18px #1d160f55}
@media (orientation:portrait){.page-fold{perspective:260vw}.chapter-turn{--fold-left:3%;--fold-top:9%}}
</style>
