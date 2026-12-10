<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowRight, ArrowUpRight, Leaf, MapPinned, ScrollText, Sprout } from 'lucide-vue-next'
import { recordKey } from '../account'
import { localProducts } from '../course/chapters'
import { methods } from '../course/methods'
import { backpackOpen, checkPlantScroll, plantBagOpen, plantGiftOpen, plantScrollClaimed } from '../course/plantBook'
import { collectedWeatherVolumes } from '../course/weatherVolumes'
import { useStudyModules } from '../modules'
import BackpackShell from './BackpackShell.vue'
import BackpackWeather from './BackpackWeather.vue'
import LocalProductMark from './LocalProductMark.vue'
import PlantBag from './PlantBag.vue'

const pockets = [
  {id:'plants', name:'图鉴袋', icon:Leaf},
  {id:'products', name:'物产袋', icon:MapPinned},
  {id:'weather', name:'藏卷袋', icon:ScrollText},
] as const
type Pocket = typeof pockets[number]['id']
const pocket = ref<Pocket>('plants')
const pack = ref<HTMLDialogElement>()
const atlas = ref<InstanceType<typeof PlantBag>>()
const weatherReader = ref<InstanceType<typeof BackpackWeather>>()
const atlasAction = ref<HTMLButtonElement>()
const loading = ref(false), readError = ref(false), still = ref(false)
const products = ref<number[]>([])
const route = useRoute()
const {methodCount} = useStudyModules()
const canReceive = computed(()=>methodCount.value === methods.default_route.length)
const counts = computed(()=>({plants:Number(plantScrollClaimed.value),weather:collectedWeatherVolumes.value.length,products:products.value.length}))
const query = computed(()=>route.query.demo ? {demo:route.query.demo} : {})
const visible = computed(()=>backpackOpen.value && !plantGiftOpen.value)
let focusAfterReward = false

