<script setup lang="ts">
import { nextTick, ref, watch, type Component } from 'vue'
import { MountainSnow, X } from 'lucide-vue-next'

type PocketId = 'plants' | 'weather' | 'products'
const props = defineProps<{
  pocket: PocketId
  pockets: readonly { id: PocketId; name: string; icon: Component }[]
  counts: Record<PocketId, number>
  still: boolean
}>()
defineEmits<{ pocket: [id: PocketId]; close: [] }>()
const lining = ref<HTMLElement>()
watch(() => props.pocket, async () => {
  await nextTick()
  lining.value?.scrollTo({ top: 0, behavior: 'instant' })
})
</script>

<template>
  <div class="rucksack" :class="{ still }">
    <div class="carry-loop" aria-hidden="true"></div>
    <div class="pack-body">
      <header class="pack-flap">
        <span class="leather-strap left" aria-hidden="true"><i></i></span>
        <span class="leather-strap right" aria-hidden="true"><i></i></span>
        <h2 id="backpack-heading" tabindex="-1"><MountainSnow aria-hidden="true"/>研学背包</h2>
        <button type="button" class="flap-close" aria-label="合上背包" @click="$emit('close')"><X :size="20"/></button>
      </header>
      <div class="outer-pockets" role="group" aria-label="背包分袋">
        <button v-for="item in pockets" :key="item.id" type="button" class="pocket"
          :id="'pack-pocket-' + item.id" :aria-label="item.name" :aria-pressed="pocket === item.id"
          :aria-description="'已收藏 ' + counts[item.id] + ' 件'" aria-controls="pack-lining"
          @click="$emit('pocket', item.id)">
          <span class="pocket-flap" aria-hidden="true"></span>
          <span class="woven-label"><component :is="item.icon" :size="17" :stroke-width="1.6" aria-hidden="true"/>{{item.name}}</span>
          <small v-if="counts[item.id]" class="count-rivet" aria-hidden="true">{{counts[item.id]}}</small>
        </button>
      </div>
      <div class="pack-mouth">
        <section id="pack-lining" ref="lining" class="lining" :aria-labelledby="'pack-pocket-' + pocket">
          <slot/>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
