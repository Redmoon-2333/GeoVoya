<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ArrowUpRight, Compass, X } from 'lucide-vue-next'

const props = defineProps<{ scene: '03' | '08' | '10' }>()
const tours = {
  '03': {
    title: '遇见·西天目山（阳坡）',
    prompt: '沿阳坡进山，在场景目录中寻找柳杉、高峰塔院与老殿。转动视角，看看树冠怎样遮蔽古道。',
    poster: '/story/geography/forest-stone-steps.webp',
    caption: '导览配图 · 地理组提供的林间石阶',
    url: 'https://www.720yun.com/vr/267jezhavO4',
  },
  '08': {
    title: '柳杉衰退',
    prompt: '先看「初入杉林」，再到「亭畔枯杉」。沿树干向上看，哪些枝头还有绿叶？换个角度，比较树冠的空隙。',
    poster: '/lessons/tianmu/landmarks/cedar-12.webp',
    caption: '封面为研学团队拍摄的柳杉树干 · 全景由地理组提供',
    url: 'https://www.720yun.com/vr/316jegtasf1',
  },
  '10': {
    title: '孑遗植物保护',
    prompt: '走近海拔 1070 米的“五世同堂”银杏。转动视角寻找主干周围的新干，再与萌蘖示意对照。',
    poster: '/story/geography/ginkgo-leaf.webp',
    caption: '导览配图 · 银杏叶｜Merlin · CC BY 2.5',
    url: 'https://www.720yun.com/vr/e6bjegtasy8?scene_id=34995482',
  },
} as const
const tour = computed(() => tours[props.scene])
const open = ref(false)
const enterButton = ref<HTMLButtonElement>()
const closeButton = ref<HTMLButtonElement>()
async function toggle() {
  open.value = !open.value
  await nextTick()
  const control = open.value ? closeButton.value : enterButton.value
  control?.focus({ preventScroll: true })
}
</script>

<template>
  <section class="geography-tour" :aria-label="tour.title + '全景导览'">
    <div v-if="!open" class="tour-cover">
      <img :src="tour.poster" alt="" class="tour-poster">
      <div class="tour-copy">
        <span class="tour-kicker"><Compass :size="19" aria-hidden="true" /> 360° 实景漫游 · 地理组</span>
        <h3><span v-for="part in tour.title.split(/(?=（)/)" :key="part">{{ part }}</span></h3>
        <p>{{ tour.prompt }}</p>
        <div class="tour-actions">
          <button ref="enterButton" type="button" :aria-expanded="open" @click="toggle"><Compass :size="20" aria-hidden="true" />进入全景</button>
          <StudyLink v-if="scene==='03'" to="/geography/quadrat">开始样方调查 <ArrowUpRight :size="16"/></StudyLink>
          <a :href="tour.url" target="_blank" rel="noopener noreferrer">单独打开 <ArrowUpRight :size="16" aria-hidden="true" /></a>
        </div>
      </div>
      <small class="tour-credit">{{ tour.caption }}</small>
    </div>
    <div v-else class="tour-player">
      <div class="tour-toolbar">
        <span>{{ tour.title }}</span>
        <a :href="tour.url" target="_blank" rel="noopener noreferrer">单独打开 <ArrowUpRight :size="15" aria-hidden="true" /></a>
        <button ref="closeButton" type="button" :aria-expanded="open" @click="toggle"><X :size="16" aria-hidden="true" />收起全景</button>
      </div>
      <!-- 学生主动进入后再连接 720 云，收起或离开当前场景时随播放器一起卸载。 -->
      <iframe :src="tour.url" :title="tour.title" allow="fullscreen; gyroscope; accelerometer; xr-spatial-tracking" allowfullscreen></iframe>
      <p class="tour-help">画面没有显示？可用「单独打开」浏览全景，或收起后继续观察本页图像。</p>
    </div>
  </section>
</template>

<style scoped>
.geography-tour {
  --view-height:clamp(330px,54svh,650px);
  border-block:1px solid #c6ad785e;
  color:#f8edd3;background:#132a23;
}
.tour-cover {position:relative;isolation:isolate;min-height:var(--view-height);display:grid;align-content:center;overflow:hidden}
.tour-poster {position:absolute;z-index:-2;inset:0 0 0 auto;width:72%;height:100%;object-fit:cover;object-position:center 55%}
.tour-cover::before {content:"";position:absolute;z-index:-1;inset:0;background:linear-gradient(90deg,#11291ffb 14%,#11291ff2 34%,#11291fbf 49%,#11291f20 75%),linear-gradient(0deg,#091b17a8,transparent 22%)}
.tour-copy {padding:clamp(26px,4vw,70px);max-width:min(60%,48rem)}
.tour-kicker,.tour-actions,.tour-toolbar,.tour-actions :is(button,a),.tour-toolbar :is(button,a) {display:flex;align-items:center;gap:.5em}
.tour-kicker {color:#f1d79f;font:clamp(14px,1.1vw,18px) var(--kai);letter-spacing:.1em}
.tour-copy h3 {margin:.4em 0 .32em;font:400 clamp(32px,3.8vw,64px)/1.2 var(--brush);color:#fff4d8;text-wrap:balance}
.tour-copy h3 span {display:inline-block}
.tour-copy p {max-width:32em;margin:0;font:clamp(16px,1.3vw,21px)/1.7 var(--kai)}
.tour-actions {margin-top:clamp(18px,2.4vw,36px);gap:1.3em;flex-wrap:wrap}
.tour-actions button {border:1px solid #eed5a2;background:#ecd6a7;color:#20372a;padding:12px 22px;font:600 17px var(--kai);cursor:pointer}
.tour-actions button:hover {background:#ffeabf}
.tour-actions a,.tour-toolbar a {min-height:44px;color:#f0e6cf;font:16px var(--kai)}
.tour-credit {position:absolute;bottom:10px;right:18px;color:#fffae9;text-shadow:0 1px 4px #071910;font-size:12px}
.tour-toolbar {min-height:50px;padding:4px 16px;gap:18px;border-bottom:1px solid #b69e6b5c}
.tour-toolbar span {margin-right:auto;font:clamp(17px,1.5vw,23px) var(--kai)}
.tour-toolbar button {padding:7px 10px;min-height:40px;border:1px solid #a89571;background:transparent;color:inherit;cursor:pointer}
.geography-tour :is(button,a):focus-visible {outline:2px solid #f9e29a;outline-offset:3px}
.tour-help {margin:0;padding:8px 16px 12px;font:15px/1.5 var(--kai);color:#efdfbe}
.tour-player iframe {display:block;width:100%;height:calc(var(--view-height) - 50px);min-height:300px;border:0}
@media(max-width:700px){
  .tour-copy {max-width:100%;padding:34px 26px 54px}
  .tour-actions {gap:8px 18px;padding-inline:6px}
  .tour-poster {width:100%}
  .tour-cover::before {background:linear-gradient(90deg,#0e251aec 5%,#0e251acb 52%,#122c2290)}
  .tour-toolbar {flex-wrap:wrap;gap:4px 12px}
  .tour-credit {left:18px;text-align:right;line-height:1.3}
}
</style>
