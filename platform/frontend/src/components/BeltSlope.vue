<script setup lang="ts">
import {ref, computed} from 'vue'
const belts=['常绿阔叶林','常绿—落叶阔叶混交林','落叶阔叶林','落叶针叶混交林']
const labels=['700 m 以下','850–1100 m','1100–1380 m','1380–1506 m']
const placed=ref<number[]>([-1,-1,-1,-1]), chosen=ref(-1), message=ref('先选一个植被带，再把它放到对应的海拔。')
const solved=computed(()=>placed.value.every((v,i)=>v===i))
const emit=defineEmits<{record:[text:string]}>()
function put(slot:number,item:number){if(item<0 || item>3 || placed.value.includes(item))return
  if(item!==slot){message.value='再比较一下这个海拔的水热条件。';return}
  placed.value[slot]=item;chosen.value=-1;message.value=belts[item]+'已归位。'
  if(solved.value)emit('record','完成西天目山四带重建，比较了不同海拔的森林组成。')
}
function drop(slot:number,event:DragEvent){const value=event.dataTransfer?.getData('application/x-geovoya-belt');if(value)put(slot,Number(value))}
</script>
<template><section class="belt-lab"><h4>在剖面上重建四个植被带</h4><div class="belt-bank"><button v-for="i in [2,0,3,1]" :key="i" :disabled="placed.includes(i)" :aria-pressed="chosen===i" draggable="true" @dragstart="chosen=i;$event.dataTransfer?.setData('application/x-geovoya-belt',String(i))" @click="chosen=i">{{belts[i]}}</button></div><div class="belt-slope"><button v-for="i in [3,2,1,0]" :key="i" @dragover.prevent @drop.prevent="drop(i,$event)" @click="put(i,chosen)">{{labels[i]}} · {{placed[i]===i?belts[i]:'放入植被带'}}</button></div><p aria-live="polite">{{solved?'四带已重建。继续对照气温、水分和土壤资料，解释林相分异。':message}}</p><small>沿用地理组 V11 带谱名称。700–850 m 为资料所列区间之间的过渡段。</small></section></template>
<style scoped>.belt-bank,.belt-slope{display:grid;gap:6px}.belt-bank{grid-template-columns:1fr 1fr}.belt-slope{padding:14px 5%;margin-block:12px;background:linear-gradient(152deg,#dbe5cf 0 28%,#94af83 28% 50%,#628267 50% 75%,#41654e 75%)}.belt-slope button{justify-self:start}.belt-slope button:nth-child(1){margin-left:22%}.belt-slope button:nth-child(2){margin-left:15%}.belt-slope button:nth-child(3){margin-left:7%}</style>
