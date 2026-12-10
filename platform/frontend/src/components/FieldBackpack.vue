<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowRight, Check, Leaf, LockKeyhole, MapPinned, ScrollText, Sprout, X } from 'lucide-vue-next'
import { recordKey } from '../account'
import { localProducts } from '../course/chapters'
import { methods } from '../course/methods'
import { backpackOpen, checkPlantScroll, plantBagOpen, plantGiftOpen, plantScrollClaimed } from '../course/plantBook'
import { collectedWeatherVolumes, weatherVolumes, weatherVolumeTarget } from '../course/weatherVolumes'
import { useStudyModules } from '../modules'
import LocalProductMark from './LocalProductMark.vue'

type Pocket = 'plants' | 'weather' | 'products'
const pockets = [
  {id:'products', name:'物产袋', icon:MapPinned},
  {id:'plants', name:'图鉴袋', icon:Leaf},
  {id:'weather', name:'藏卷袋', icon:ScrollText},
] as const
const route = useRoute()
const {methodCount} = useStudyModules()
const canReceive = computed(()=>methodCount.value === methods.default_route.length)
const pocket = ref<Pocket>('plants'), products = ref<number[]>([])
const pack = ref<HTMLDialogElement>(), heading = ref<HTMLElement>(), atlasAction = ref<HTMLButtonElement>()
const loading = ref(false), readError = ref(false), returning = ref(false)
const still = ref(false)
const active = computed(()=>backpackOpen.value && !plantBagOpen.value && !plantGiftOpen.value)
watch(backpackOpen,open=>{if(!open)returning.value=false})
const gathered = computed(()=>weatherVolumes.filter(volume=>collectedWeatherVolumes.value.includes(volume.id)))
const counts = computed(()=>({plants:Number(plantScrollClaimed.value),weather:gathered.value.length,products:products.value.length}))
const query = computed(()=>route.query.demo ? {demo:route.query.demo} : {})
function readProducts() {
  try {
    const saved:unknown=JSON.parse(localStorage.getItem(recordKey('geovoya:local-products')) || '[]')
    return Array.isArray(saved) ? localProducts.flatMap((_,idx)=>saved.includes(idx)?[idx]:[]) : []
  } catch { return [] }
}
async function refreshAtlas(){
  loading.value=true
  try { await checkPlantScroll(); readError.value=false }
  catch { readError.value=true }
  finally { loading.value=false }
}
watch(active, async open=>{
  if(!open){pack.value?.close();return}
  products.value=readProducts()
  try{still.value=localStorage.getItem('geovoya:story-motion')==='off'}catch{still.value=false}
  pack.value?.showModal()
  await refreshAtlas()
  await nextTick()
  if(!active.value)return
  if(returning.value && atlasAction.value)atlasAction.value.focus({preventScroll:true})
  else heading.value?.focus({preventScroll:true})
  returning.value=false
})
function openAtlas(){
  returning.value=true
  if(plantScrollClaimed.value)plantBagOpen.value=true
  else if(canReceive.value)plantGiftOpen.value=true
}
function closePack(){
  backpackOpen.value=false
  void nextTick(()=>document.getElementById('field-bag-trigger')?.focus({preventScroll:true}))
}
function follow(event:MouseEvent){
  if(!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)backpackOpen.value=false
}
</script>
<template>
  <dialog id="field-backpack" ref="pack" :class="{still}" aria-labelledby="backpack-heading" @cancel.prevent="closePack">
    <div class="pack-top">
      <h2 id="backpack-heading" ref="heading" tabindex="-1">研学背包</h2>
      <button class="pack-close" aria-label="合上背包" @click="closePack"><X :size="20"/></button>
    </div>
    <div class="pack-layout">
      <div class="pack-gear" role="group" aria-label="背包分袋">
        <img src="/story/field-backpack.webp" alt="带皮扣、黄铜搭扣和前袋的帆布考察背包" width="840" height="840">
        <button v-for="item in pockets" :key="item.id" class="cloth-tab" :class="'pocket-'+item.id" :aria-label="item.name" :aria-description="'已收藏 '+counts[item.id]+' 件'" :aria-pressed="pocket===item.id"
          aria-controls="pocket-pages" @click="pocket=item.id"><component :is="item.icon" :size="16"/>{{item.name}}<small v-if="counts[item.id]" class="stitch-count" :title="'已收藏 '+counts[item.id]">{{counts[item.id]}}</small></button>
      </div>
      <section id="pocket-pages" class="pack-journal" :aria-label="pockets.find(p=>p.id===pocket)?.name">
        <div :key="pocket" class="pocket-sheet">
          <template v-if="pocket==='plants'">
            <header class="sheet-heading"><small>第二章 · 寻幽径</small><h3>植物图鉴</h3></header>
            <div class="atlas-entry">
              <div class="atlas-mini" aria-hidden="true"><span><Sprout :size="23" :stroke-width="1.1"/>植物图鉴</span></div>
              <div><h4>天目山植物图鉴</h4><p>六种植物的辨识图页，可续写图文观察。</p>
                <span v-if="!loading && !readError" class="entry-state"><component :is="plantScrollClaimed ? Check : canReceive ? ScrollText : LockKeyhole" :size="15"/>{{plantScrollClaimed ? '已收入背包' : canReceive ? '通关礼待领取' : '尚未解锁'}}</span>
              </div>
            </div>
            <div class="sheet-actions">
              <span v-if="loading" role="status">正在查看图鉴……</span>
              <template v-else-if="readError"><p role="status">暂时无法读取图鉴。</p><button @click="refreshAtlas">重新读取</button></template>
              <button v-else-if="plantScrollClaimed || canReceive" ref="atlasAction" @click="openAtlas">{{plantScrollClaimed?'翻开植物图鉴':'领取植物图鉴'}}<ArrowRight :size="16"/></button>
              <template v-else><p>望闻问切 · 已完成 {{methodCount}} / {{methods.default_route.length}} 道入门题</p><RouterLink :to="{path:'/',query,hash:'#activity-methods'}" @click="follow">去望闻问切<ArrowRight :size="16"/></RouterLink></template>
            </div>
          </template>
          <template v-else-if="pocket==='weather'">
            <header class="sheet-heading"><small>第三章 · 望秋山</small><h3>山野藏卷</h3></header>
            <p class="inventory-count">已收入 {{gathered.length}} / {{weatherVolumes.length}} 卷</p>
            <ul v-if="gathered.length" class="volume-slips"><li v-for="vol in gathered" :key="vol.id">
              <RouterLink :to="weatherVolumeTarget(vol.id)" @click="follow"><span class="tiny-scroll" :class="vol.id" aria-hidden="true"></span><span><strong>{{vol.title}}</strong><small>{{vol.subtitle}}</small></span><ArrowRight :size="16"/></RouterLink></li></ul>
            <p v-else class="empty-pocket">藏卷袋还是空的。去《山间寒暖录》的卷阁，挑一卷收下。</p>
            <div class="sheet-actions"><RouterLink :to="weatherVolumeTarget()" @click="follow">前往山野藏卷<ArrowRight :size="16"/></RouterLink></div>
          </template>
          <template v-else>
            <header class="sheet-heading"><small>第一章 · 访山珍</small><h3>临安物产</h3></header>
            <p class="inventory-count">已收藏 {{products.length}} / {{localProducts.length}} 件</p>
            <ul v-if="products.length" class="product-tags"><li v-for="idx in products" :key="idx"><LocalProductMark :index="idx"/><span><small>{{localProducts[idx]!.group}}</small><strong>{{localProducts[idx]!.name}}</strong></span></li></ul>
            <p v-else class="empty-pocket">还没有收藏物产。在竹匾中辨认临安三宝，选中后即可收藏。</p>
            <div class="sheet-actions"><RouterLink :to="{path:'/',query,hash:'#experience-02'}" @click="follow">回到临安竹匾<ArrowRight :size="16"/></RouterLink></div>
          </template>
        </div>
      </section>
    </div>
  </dialog>
