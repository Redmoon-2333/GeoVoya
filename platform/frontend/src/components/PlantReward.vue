<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Backpack, Sprout } from 'lucide-vue-next'
import { backpackOpen, plantGiftOpen, receivePlantScroll } from '../course/plantBook'
import { notify } from '../notice'

const dialog = ref<HTMLDialogElement>(), scroll = ref<HTMLElement>(), receiveButton = ref<HTMLButtonElement>()
const receiving = ref(false), still = ref(false), problem = ref('')
let flight: Animation | undefined

function useStillImage() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  try { return localStorage.getItem('geovoya:story-motion') === 'off' } catch { return false }
}
watch(plantGiftOpen, async open => {
  if (!open) { dialog.value?.close(); return }
  still.value = useStillImage()
  problem.value = ''
  dialog.value?.showModal()
  await nextTick()
  receiveButton.value?.focus({preventScroll:true})
})
onBeforeUnmount(() => flight?.cancel())
function later() {
  if (!receiving.value) plantGiftOpen.value = false
}
async function receive() {
  if (receiving.value) return
  receiving.value = true
  try { await receivePlantScroll() }
  catch {
    problem.value = '未能保存领取记录。可以重试，也可以稍后从背包领取。'
    receiving.value = false
    return
  }

  const bag = document.getElementById('field-bag-trigger')
  const item = scroll.value
  if (bag && item && !useStillImage() && typeof item.animate === 'function') {
    const from = item.getBoundingClientRect(), to = bag.getBoundingClientRect()
    if (from.width && to.width) {
      const dx = to.x + to.width / 2 - (from.x + from.width / 2)
      const dy = to.y + to.height / 2 - (from.y + from.height / 2)
      flight = item.animate([
        {transform:'none', opacity:1},
        {transform:'translateY(-12px) scale(1.04)', opacity:1, offset:.18},
        {transform:`translate(${dx}px,${dy}px) scale(.07) rotate(8deg)`, opacity:.18},
      ], {duration:850, easing:'cubic-bezier(.44,.04,.45,1)', fill:'forwards'})
      try { await flight.finished } catch { /* Closing the view can interrupt the flight. */ }
    }
  }
  plantGiftOpen.value = false
  await nextTick()
  flight?.cancel()
  flight = undefined
  receiving.value = false
  if(!backpackOpen.value)bag?.focus({preventScroll:true})
  notify('植物图鉴已收入研学背包。')
}
</script>

<template>
  <dialog ref="dialog" class="reward-stage" :class="{'receiving':receiving, 'still':still}"
    aria-labelledby="reward-title" aria-describedby="reward-description" @cancel.prevent="later">
    <div class="reward-content">
      <div ref="scroll" class="reward-object" aria-hidden="true">
        <div class="reward-silk"><Sprout :stroke-width="1.2"/><span>植物图鉴</span><b>天目</b></div>
      </div>
      <div class="reward-caption">
        <span>望闻问切 · 通关礼</span>
        <h2 id="reward-title">天目山植物图鉴</h2>
        <p id="reward-description">六种山林植物的辨识图页，留给你续写路上的发现。</p>
        <button ref="receiveButton" class="receive" :disabled="receiving" @click="receive"><Backpack :size="18"/>收入研学背包</button>
        <button class="later" :disabled="receiving" @click="later">稍后领取</button>
      </div>
      <p v-if="problem" role="alert">{{problem}}</p>
    </div>
  </dialog>
</template>

<style scoped>
.reward-stage{
  position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;
  background:transparent;color:#f6ead0;font-family:var(--kai,serif);overflow:auto;overscroll-behavior:contain;
}
.reward-stage[open]{display:grid;place-items:safe center}
.reward-stage::backdrop{background:radial-gradient(ellipse at 50% 42%,#19382bee,#0b201be8 72%);backdrop-filter:blur(3px)}
.reward-stage.receiving::backdrop{background:#091f18b0;backdrop-filter:none}
.reward-content{display:grid;justify-items:center;text-align:center;gap:clamp(14px,3vh,25px);max-width:32rem;padding:20px}
.reward-object{position:relative;width:clamp(160px,35vw,230px);padding:0 12px;will-change:transform}
.reward-silk{display:grid;justify-items:center;align-content:center;gap:7px;height:clamp(112px,20vh,190px);
  color:#f4e2b0;border-block:4px double #c1a573;box-shadow:0 8px 22px #04110c75;
  background:repeating-linear-gradient(0deg,#fff4c709 0 1px,transparent 1px 3px),linear-gradient(90deg,#244232,#536b4f 45%,#314b38 83%,#233e2e)}
.reward-silk>svg{width:clamp(19px,3.6vh,34px);height:auto}
.reward-silk span{font-size:clamp(22px,5.8vw,36px);line-height:1.2;letter-spacing:.11em;white-space:nowrap}
.reward-silk b{background:#914a36;border:2px double #e1c8a8;color:#fff1cb;font-size:12px;font-weight:400;line-height:1.1;padding:2px}
.reward-object::before,.reward-object::after{content:"";position:absolute;z-index:1;left:4px;top:-7%;height:114%;width:13px;border-radius:5px;
  background:linear-gradient(90deg,#5d432c,#af8955 27%,#edd29d 47%,#9b754b 71%,#574029);box-shadow:2px 3px 6px #13261c85}
.reward-object::after{left:auto;right:4px}
.reward-caption>span{color:#dec18b;font-size:.88rem;letter-spacing:.17em}
.reward-caption h2{margin:7px 0;color:#fff1d0;font:400 clamp(28px,4vw,48px)/1.3 var(--kai,serif)}
.reward-caption p{margin:6px 0 17px;color:#e4dec8;font-size:clamp(15px,2vw,18px);text-wrap:balance}
.reward-caption button{cursor:pointer;font:inherit}
.reward-caption .receive{display:inline-flex;align-items:center;justify-content:center;gap:9px;padding:12px 23px;border:1px solid #e3cd9a;
  background:#eddaaf;color:#223e2e;font-weight:600}
.reward-caption .later{display:block;margin:7px auto 0;padding:8px 14px;border:0;background:none;color:#dccfb0;text-decoration:underline;text-underline-offset:.25em}
.reward-caption button:focus-visible{outline:2px solid #fff1be;outline-offset:4px}
.reward-stage[open]:not(.still) .reward-silk{animation:open-leaf .7s cubic-bezier(.17,.76,.23,1) both}
.reward-stage[open]:not(.still) .reward-object::before{animation:roll-left .7s cubic-bezier(.17,.76,.23,1) both}
.reward-stage[open]:not(.still) .reward-object::after{animation:roll-right .7s cubic-bezier(.17,.76,.23,1) both}
.reward-stage[open]:not(.still) .reward-caption{animation:reveal-caption .38s ease-out both}
.reward-stage.receiving .reward-caption{visibility:hidden}
@keyframes open-leaf{from{transform:scaleX(.08) translateY(10px);opacity:.25}to{transform:none;opacity:1}}
@keyframes roll-left{from{left:45%;opacity:0}to{left:4px;opacity:1}}
@keyframes roll-right{from{right:45%;opacity:0}to{right:4px;opacity:1}}
@keyframes reveal-caption{from{opacity:0}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.reward-stage[open] *,.reward-stage[open] ::before,.reward-stage[open] ::after{animation:none!important}}
</style>
