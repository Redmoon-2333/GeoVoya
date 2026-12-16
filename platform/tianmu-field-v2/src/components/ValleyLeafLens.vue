<script setup lang="ts">
import { computed,ref,watchEffect } from 'vue'
import { drawCloseup,type Family } from '../rendering/woodland/leafStudies'

const studies=[
  {kind:'cedar',name:'柳杉',where:'站在山口，沿左侧溪岸看',look:'枝梢下垂，像一小串毛刷。',tip:'仰头看，几层平展的枝条围着同一根主干。靠近后找红褐树皮上长条形的裂隙。短叶逐枚向内弯，并不像松针那样扎成束。'},
  {kind:'ginkgo',name:'银杏',where:'越过信匣，向门楼东边看',look:'长柄托着一把小扇子。',tip:'顺着叶柄看，细脉从扇底向外分叉。短枝常挤着好几把扇子。再往树脚看，主干旁还有向上伸的小干。'},
  {kind:'oak',name:'细叶青冈',where:'从山口走向岔路，留意右坡',look:'找一片长卵形的亮叶，看看齿从哪里开始。',tip:'叶子基部平滑，上部才有细锯齿，尖端渐渐收窄。它的灰褐色树干不高，树冠在高树下横着铺开。'},
  {kind:'bamboo',name:'毛竹',where:'站在岔路，往茶棚方向看',look:'先看竿上的节，再看末梢几片狭长叶。',tip:'靠近地面的节密，往上渐疏。一串细枝接在竹节处，末枝常带两到四片披针形小叶。毛竹是禾本科，不是乔木。'},
] as const satisfies readonly {kind:Family;name:string;where:string;look:string;tip:string}[]
const page=ref(0)
const current=computed(()=>studies[page.value]!)
const drawing=ref<HTMLCanvasElement>()
watchEffect(()=>{
  const kind=current.value.kind
  const c=drawing.value?.getContext('2d')
  if(!c)return
  c.clearRect(0,0,c.canvas.width,c.canvas.height)
  drawCloseup(c,kind)
})
</script>

<template>
  <section class="leaf-study" aria-label="辨树手记">
    <div class="leaf-tabs" role="group" aria-label="选择对照植物">
      <button v-for="(s,i) in studies" :key="s.kind" :aria-pressed="i===page" @click="page=i">{{ s.name }}</button>
    </div>
    <div class="leaf-sheet" aria-live="polite">
      <canvas ref="drawing" width="680" height="428" role="img" :aria-label="current.name+'枝叶示意：'+current.look"></canvas>
      <div><small>{{current.where}}</small><h2>{{current.look}}</h2></div>
    </div>
    <p>{{current.tip}}</p>
    <small class="leaf-note">图为放大示意。山径按天目山不同林带复原，位置和尺度经过压缩。老大树王是枯死的柳杉，旧照里重叠的枝叶不能单凭一张照片定种。</small>
  </section>
</template>

<style scoped>
.leaf-study{padding-top:14px}
.leaf-study .leaf-tabs{display:grid;grid-template-columns:1fr 1fr 1.35fr 1fr;gap:4px}
.leaf-study .leaf-tabs button{padding:6px 0;font:600 15px var(--serif);min-height:42px;letter-spacing:0}
.leaf-sheet{display:grid;grid-template-columns:1.22fr 1fr;align-items:center;gap:12px;margin-top:14px;padding:10px 5px 0 0;border-block:1px solid #9b8d6860;background:linear-gradient(110deg,#faf4d7b0,transparent)}
.leaf-sheet canvas{height:auto;width:100%;min-width:0}
.leaf-sheet h2{font:600 18px/1.52 var(--serif);margin:5px 0 12px;color:#24483f}
.leaf-sheet small{color:#73502e;font-size:13px}
.leaf-study p{line-height:1.7;letter-spacing:.01em}
.leaf-study .leaf-note{display:block;color:#625835;margin-top:12px;font:13px/1.58 var(--serif)}
@media(max-width:450px){.leaf-study .leaf-tabs button{font-size:14px}.leaf-sheet{grid-template-columns:1fr 1fr;gap:7px}.leaf-sheet h2{font-size:16px}.leaf-study p{font-size:14px}.leaf-study{padding-top:10px}}
@media(min-width:630px) and (max-height:500px){
 .leaf-study{display:grid;grid-template-columns:min(34%,267px) 1fr;gap:6px 16px;padding-top:7px}
 .leaf-study .leaf-tabs{grid-column:1/-1}
 .leaf-sheet{grid-row:2/5;display:block;margin:0;padding:0;border:none}
 .leaf-sheet canvas{height:clamp(86px,33dvh,150px);object-fit:contain}
 .leaf-sheet h2{font-size:15px;line-height:1.4;margin:0}
 .leaf-sheet small,.leaf-study .leaf-note{font-size:13px}
 .leaf-study p,.leaf-study .leaf-note{margin-top:0;line-height:1.52}
 .leaf-study p{font-size:15px}
}
</style>
