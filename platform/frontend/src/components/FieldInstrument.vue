<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onBeforeUnmount, ref } from 'vue'
import type { StoryScene } from '../course/chapters'
import { demoCatalog } from '../demoCatalog'
import { localState } from '../localState'
import RegionAtlas from './RegionAtlas.vue'
const LocalPanorama=defineAsyncComponent(()=>import('./LocalPanorama.vue'))
const props=defineProps<{scene:StoryScene; entries:[string,string][]}>()
const emit=defineEmits<{observe:[text:string]}>()
const pick=ref(-1), flip=ref(false), amount=ref(50), panorama=ref(false), guess=ref(-1)
const tray = ref<HTMLElement>()
let trayFrame = 0
let manualTurn = false
let trayEntered = false
function followTray() {
  cancelAnimationFrame(trayFrame)
  trayFrame = requestAnimationFrame(() => {
    if (!tray.value || manualTurn || document.querySelector('.story-journey')?.classList.contains('story-still')) return
    const top = tray.value.getBoundingClientRect().top
    if (top < 0 || top > innerHeight) return
    if (top >= innerHeight * .45) trayEntered = true
    if (!trayEntered) return
    const reverse = top < innerHeight * .28
    if (flip.value !== reverse) { flip.value = reverse; pick.value = -1 }
  })
}
function turnTray() { manualTurn = true; flip.value = !flip.value; pick.value = -1 }
onMounted(() => { if (props.scene.code === '02') window.addEventListener('scroll', followTray, { passive:true }) })
onBeforeUnmount(() => { window.removeEventListener('scroll', followTray); cancelAnimationFrame(trayFrame) })
const active=computed(()=>props.entries[pick.value])
function select(i:number){pick.value=i;const item=props.entries[i];if(item)emit('observe',item.join(' · '))}
const pantryShapes=[
'M12 40Q10 13 48 6Q49 39 12 40ZM12 40L39 16',
'M11 43L24 12L29 6L40 43ZM15 35L35 33M20 26L31 24',
'M26 9C4 8 4 42 23 45C46 51 54 15 32 9L27 7ZM27 12Q19 29 26 43',
'M26 5Q49 22 36 41Q23 53 14 39Q7 26 26 5ZM26 11Q18 27 21 39',
'M16 23Q12 7 29 11Q45 5 43 21Q43 40 27 43Q11 42 16 23ZM28 11L35 3',
'M8 34Q2 20 17 11Q38 0 46 16Q57 33 38 42Q18 51 8 34ZM15 30Q12 20 23 15Q38 9 41 22Q43 33 30 37Q19 40 15 30Z']
const pantryColors=['#688953','#bea269','#936440','#dfce9e','#a65044','#90a759']
const productCollection=localState<number[]>('local-products',[])
function collectProduct(){if(pick.value>=0 && !productCollection.value.includes(pick.value))productCollection.value.push(pick.value)}
const stand=ref(0), beam=ref('')

const route=[
 ['禅源寺','约 325–350 m','chanyuan.webp'],['三里亭','约 640 m','tianmu-forest-1.webp'],['七里亭','约 960 m','qili.webp'],['开山老殿','约 1020–1100 m','']]