</template>
<style scoped>
#field-backpack{
  position:fixed;inset:0;margin:auto;width:min(970px,94vw);max-width:100vw;max-height:min(90svh,820px);box-sizing:border-box;
  padding:clamp(16px,3.5vw,38px);overflow:auto;overscroll-behavior:contain;color:#f2ecd6;background:
  radial-gradient(ellipse at 23% 48%,#475948 0,transparent 50%),linear-gradient(130deg,#253e31,#172b23 73%);
  border:1px solid #9f9471;border-radius:5px;box-shadow:0 18px 70px #050c08a0;font:16px/1.55 var(--kai,serif)
}
#field-backpack::backdrop{background:#06170fcc;backdrop-filter:blur(4px)}
.pack-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:clamp(9px,2.3vh,22px);gap:16px}
.pack-top h2{font:400 clamp(27px,3.3vw,42px)/1.1 var(--kai,serif);margin:0;color:#f5e7bc}
.pack-top h2:focus{outline:0}.pack-close{border:1px solid #9eab84;border-radius:50%;width:42px;height:42px;display:grid;place-items:center;color:#efdfb9;background:#223c30;cursor:pointer}
.pack-layout{display:grid;grid-template-columns:minmax(0,1.04fr) minmax(0,1fr);align-items:center;gap:clamp(18px,4vw,48px)}
.pack-gear{position:relative;width:100%;max-width:455px;justify-self:center;isolation:isolate}
.pack-gear>img{width:100%;height:auto;display:block;filter:drop-shadow(3px 11px 8px #09110b70)}
.cloth-tab{position:absolute;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:40px;white-space:nowrap;
  border:1px solid #5c5738;outline:1px dashed #8d7850;outline-offset:-4px;border-radius:2px 5px 3px 2px;padding:7px 11px;
  color:#2a392a;background:repeating-linear-gradient(0deg,#00000008 0 1px,transparent 1px 3px),#dbcfac;box-shadow:1px 3px 4px #18241980;
  font:600 clamp(12px,1.25vw,16px)/1.3 var(--kai,serif);cursor:pointer;transform:translate(-50%,-50%)}
.cloth-tab[aria-pressed=true]{color:#fff3d2;background-color:#334c39;outline-color:#d7bc7d;border-color:#dbc790}
.stitch-count{position:absolute;top:-9px;right:-6px;display:grid;place-items:center;min-width:20px;height:20px;padding:0 3px;border-radius:50%;font:600 12px/1 sans-serif;color:#382d19;border:1px solid #795d34;background:#e7c58b;box-shadow:0 1px 3px #0e190d66}
.cloth-tab:focus-visible,.pack-close:focus-visible,.sheet-actions :focus-visible,.volume-slips a:focus-visible{outline:3px solid #dda855;outline-offset:3px}
.pocket-products{top:44%;left:50%}.pocket-plants{top:80%;left:30%}.pocket-weather{top:80%;left:68%}
.pack-journal{position:relative;min-width:0;align-self:stretch;display:flex;align-items:center;padding:clamp(20px,3.1vw,38px);
  border-left:5px solid #ad8b5b;background:linear-gradient(90deg,#daca9f,#f1e7ca 4%,#f5edd6 90%,#ebdfbd);color:#2c4031;
  box-shadow:3px 3px #cbb891,5px 5px #776d52,6px 8px 10px #101a1055}
.pocket-sheet{width:100%}.sheet-heading{border-bottom:1px solid #b3a483;padding-bottom:12px}.sheet-heading small,.entry-state,.inventory-count{color:#586248}
.sheet-heading h3{font:500 clamp(26px,2.7vw,36px)/1.22 var(--kai,serif);margin:4px 0;color:#263d2f}
.atlas-entry{display:flex;align-items:center;gap:clamp(12px,1.9vw,24px);padding:22px 0}
.atlas-entry h4{font:500 clamp(18px,1.7vw,24px)/1.3 var(--kai,serif);margin:0;color:#293e2e}
.atlas-entry p,.sheet-actions p,.empty-pocket{margin:7px 0 12px}.entry-state{display:inline-flex;align-items:center;gap:4px;font-size:.88rem}
.atlas-mini{position:relative;flex:0 0 63px;padding:5px;background:linear-gradient(90deg,#3b513e,#526953 45%,#294b38);color:#f5deaa;border-block:6px solid #9c8050;box-shadow:2px 3px 5px #6e654b5e}
.atlas-mini span{display:flex;align-items:center;gap:5px;writing-mode:vertical-rl;margin:auto;padding:8px 2px;letter-spacing:.1em;font:600 15px/1.1 var(--kai,serif)}
.sheet-actions{padding-top:14px;border-top:1px solid #b6a98a}.sheet-actions a,.sheet-actions button{display:inline-flex;min-height:40px;align-items:center;gap:8px;background:#2a4837;color:#fff2ce;border:1px solid #526445;border-radius:2px;padding:7px 12px;font:inherit;text-decoration:none;cursor:pointer}
.inventory-count{font-size:.9rem;margin:14px 0}.empty-pocket{padding:10px 0 18px;color:#475541}
.volume-slips,.product-tags{list-style:none;padding:0;margin:6px 0 19px}.volume-slips a{display:flex;align-items:center;gap:12px;text-decoration:none;color:#294434;padding:8px 2px;border-bottom:1px dotted #ac9e77}.volume-slips a>svg{margin-left:auto}
.volume-slips small,.product-tags small{display:block;font-size:.78rem;color:#615d45}.tiny-scroll{width:17px;height:32px;border-radius:4px;border-block:3px solid #9a7b51;background:linear-gradient(90deg,#a89567,#f1e3bb 40%,#c9b789 80%,#978054);transform:rotate(-8deg)}
.tiny-scroll::after{content:"";display:block;margin-top:11px;height:4px;background:#647647}.tiny-scroll.figures::after{background:#427379}.tiny-scroll.notes::after{background:#a86349}
.product-tags{display:flex;flex-wrap:wrap;gap:8px}.product-tags li{display:flex;align-items:center;gap:6px;padding:5px 10px;border-left:3px solid #997849;background:#e2d6b1}.product-tags svg{width:30px;height:30px}.product-tags strong{font-size:1rem}
@keyframes pocket-reveal{from{opacity:.35;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes unpack{from{opacity:0;transform:translateY(9px) rotate(-1deg)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:no-preference){#field-backpack:not(.still) .pocket-sheet{animation:pocket-reveal .22s ease-out}#field-backpack[open]:not(.still) .pack-gear{animation:unpack .28s ease-out}.cloth-tab{transition:color .15s,background-color .15s}}
@media(max-width:680px){
  #field-backpack{padding:15px;max-height:93svh;width:min(94vw,470px)}
  .pack-layout{grid-template-columns:1fr;gap:14px}.pack-top{margin-bottom:3px}.pack-top h2{font-size:27px}
  .pack-gear{width:min(245px,62vw,36svh)}.cloth-tab{padding:6px 8px;min-height:34px;gap:2px}.cloth-tab svg{width:13px}
  .pack-journal{min-height:210px;padding:16px 20px}.sheet-heading{padding-bottom:6px}.sheet-heading h3{font-size:24px}
  .atlas-entry{padding:13px 0}.atlas-mini{flex-basis:45px}.atlas-mini span{font-size:12px;padding:3px 0}.atlas-mini svg{width:17px;height:17px}
  .sheet-actions{padding-top:9px}.empty-pocket{padding:4px 0 12px}
}
</style>
