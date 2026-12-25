<script setup lang="ts">
import { computed, ref } from 'vue'
import { localState } from '../localState'

const rounds = [
  [
    ['平均多度','每个已查分样方平均有多少个该类群的个体。','Nᵢ / Q'],
    ['密度','每单位面积有多少个该类群的个体。','Nᵢ / A'],
    ['相对密度','该类群密度占同层各类群密度总和的百分比。','Dᵢ / ΣₖDₖ × 100%'],
    ['频度','出现这个类群的分样方占全部已查分样方的百分比。','qᵢ / Q × 100%'],
    ['相对频度','该类群频度占全部类群频度总和的百分比。','Fᵢ / ΣₖFₖ × 100%'],
  ], [
    ['盖度','地上部分垂直投影占样方面积的百分比。','aᵢ / A × 100%'],
    ['相对盖度','该种盖度占同层各物种盖度总和的百分比。','Cᵢ / ΣₖCₖ × 100%'],
    ['乔木显著度','单位样地面积上该类群所有树木的胸高断面积之和。','Σⱼgᵢⱼ / A'],
    ['相对显著度','该类群显著度占所有乔木类群显著度总和的百分比。','Doᵢ / ΣₖDoₖ × 100%'],
  ], [
    ['乔木层重要值','相对密度、相对频度和相对显著度的均值。','(RDᵢ + RFᵢ + RDoᵢ) / 3'],
    ['灌木或草本层重要值','相对密度、相对频度和相对盖度的均值。','(RDᵢ + RFᵢ + RCᵢ) / 3'],
  ],
] as const
function shuffled(count: number) {
  const values = Array.from({length:count}, (_,i) => i)
  for (let i=count-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1))
    const other = values[j]!
    values[j] = values[i]!
    values[i] = other
  }
  if (values.every((value,i)=>value===i)) values.push(values.shift()!)
  return values
}
const state=localState('quadrat-formulas-v1', {
  round:0, orders:rounds.map(r=>shuffled(r.length)),
  paired:rounds.map(r=>r.map(()=>-1)), first: [-1,-1,-1], attempts:[0,0,0],
  mastered:rounds.map(r=>r.map(()=>false)),
})
const active=ref<number|null>(null), notice=ref('')
const index=computed(()=>state.value.round)
const deck=computed(()=>rounds[index.value]!)
const pairs=computed(()=>state.value.paired[index.value]!)
const mastered=computed(()=>state.value.mastered[index.value]!)
const score=computed(()=>state.value.first.reduce((n,v)=>n+Math.max(0,v),0))
const progress=computed(()=>state.value.mastered.flat().filter(Boolean).length)
function changeRound(i:number){state.value.round=i;active.value=null;notice.value=''}
function pair(term:number, formula:number){
  if (!Number.isInteger(formula) || formula<0 || formula>=deck.value.length || mastered.value[term] || mastered.value[formula]) return
  const prior=pairs.value.indexOf(formula)
  if(prior>=0) pairs.value[prior]=-1
  pairs.value[term]=formula
  active.value=null
  notice.value=deck.value[term]![0]+' 已配对 '+deck.value[formula]![2]
}
function drop(term:number,e:DragEvent){
  const value=e.dataTransfer?.getData('text/plain')
  if(value && /^\d+$/.test(value)) pair(term,Number(value))
}
function submit(){
  const missing=pairs.value.filter(v=>v<0).length
  if(missing){notice.value='本轮还有 '+missing+' 项待配对。';return}
  const right=pairs.value.filter((v,i)=>v===i).length
  state.value.attempts[index.value] = (state.value.attempts[index.value] ?? 0) + 1
  if(state.value.first[index.value]===-1) state.value.first[index.value]=right
  pairs.value.forEach((v,i)=>{if(v===i) mastered.value[i]=true})
  active.value=null
  notice.value=right===deck.value.length?'本轮全部配对正确。':'本轮正确 '+right+' / '+deck.value.length+'。带 ✓ 的配对已正确，请调整其余配对。'+['注意分母是已查格数还是调查面积。','注意区分枝叶的投影面积和树干的胸高断面积。','先区分乔木层与灌草层。'][index.value]
}
</script>

<template>
  <details class="formula-book">
    <summary>练习 · 名词与公式配对</summary>
    <p>先点名词，再选公式，也可以把公式拖到名词上。拿不准字母的含义时，展开下方的「符号说明」。</p>
    <nav aria-label="公式轮次"><button v-for="(_,i) in rounds" :key="i" :aria-pressed="index===i" @click="changeRound(i)">第 {{ i+1 }} 轮</button></nav>
    <div class="formula-grid">
      <div><div v-for="(card,i) in deck" :key="card[0]" class="term" @dragover.prevent @drop.prevent="drop(i,$event)">
        <button :disabled="mastered[i]" :aria-pressed="active===i" @click="active=i"><b>{{ mastered[i]?'✓ ':'' }}{{ card[0] }}</b><small>{{ card[1] }}</small><span v-if="pairs[i]!>=0">{{ deck[pairs[i]!]![2] }}</span></button>
        <button v-if="pairs[i]!>=0 && !mastered[i]" class="undo" :aria-label="'撤销'+card[0]+'的配对'" @click="pairs[i]=-1">撤销</button>
      </div></div>
      <div><button v-for="f in state.orders[index]" :key="f" :draggable="!mastered[f]" :disabled="mastered[f]" class="formula" @dragstart="$event.dataTransfer?.setData('text/plain',String(f))" @click="active===null ? notice='请先点选一个名词，再选对应的公式。' : pair(active,f)">{{ deck[f]![2] }}</button></div>
    </div>
    <button @click="submit">核对本轮</button> <span>首次答对 {{ score }} / 11 · 累计答对 {{ progress }} / 11</span>
    <p role="status">{{ notice }}</p>
    <details><summary>符号说明</summary><p>Nᵢ 是类群个体数，Q 是已查分样方总数，qᵢ 是该类群出现的格数，A 是调查总面积，aᵢ 是垂直投影面积，gᵢⱼ 是单株胸高断面积。D、F、C、Do 分别表示密度、频度、盖度、显著度，R 表示相对值，Σ 表示求和。</p></details>
  </details>
</template>

<style scoped>
.formula-book {margin-top:1.4rem;border-top:1px solid #b5a784;padding-top:1rem;color:#243c30}
summary {cursor:pointer;font-weight:600}nav {display:flex;gap:6px}.formula-grid {display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:12px;margin:.8rem 0}
button {padding:.5em .8em;color:#294635;background:#faf6e7;border:1px solid #b4ac91;cursor:pointer;font:inherit}
button[aria-pressed=true] {background:#315442;color:#fff6df}button:disabled {background:#e4e5d4;color:#4b614d;cursor:default}
.term {display:flex;margin-bottom:4px}.term>button:first-child,.formula {width:100%;text-align:left}.term small,.term span {display:block;margin-top:.25em}.term span,.formula {font-variant-numeric:tabular-nums}.formula {min-height:46px;margin-bottom:4px}.undo {font-size:.78em}.formula-book :focus-visible {outline:2px solid #905b37;outline-offset:1px}
@media(max-width:600px) {.formula-grid {grid-template-columns:1.2fr 1fr;gap:5px}.formula,.term button {padding:.45em}.term {flex-wrap:wrap}}
</style>