function readProducts() {
  try {
    const saved:unknown = JSON.parse(localStorage.getItem(recordKey('geovoya:local-products')) || '[]')
    return localProducts.flatMap((_, idx)=>Array.isArray(saved) && saved.includes(idx) ? [idx] : [])
  } catch { return [] }
}
async function refreshAtlas(){
  loading.value = true
  try { await checkPlantScroll(); readError.value = false }
  catch { readError.value = true }
  finally { loading.value = false }
}
watch(plantBagOpen, open=>{if(open) pocket.value = 'plants'}, {flush:'sync'})
watch(visible, async open=>{
  if (!open) { pack.value?.close(); return }
  products.value = readProducts()
  try { still.value = localStorage.getItem('geovoya:story-motion') === 'off' } catch { still.value = false }
  pack.value?.showModal()
  if (!plantBagOpen.value) pack.value?.querySelector<HTMLElement>('#backpack-heading')?.focus({preventScroll:true})
  await refreshAtlas()
  await nextTick()
  if (focusAfterReward && visible.value && !plantBagOpen.value) atlasAction.value?.focus({preventScroll:true})
  focusAfterReward = false
})
function openAtlas(){
  if (plantScrollClaimed.value) plantBagOpen.value = true
  else if (canReceive.value) {
    focusAfterReward = true
    plantGiftOpen.value = true
  }
}
function returnToAtlasPocket(){
  plantBagOpen.value = false
  void nextTick(()=>atlasAction.value?.focus({preventScroll:true}))
}
function switchPocket(next:Pocket){
  if (next === pocket.value) return
  const change = ()=>{ plantBagOpen.value = false; pocket.value = next }
  if (atlas.value) atlas.value.requestLeave(change, '切换分袋')
  else change()
}
function closePack(){
  const close = ()=>{
    plantBagOpen.value = false
    backpackOpen.value = false
    void nextTick(()=>document.getElementById('field-bag-trigger')?.focus({preventScroll:true}))
  }
  if (atlas.value) atlas.value.requestLeave(close, '合上背包')
  else close()
}
function escape(){
  if (atlas.value) atlas.value.escape()
  else if (!weatherReader.value?.backToList()) closePack()
}
function follow(event:MouseEvent){
  if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) closePack()
}
</script>
<template>
  <dialog id="field-backpack" ref="pack" aria-labelledby="backpack-heading" @cancel.prevent="escape">
    <BackpackShell :pockets="pockets" :pocket="pocket" :counts="counts" :still="still" @pocket="switchPocket" @close="closePack">
      <section id="pocket-pages" :aria-label="pockets.find(item=>item.id===pocket)?.name">
        <PlantBag v-if="plantBagOpen" ref="atlas" @back="returnToAtlasPocket"/>
        <BackpackWeather v-else-if="pocket==='weather'" ref="weatherReader" @follow="follow"/>
        <template v-else-if="pocket==='plants'">
          <div class="atlas-in-pocket">
            <button class="book-cover" type="button" :disabled="loading || readError || (!plantScrollClaimed && !canReceive)"
              :aria-label="plantScrollClaimed ? '从封面翻阅图鉴' : canReceive ? '揭开图鉴封面领取通关礼' : '尚未解锁的图鉴封面'" @click="openAtlas">
              <span class="jacket-frame"><Sprout :size="38" :stroke-width="1.2"/><strong>植物图鉴</strong><span>西天目山</span></span>
            </button>
            <div class="atlas-label">
              <small>第二章 · 寻幽径</small><h3>天目山植物图鉴</h3>
              <p>翻阅六种山林植物的辨识图页，也可以添上自己的照片和野外记录。</p>
              <span v-if="loading" role="status">正在读取图鉴……</span>
              <template v-else-if="readError"><p role="status">暂时无法读取图鉴。</p><button class="read-button" @click="refreshAtlas">重新读取</button></template>
              <div v-else-if="plantScrollClaimed || canReceive" class="atlas-actions">
                <button ref="atlasAction" class="read-button" @click="openAtlas">{{plantScrollClaimed?'翻开植物图鉴':'领取植物图鉴'}}<ArrowRight :size="16"/></button>
                <RouterLink class="source-link" :to="{path:'/',query,hash:'#activity-methods'}" @click="follow">回到望闻问切<ArrowUpRight :size="15"/></RouterLink>
              </div>
              <template v-else><span class="unlock-note">望闻问切 · 已完成 {{methodCount}} / {{methods.default_route.length}} 道入门题</span>
                <RouterLink class="source-link" :to="{path:'/',query,hash:'#activity-methods'}" @click="follow">去望闻问切<ArrowUpRight :size="15"/></RouterLink>
              </template>
              <small v-if="canReceive && !plantScrollClaimed && !loading" class="unlock-note">通关礼待领取</small>
            </div>
          </div>
        </template>
        <template v-else>
          <header class="specimen-title"><div><small>第一章 · 访山珍</small><h3>临安物产</h3></div><span>已收藏 {{products.length}} / {{localProducts.length}} 件</span></header>
          <ul v-if="products.length" class="product-tags">
            <li v-for="idx in products" :key="idx">
              <LocalProductMark :index="idx"/><div><small>{{localProducts[idx]!.group}}</small><h4>{{localProducts[idx]!.name}}</h4><p>{{localProducts[idx]!.description}}</p></div>
            </li>
          </ul>
          <p v-else class="empty-pocket">物产袋还是空的。在临安竹匾中选中一件物产，点「收藏这件物产」即可收进来。</p>
          <RouterLink class="source-link" :to="{path:'/',query,hash:'#experience-02'}" @click="follow">回到临安竹匾<ArrowUpRight :size="15"/></RouterLink>
        </template>
      </section>
    </BackpackShell>
  </dialog>