:global(dialog#field-backpack) {
  position: fixed;
  inset: 0;
  width: min(880px, 94vw);
  max-width: none;
  max-height: 100dvh;
  box-sizing: border-box;
  margin: auto;
  padding: 8px 12px 18px;
  border: 0;
  color: #302e22;
  background: none;
  box-shadow: none;
  overflow: visible;
  font: 16px/1.55 TianmuReading, "Kaiti SC", KaiTi, serif;
}
:global(dialog#field-backpack::backdrop) {
  background: #09180ed6;
  backdrop-filter: blur(5px);
}
.rucksack {
  --weave: repeating-linear-gradient(4deg, #1b261624 0 1px, transparent 1px 3px),
           repeating-linear-gradient(93deg, #faf3cb13 0 1px, transparent 1px 3px);
  --leather: linear-gradient(90deg, #5e3923, #875632 12%, #97683d 47%, #805331 84%, #5d3923);
  --brass: linear-gradient(160deg, #eee0a5 0%, #947544 32%, #dec28a 58%, #a17b47 84%, #72552e);
  --handle-height: clamp(24px, 4vh, 37px);
  --edge: clamp(16px, 3vw, 32px);
  position: relative;
  padding-top: var(--handle-height);
  isolation: isolate;
  filter: drop-shadow(0 15px 17px #040a06a3);
}
.rucksack::before, .rucksack::after {
  content: '';
  position: absolute;
  z-index: -1;
  top: calc(var(--handle-height) + 22px);
  bottom: 9%;
  width: 7%;
  border: 8px solid #534c35;
  border-radius: 44%;
  box-shadow: inset 0 0 0 1px #958762, 0 0 0 1px #796b49;
  pointer-events: none;
}
.rucksack::before { left: -.35%; transform: rotate(3deg); }
.rucksack::after { right: -.35%; transform: rotate(-3deg); }
.carry-loop {
  position: absolute;
  top: 0;
  left: 50%;
  width: clamp(88px, 14vw, 123px);
  height: calc(var(--handle-height) + 21px);
  transform: translateX(-50%);
  border: 10px solid #69492e;
  border-radius: 50% 50% 16px 16px / 80% 80% 16px 16px;
  box-shadow: inset 0 2px 2px #302417, 0 -1px 0 #ac8962, 0 2px 4px #0c1209;
}
.carry-loop::before {
  content: '';
  position: absolute;
  inset: -6px;
  border: 1px dashed #c1a17a;
  border-radius: inherit;
}
.pack-body {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: calc(96dvh - var(--handle-height) - 26px);
  box-sizing: border-box;
  border: 2px solid #394233;
  border-radius: 9% 9% 7% 7% / 34px 34px 52px 52px;
  padding: 0 var(--edge) clamp(20px, 3vh, 30px);
  background: var(--weave), linear-gradient(92deg, #414d39, #657356 5%, #58674d 23%, #56664b 70%, #4b5b43 96%, #374430);
  box-shadow: inset 3px 0 3px #baa78165, inset -4px -5px 5px #263020aa, inset 0 -11px 0 #43372570;
}
.pack-body::before {
  content: '';
  position: absolute;
  inset: 6px 8px 7px;
  border: 1px dashed #c7c49b80;
  border-radius: inherit;
  pointer-events: none;
}
.pack-body::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: linear-gradient(44deg, #735237 0 27px, #bd9a70 28px, #58432f 29px, transparent 31px) left bottom / 25% 14% no-repeat,
              linear-gradient(-44deg, #735237 0 27px, #bd9a70 28px, #58432f 29px, transparent 31px) right bottom / 25% 14% no-repeat;
}
.pack-flap {
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  min-height: clamp(66px, 10.4vh, 98px);
  margin: -2px calc(-1 * var(--edge) - 2px) 0;
  border: 2px solid #62442b;
  border-bottom: 5px solid #66482e;
  border-radius: 9% 9% 19% 19% / 27px 27px 34px 34px;
  background: var(--weave), radial-gradient(ellipse at 50% 0, #849070, #627153 67%, #4b5b43);
  box-shadow: inset 0 2px 2px #cfbc8790, inset 0 -2px #b2895e, 0 4px 4px #1b271894;
  z-index: 1;
}
.pack-flap::before {
  content: '';
  position: absolute;
  inset: 5px 5px 4px;
  border: 1px dashed #d2cda3bb;
  border-radius: inherit;
  pointer-events: none;
}
.pack-flap h2 {
  display: flex;
  align-items: center;
  gap: .38em;
  margin: 0;
  padding: .09em .67em .17em;
  color: #f4e3b3;
  background: linear-gradient(135deg, #514234, #594333 60%, #49382b);
  border: 1px solid #3c2f23;
  outline: 1px dashed #c39769;
  outline-offset: -4px;
  border-radius: 5px;
  box-shadow: 0 2px 3px #27302391;
  font: 500 clamp(23px, 3.3vw, 37px)/1.45 TianmuReading, "Kaiti SC", KaiTi, serif;
  letter-spacing: .11em;
  text-shadow: 0 1px #32261b;
}
.pack-flap h2 svg { width: 1em; height: 1em; stroke-width: 1.3; }
.leather-strap {
  position: absolute;
  top: -2px;
  bottom: -10px;
  width: clamp(17px, 2.8vw, 29px);
  border: 1px solid #513a25;
  border-radius: 2px 2px 40% 40% / 2px 2px 9px 9px;
  background: var(--leather);
  box-shadow: 1px 2px 3px #2725168c;
}
.leather-strap::before {
  content: '';
  position: absolute;
  inset: 0 3px 5px;
  border-inline: 1px dashed #d3ae7b9c;
}
.leather-strap.left { left: 15%; transform: rotate(2deg); }
.leather-strap.right { right: 15%; transform: rotate(-2deg); }
.leather-strap i {
  position: absolute;
  bottom: 12px;
  inset-inline: -4px;
  height: 13px;
  border: 3px solid #c3a669;
  border-top-color: #e3d096;
  border-bottom-color: #9e7b44;
  border-radius: 4px;
  box-shadow: 0 1px 2px #2d271a;
}
.leather-strap i::before {
  content: '';
  position: absolute;
  inset: -4px auto auto 46%;
  width: 3px;
  height: 9px;
  border-radius: 3px;
  background: var(--brass);
}
.flap-close {
  position: absolute;
  right: clamp(11px, 2.8vw, 30px);
  top: 50%;
  transform: translateY(-50%);
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  color: #f6ebca;
  cursor: pointer;
  border: 1px solid #b29c73;
  border-radius: 50%;
  background: #394a35;
  box-shadow: inset 0 0 0 3px #53644a, 0 1px 2px #17241991;
}
.outer-pockets {
  flex: none;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(8px, 1.6vw, 18px);
  padding: clamp(14px, 2vh, 20px) clamp(2px, 1.65vw, 18px) 12px;
}
.pocket {
  position: relative;
  min-width: 0;
  min-height: clamp(61px, 8vh, 73px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 20px 5px 8px;
  border: 1px solid #34432c;
  border-radius: 5px 5px 13px 13px;
  background: var(--weave), linear-gradient(92deg, #516146, #637154 15%, #637356 49%, #526349 86%, #45553d);
  box-shadow: inset 0 -2px 2px #b1b59364, 1px 3px 2px #283421ab;
  cursor: pointer;
}
.pocket::before {
  content: '';
  position: absolute;
  inset: 0 4px 3px;
  border: 1px dashed #bec7a177;
  border-top: 0;
  border-radius: inherit;
  pointer-events: none;
}
.pocket-flap {
  position: absolute;
  z-index: 1;
  inset: -2px -1px auto;
  height: 21px;
  border: 1px solid #48543c;
  border-radius: 3px 3px 32% 32% / 3px 3px 9px 9px;
  background: var(--weave), linear-gradient(#728162, #627255);
  box-shadow: 0 2px 2px #25311fd4;
}
.pocket-flap::before {
  content: '';
  position: absolute;
  inset: 2px 4px;
  border-bottom: 1px dashed #d0caa28a;
  border-radius: inherit;
}
.pocket-flap::after {
  content: '';
  position: absolute;
  width: 8px;
  height: 8px;
  top: 8px;
  left: calc(50% - 4px);
  border: 1px solid #6c5736;
  border-radius: 50%;
  background: var(--brass);
}
.woven-label {
  display: inline-flex;
  align-items: center;
  gap: .4em;
  color: #f7ecc8;
  font: 500 clamp(14px, 1.7vw, 18px)/1.35 TianmuReading, "Kaiti SC", KaiTi, serif;
  letter-spacing: .04em;
  padding: 2px .5em;
}
.pocket[aria-pressed="true"] {
  background: var(--weave), linear-gradient(100deg, #4b583b, #46583c 50%, #3a4c34);
}
.pocket[aria-pressed="true"] .pocket-flap {
  transform: translateY(-3px);
  box-shadow: 0 4px 2px #273520;
}
.pocket[aria-pressed="true"] .woven-label {
  color: #374430;
  background: #e8d7ad;
  border-radius: 2px;
  outline: 1px dashed #9f8c66;
  outline-offset: -2px;
}
.count-rivet {
  position: absolute;
  z-index: 2;
  inset: 3px 8px auto auto;
  min-width: 18px;
  padding: 0 2px;
  border: 1px solid #806d45;
  border-radius: 50%;
  color: #372d1c;
  background: var(--brass);
  font: 600 12px/17px system-ui, sans-serif;
}
.pack-mouth {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-radius: 13px 13px 17px 17px;
  background: #364330;
  border: 1px solid #35432f;
  border-top: 5px solid #313b2c;
  padding: 5px 5px 6px;
  box-shadow: 0 1px 1px #99a284, inset 0 3px 4px #1d251b;
}
.lining {
  overflow: auto;
  overscroll-behavior: contain;
  min-height: 0;
  border-radius: 6px 6px 9px 9px;
  color: #2c3c30;
  background: linear-gradient(92deg, #e4d8b8, #f3ecd6 3%, #f7efd9 65%, #eee3c6);
  scrollbar-color: #8a8061 #e9e0c6;
}
.rucksack button:focus-visible { outline: 3px solid #fff2be; outline-offset: 2px; }
@media (hover: hover) {
  .pocket:hover .woven-label { text-decoration: underline; text-underline-offset: .18em; }
  .flap-close:hover { background: #233a29; }
}
@keyframes open-pack { from { opacity: 0; transform: translateY(12px) scale(.984); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: no-preference) {
  .rucksack:not(.still) { animation: open-pack .28s ease-out both; }
  .rucksack:not(.still) .pocket-flap { transition: transform .16s ease-out; }
}
@media (max-width: 600px) {
  :global(dialog#field-backpack) { width: 99vw; padding: 6px 4px 10px; }
  .rucksack { --edge: 9px; --handle-height: 23px; }
  .pack-body { padding-bottom: 12px; border-radius: 25px 25px 18px 18px; max-height: calc(96dvh - 39px); }
  .pack-body::after { opacity: .65; background-size: 11px 11px; }
  .pack-flap { min-height: 58px; border-radius: 23px 23px 17% 17% / 19px 19px 17px 17px; }
  .leather-strap.left { left: 7%; }
  .leather-strap.right { right: 19%; }
  .outer-pockets { gap: 6px; padding: 12px 1px 9px; }
  .pocket { min-height: 56px; padding-bottom: 6px; }
  .pocket-flap { height: 17px; }
  .pocket-flap::after { top: 5px; }
  .woven-label svg { width: 14px; }
  .count-rivet { inset: 0 3px auto auto; }
  .pack-mouth { padding: 2px 2px 4px; }
}
@media (max-height: 480px) {
  .rucksack { --handle-height: 13px; }
  .pack-flap { min-height: 45px; }
  .pack-flap h2 { font-size: 21px; }
  .outer-pockets { padding-block: 9px 6px; }
  .pocket { min-height: 44px; padding-block: 13px 2px; }
  .pocket-flap { height: 12px; }
  .pocket-flap::after { top: 1px; }
}
</style>