const site=computed(()=>route[Math.max(0,pick.value)]!)
const slopes=[['谷底','易积水','风弱','黏重'],['山腰缓坡','排水通畅','避强风','土层疏松'],['山脊','易干燥','迎风','土层薄']]
const soilIndex=ref(-1)
const ph=[[400,5.46],[800,5.23],[1000,4.51],[1300,3.94],[1500,3.94]]
function soil(i:number){soilIndex.value=i;emit('observe','土壤文献样地 '+ph[i]![0]+' m，pH '+ph[i]![1]+'（2022年6月，0–20 cm）')}
const landmarks='/lessons/tianmu/landmarks/'
function travel(i:number){pick.value=i;emit('observe',route[i]!.slice(0,2).join(' · '))}
function extend(){emit('observe','竹鞭机制示意：'+(amount.value>54?'竹鞭已越过地表林缘':'竹鞭仍在竹林一侧'))}
</script>
<template>
<RegionAtlas v-if="scene.code==='01'" @located="emit('observe',$event)"/>
<div v-else-if="scene.code==='02'">
<div ref="tray" class="harvest" :key="String(flip)"><button v-for="i in (flip?[3,4,5]:[0,1,2])" :key="i" @click="select(i)"><svg viewBox="0 0 54 52" width="48" height="46" aria-hidden="true"><path :d="pantryShapes[i]" :fill="pantryColors[i]" stroke="#634e32" stroke-width="1.6"/></svg>{{ entries[i]![0] }}</button></div>
<button @click="turnTray">翻转竹匾 · {{ flip?'看老三宝':'看新三宝' }}</button><p aria-live="polite">{{ active?.[1] || '点选物产，辨认原植物与取用部位。' }}</p>
<button v-if="active" :disabled="productCollection.includes(pick)" @click="collectProduct">{{ productCollection.includes(pick) ? '已收藏' : '收藏这件物产' }}</button><p v-if="productCollection.length">我的物产图鉴 · {{productCollection.map(i=>entries[i]?.[0]).join('、')}}</p><details v-if="pick===2"><summary>山核桃经济林图鉴</summary><p>采收果实、取食种仁。调查时比较林地坡度、覆盖和经营方式，记录哪些位置可能发生水土流失。</p></details><div class="scroll-crossings"><a class="story-product" href="#scene-06">天目青顶 · 看茶园</a><a class="story-product" href="#scene-10">白果 · 看古银杏</a></div>
</div>
<div v-else-if="scene.code==='03' || scene.code==='08'">
<figure class="lens"><img :src="scene.code==='03'?'/story/geography/forest-stone-steps.webp':'/story/geography/exposed-tree-bark.webp'" alt="地理组提供的观察照片"><button class="pin" style="left:46%;top:44%" @click="select(1)">{{ scene.code==='03'?'树干 · 栽杉故事':'树皮裸露处' }}</button></figure>
<p v-if="active">{{ active[1] }}</p>
<button @click="panorama=!panorama">{{ panorama?'收起':'进入' }}林地全景</button>
<LocalPanorama v-if="panorama" :panorama="demoCatalog.panorama_samples[0]!" @hotspot="emit('observe',$event.title+' · '+$event.prompt)"/>
<template v-if="scene.code==='08'"><p>点选海拔，读取土样酸碱度</p><div class="ph-bars"><button v-for="([h,v],i) in ph" :key="h" :style="{height:(v!*9+30)+'px'}" @click="soil(i)">{{ h }} m</button></div>
<p v-if="soilIndex>=0">pH {{ ph[soilIndex]![1] }}</p><small>地理组 V11 · L04 表 2，2022 年 6 月，0–20 cm。样地与照片中的树未建立对应关系。</small></template></div>
<div v-else-if="scene.code==='04'"><figure class="lens"><img :src="site[2]?landmarks+site[2]:'/story/geography/temple-context.webp'" :alt="site[2]?site[0]:'地理组寺院环境配图，建筑待核'"></figure>
<div v-if="pick===3" class="hall-section"><svg viewBox="0 0 360 150" aria-label="老殿建筑观察方法示意"><path d="M15 62Q98 64 178 12Q267 64 345 62L325 78H35Z" fill="#53675a"/><path d="M58 79V141M303 79V141" stroke="#875e42" stroke-width="12"/><g role="button" aria-label="观察梁架" tabindex="0" @click="beam='横梁跨过柱间，上部屋架将屋顶荷载传给柱子。'" @keydown.enter="beam='横梁跨过柱间，上部屋架将屋顶荷载传给柱子。'"><rect x="52" y="72" width="255" height="17" fill="#b29461"/><text x="150" y="85">观察梁架</text></g><g role="button" tabindex="0" aria-label="查看匾额线索" @click="beam='交接稿记录“大树堂”匾名线索，原匾位置和文字待核。'" @keydown.enter="beam='交接稿记录“大树堂”匾名线索，原匾位置和文字待核。'"><rect x="126" y="96" width="106" height="28" fill="#dbc692"/><text x="143" y="115">匾额线索</text></g></svg><small>建筑观察示意 · 老殿实景待补</small><p aria-live="polite">{{beam}}</p></div>
<label>沿古道移动 · {{ site[0] }} {{ site[1] }}<input type="range" min="0" max="3" :value="Math.max(0,pick)" @input="travel(Number(($event.target as HTMLInputElement).value))"></label>
<small>地点顺序与海拔据地理组 V11。三里亭为沿线环境照；老殿使用寺院环境配图。</small><details v-if="pick===3"><summary>翻阅「大树堂」史料线索</summary><p>交接稿将匾名与郁达夫游记相联系。建筑年代、游记引文及匾额照片待核。</p></details></div>
<div v-else-if="scene.code==='06'"><div class="slope-map"><svg viewBox="0 0 420 180" preserveAspectRatio="none" aria-hidden="true"><path fill="#879a75" d="M0 120Q60 185 105 138T230 86T345 25L420 72V180H0Z"/><path fill="#4e7256" d="M0 155Q55 175 110 148T245 95T345 40L420 86V180H0Z"/></svg><button v-for="(s,i) in slopes" :key="s[0]" class="pin" :style="{left:[13,51,82][i]+'%',top:[78,48,19][i]+'%'}" @click="pick=i;guess=-1">{{ s[0] }}</button></div><template v-if="pick>=0"><p>排水 · {{ slopes[pick]![1] }}　风 · {{ slopes[pick]![2] }}　土壤 · {{ slopes[pick]![3] }}</p><button @click="guess=pick;select(pick)">在这里种茶</button></template><p v-if="guess>=0" aria-live="polite">{{ entries[guess]![1] }}</p><small>候选坡地为教学示意。</small><a href="#scene-02">返回物产图鉴</a></div>
<div v-else-if="scene.code==='07' && scene.images"><div class="photo-wipe"><img :src="scene.images[1]!.src" alt="团队拍摄的老大树王"><img :src="scene.images[0]!.src" alt="2010 年老大树王" :style="{clipPath:'inset(0 '+(100-amount)+'% 0 0)'}"><i :style="{left:amount+'%'}"></i></div><label>拖动分界线 · 历史影像／团队影像<input v-model.number="amount" type="range" @input="emit('observe','对照老大树王历史影像与团队记录，视角不同。')"></label></div>
<div v-else-if="scene.code==='09'"><svg viewBox="0 0 400 195" class="botany" aria-label="竹鞭与阔叶林边界剖面"><rect width="400" height="110" fill="#c7d6ac"/><rect y="110" width="400" height="85" fill="#806647"/><g stroke="#4c7055" stroke-width="6"><path v-for="x in [22,52,93,135]" :key="x" :d="'M'+x+' 110l-7 -91m6 68l18 -21m-20 0l-13 -18'"/></g><path d="M210 0V195" stroke="#f3e4bd" stroke-dasharray="4 5"/><path d="M10 136Q66 153 120 137T233 145T375 136" fill="none" stroke="#f1cc73" stroke-width="8" pathLength="100" :stroke-dasharray="amount+' 101'"/><path v-if="amount>65" d="M246 146q-2 -23 4 -50q8 11 3 48" fill="#e5c181"/><text x="274" y="50">阔叶林</text></svg><label>拖动观察竹鞭越界<input v-model.number="amount" type="range" min="5" max="100" @input="extend"></label><label>切换林分结构<select v-model.number="stand"><option :value="0">阔叶林</option><option :value="1">竹阔混交林</option><option :value="2">毛竹林</option></select></label>
<svg class="botany" viewBox="0 0 400 68" aria-label="林分结构示意"><g v-for="i in 11" :key="i"><template v-if="stand===2 || (stand===1 && i%2===0)"><path :d="'M'+(i*33)+' 65l-3 -52m3 37l12 -13m-14 -8l-7 -8'" fill="none" stroke="#557750" stroke-width="4"/></template><template v-else><path :d="'M'+(i*33)+' 65V30'" stroke="#785e46" stroke-width="5"/><ellipse :cx="i*33" :cy="26+i%3*4" rx="20" ry="16" fill="#638562"/></template></g></svg>
<small>林分结构为示意图。地下茎繁殖机制示意 · 不代表扩张速度。</small></div>
<div v-else-if="scene.code==='10'"><svg viewBox="0 0 400 190" class="botany" aria-label="古杏萌蘖和种子幼苗繁殖示意"><rect width="400" height="190" fill="#e0ddbc"/><path d="M0 140H400V190H0" fill="#978063"/><path d="M48 147Q74 124 74 14h33q-8 95 7 131l-22 -11 -26 14Z" fill="#625947"/><path d="M106 142q17 -19 21 -64m-8 42 24 -21M280 139v-47m0 20 -18 -15m18 8 18 -14" fill="none" stroke="#51774a" stroke-width="5"/><ellipse cx="280" cy="143" rx="9" ry="5" fill="#d5ae66"/><g v-for="(x,i) in [124,280]" :key="x" tabindex="0" role="button" :aria-label="entries[i]![0]" @click="select(i)" @keydown.enter="select(i)"><circle :cx="x" cy="125" r="21" fill="#f6edcbba" stroke="#805f3e"/><text :x="x" y="131" text-anchor="middle">{{ i+1 }}</text></g></svg><p>{{ active?.[1] || '点选树干基部与种子幼苗，比较新枝的来处。' }}</p><small>更新机制示意</small><a href="#scene-02">返回白果图鉴</a></div>
</template>
<style scoped>
.harvest{display:flex;justify-content:space-evenly;gap:4px;border:8px double #927043;border-radius:48%;padding:32px 10px;background:repeating-linear-gradient(45deg,#ccac76 0 3px,#e2c898 3px 6px);animation:tray .35s ease-out}.harvest button{border:0;background:#f8edcd;color:#453b2f;border-radius:50%;padding:10px}.harvest svg{display:block;margin:auto}.hall-section svg{width:100%;background:#e7dfca}.hall-section [role=button]{cursor:pointer}.harvest b{display:block;font-size:25px}@keyframes tray{from{transform:rotateX(65deg)}}.lens,.slope-map,.photo-wipe{position:relative;margin:0;overflow:hidden}.lens img,.photo-wipe img{display:block;width:100%;height:clamp(210px,28vw,360px);object-fit:cover}.slope-map{height:185px;background:#dee5d0}.slope-map svg,.photo-wipe img:nth-child(2){position:absolute;inset:0;width:100%;height:100%}.pin{position:absolute;transform:translate(-50%,-50%);box-shadow:0 1px 8px #182d2960}.photo-wipe i{position:absolute;inset-block:0;border-left:3px solid #fff3bf}.botany{width:100%;display:block}.botany [role=button]{cursor:pointer}.ph-bars{display:flex;align-items:end;gap:3px}.ph-bars button{flex:1;font-size:12px;padding:2px}.field-scroll input[type=range]{width:100%;min-height:35px}@media(prefers-reduced-motion:reduce){.harvest{animation:none}}
</style>