</template>
<style scoped>
#pocket-pages{min-width:0;padding:clamp(16px,3vw,34px);color:#293e32;line-height:1.65;overflow-wrap:anywhere}
.atlas-in-pocket{display:flex;align-items:center;gap:clamp(22px,4vw,54px);padding:clamp(8px,1.6vw,20px) 0}
.book-cover{appearance:none;border:0;font:inherit;position:relative;flex:0 0 clamp(110px,17vw,190px);aspect-ratio:0.77;display:grid;padding:10px 9px 12px 16px;box-sizing:border-box;transform:rotate(-3deg);color:#f2dfa7;
  border-radius:3px 7px 5px 3px;border-left:6px solid #34412a;background:linear-gradient(90deg,#394e3f 2%,#68785b 4%,#3d503e 7%,transparent 10%),linear-gradient(145deg,#304c39ee,#344730a8),url('/lessons/mountain-weather/assets/fern.jpg') center / cover;
  box-shadow:1px 2px #c8b997,2px 4px #eee2c2,3px 6px #86785b,2px 8px 10px #4f412d45}
.book-cover:enabled{cursor:pointer}.book-cover:disabled{opacity:1;cursor:default}
.jacket-frame{border:1px solid #cbbb876f;outline:1px solid #b5a57855;outline-offset:-5px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(2px,1vw,11px)}
.jacket-frame strong{font:500 clamp(19px,2.45vw,30px)/1.4 var(--kai,serif);letter-spacing:.08em}.jacket-frame span,.atlas-label>small,.specimen-title small,.product-tags small{font-size:.85rem;letter-spacing:.1em}.jacket-frame span{color:#eddeb8}
.atlas-label{min-width:0;max-width:34em}.atlas-label>small,.specimen-title small,.product-tags small,.unlock-note,.specimen-title>span{color:#5e654f}
.atlas-label h3,.specimen-title h3{margin:4px 0;font:500 clamp(22px,2.7vw,32px)/1.3 var(--kai,serif);color:#263d2f}
.atlas-label p,.empty-pocket{margin:10px 0 15px}.unlock-note{display:block;font-size:.9rem}.atlas-label .read-button{margin:4px 0}
.atlas-actions{display:flex;align-items:center;flex-wrap:wrap;gap:4px 16px}
.read-button,.source-link{min-height:42px;box-sizing:border-box;display:inline-flex;align-items:center;gap:8px;font:inherit;cursor:pointer}
.read-button{padding:7px 16px;background:#2e4838;border:1px solid #526047;border-radius:3px;color:#fff4d5}.source-link{color:#3e573f;text-decoration:underline;text-underline-offset:4px}
#pocket-pages :focus-visible{outline:2px solid #865d2a;outline-offset:3px}
.specimen-title{display:flex;align-items:baseline;justify-content:space-between;gap:12px;border-bottom:1px solid #ad9b74;padding-bottom:8px}.specimen-title>span{font-size:.86rem}
.product-tags{list-style:none;padding:0;margin:0 0 8px;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:0 20px}
.product-tags li{display:flex;align-items:center;gap:14px;border-bottom:1px dashed #ad9b7499;padding:14px 0}.product-tags svg{flex:0 0 56px;width:56px;height:56px}.product-tags h4{font:500 20px/1.3 var(--kai,serif);margin:0}.product-tags p{margin:4px 0 0;font-size:.96rem}
@media(max-width:560px){
  .atlas-in-pocket{gap:15px;align-items:flex-start}.book-cover{flex-basis:clamp(78px,22vw,115px);padding:6px 5px 8px 8px}.jacket-frame svg{width:22px;height:22px}.jacket-frame strong{font-size:15px}.jacket-frame span{font-size:10px}
  .atlas-label p{margin:6px 0;line-height:1.55}.atlas-label h3{font-size:21px}.specimen-title{align-items:end}
}
@media(max-width:360px){
  #pocket-pages{padding:13px}.atlas-in-pocket{gap:12px}.atlas-label h3{font-size:18px}
  .jacket-frame strong{writing-mode:vertical-rl;letter-spacing:.06em;line-height:1.1}.jacket-frame svg{width:14px;height:14px}.jacket-frame span{font-size:9px}
}
</style>
