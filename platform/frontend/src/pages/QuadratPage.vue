<script setup lang="ts">
import { computed, ref } from 'vue'
import ModuleSubnav from '../components/ModuleSubnav.vue'
import QuadratPlot from '../components/QuadratPlot.vue'
import QuadratMeasure from '../components/QuadratMeasure.vue'
import QuadratAnalysis from '../components/QuadratAnalysis.vue'
import trees from '../course/quadrat-trees.json' with { type: 'json' }
import { localState } from '../localState'
import { recordKey } from '../account'
import { downloadText } from '../curriculum'

type Phase='boundary'|'survey'|'area'|'analysis'
const state=localState('sanliting-quadrat-v1',{
  phase:'boundary' as Phase, site:'', stakes:0, canopy:[false,false,false], estimate:null as number|null,
  active:1, surveyed:[] as number[], step:0, submitted:0, answer:'', reflection:'', saved:'',
})
const message=ref(''),guess=ref(''),observer=ref(0),canopyView=ref(false),estimate=ref(state.value.estimate??50)
const selected=ref<[number,number]>([1,1]),layer=ref<'tree'|'shrub'|'herb'>('tree'),manual=ref(false)
const phases:Record<Phase,string>={boundary:'选地定界',survey:'逐株踏查',area:'扩样绘图',analysis:'全样地分析'}
const siteChoices=['均一林段','道路与林窗交界','溪沟两侧']
const all=trees.filter(t=>t.id!==26)
const guided=all.filter(t=>t.id<=10)
const finished=computed(()=>state.value.surveyed.length===10)
const side=computed(()=>Math.min(4,state.value.step+1))
const rows=computed(()=>all.filter(r=>r.x<=side.value&&r.y<=side.value))
const cellRows=computed(()=>trees.filter(r=>r.x===selected.value[0]&&r.y===selected.value[1]))
const stages=[1,2,3,4].map(n=>{
  const inside=all.filter(t=>t.x<=n&&t.y<=n)
  return {area:25*n*n,count:new Set(inside.filter(r=>r.id!==36).map(r=>r.name)).size,plants:inside.length}
})
const curve=computed(()=>stages.slice(0,state.value.submitted))
const plotX=(area:number)=>44+area/400*380
const plotY=(count:number)=>150-count*18
const line=computed(()=>curve.value.map(r=>plotX(r.area)+','+plotY(r.count)).join(' '))
const fieldReady=computed(()=>state.value.stakes===5 && state.value.estimate!==null)
const canopyOffsets=[[0,0],[31,14],[-21,29]]
const canopyCrowns=[[27,45,36],[70,10,35],[125,36,43],[178,9,32],[205,56,35],[242,29,41],[100,95,34],[0,115,35],[184,126,32],[71,157,36],[144,161,33],[239,148,43]]
const steps=[
  ['踏查选地','选择坡向、坡位与干扰状况相近，林分结构均一的地段，避开道路、溪沟和林窗。'],
  ['确定最小面积','从同一起点扩展取样范围，累计新出现的类群。曲线趋缓时可讨论参考面积。中亚热带常绿阔叶林经验范围为400～800 m²。'],
  ['定界分格','以水平距离测定20 m边长，分成16个5 m × 5 m方格。在坡地上，水平距离＝斜距×cos坡角。'],
  ['登记概况','三里亭附近，119.442343°E、30.331074°N，海拔630 m，东82°坡向，坡度21°，黄化红壤。'],
  ['逐株调查乔木','本表起测胸径5 cm。依次核对树号、类群、亚层、高度、胸径、两个方向的冠幅和长势。'],
  ['调查林下层','教材示意在8处设2 m × 2 m灌木样方和1 m × 1 m草本样方。本次表格只有乔木层实测数据。'],
  ['核对原始表','26号记录的是第(4,3)格已查、无达标木；36号为死亡、无法鉴定。冠幅“/”为未记录。'],
  ['统计解释','比较类群在样地的株数、出现格数与断面积。核对图形引用的原表行，并解释取样范围的限制。'],
]
function go(phase:Phase){state.value.phase=phase;message.value='';canopyView.value=false}
function stake(i:number){
  if(state.value.site!==siteChoices[0]){message.value='先确定一个生境均一的调查林段。';return}
  const k=state.value.stakes
  if(k===5)return
  if(i!==k%4){message.value='沿水平边依次标记甲、乙、丙、丁，最后回到甲闭合。';return}
  state.value.stakes++;message.value=k===4?'边界已闭合，水平面积 400 m²。':'已落桩。'
}
function visit(i:number){observer.value=i;state.value.canopy[i]=true;canopyView.value=true;message.value=''}
function saveEstimate(){state.value.estimate=estimate.value;canopyView.value=false}
function inspect(id:number){
  const t=trees.find(r=>r.id===id);if(!t)return
  selected.value=[t.x,t.y]
  if(id<=10){state.value.active=id;message.value=''}
  else message.value=id+' 号属于其余 25 株预填记录。'
}
function saveTree(id:number){if(!state.value.surveyed.includes(id))state.value.surveyed.push(id)}
function saveStep(){
  const n=side.value, expected=stages[n-1]!.count
  if(String(guess.value).trim()===''||Number(guess.value)!==expected){message.value='请再核对类群，把不同格内的同名记录合并，排除无法鉴定的个体。';return}
  state.value.submitted=n;message.value='已描点：'+25*n*n+' m²，累计 '+expected+' 个可鉴定类群。';guess.value=''
}
function nextArea(){state.value.step++;message.value='';guess.value=''}
const journal=computed(()=> '三里亭1号样地 · 水平面积400 m²（16格）。郁闭度估测'+state.value.estimate+'%，原表80%。完成'+state.value.surveyed.length+'/10株踏查。嵌套扩样：'+curve.value.map(r=>r.area+' m² / '+r.count+'类群').join('，')+'。判断：'+state.value.answer+'。'+state.value.reflection.trim())
function saveJournal(){
  state.value.saved=journal.value
  try {
    const key = recordKey('geovoya:scene-field-notes')
    const notes = JSON.parse(localStorage.getItem(key) || '{}') as Record<string,string>
    notes['topic-05A'] = journal.value
    const value = JSON.stringify(notes)
    localStorage.setItem(key,value)
    window.dispatchEvent(new StorageEvent('storage',{key,newValue:value}))
    message.value='已收录到终章科考手记。'
  } catch {
    message.value='未能写入终章手记，请导出本次调查。'
  }
}
</script>
<template>
<section class="quadrat-lab">
  <header class="quad-heading"><div><p>西天目山 · 群落样方调查</p><h2>三里亭一号样地</h2></div><button :aria-expanded="manual" @click="manual=!manual">{{manual?'收起调查步骤':'完整调查步骤'}}</button></header>
  <ModuleSubnav/>
  <div v-if="manual" class="quad-manual"><ol><li v-for="[title,body] in steps" :key="title"><b>{{title}}</b><p>{{body}}</p></li></ol><button @click="manual=false">回到调查</button></div>
  <nav class="quad-tabs" aria-label="样方调查环节"><button v-for="(name,phase) in phases" :key="phase" :aria-current="state.phase===phase?'step':undefined" :disabled="(phase==='survey'||phase==='area')&&!fieldReady || phase==='analysis'&&!finished" @click="go(phase)">{{name}}</button></nav>
  <template v-if="state.phase!=='analysis'">
    <div class="quad-spread">
      <QuadratPlot :phase="state.phase" :stakes="state.stakes" :active="state.active" :surveyed="state.surveyed" :side="side" :layer="layer" @stake="stake" @tree="inspect" @cell="(x,y)=>selected=[x,y]"/>
      <article class="quad-leaf">
        <template v-if="state.phase==='boundary'">
          <h3>{{state.stakes<5?'在坡地上围出样方':'仰视林冠，估测郁闭度'}}</h3>
          <template v-if="state.stakes<5">
            <p>林段位于海拔630 m的东向坡。从三处候选生境中选一处，让样方里的植被具有可比性。</p>
            <div class="quad-choices"><button v-for="s in siteChoices" :key="s" :aria-pressed="state.site===s" @click="state.site=s;message=s===siteChoices[0]?'林分与坡位相近，可以在这块林段定界。':s===siteChoices[1]?'路缘受踩踏与光照影响，林窗改变冠层结构，请重新选址。':'溪沟两侧的坡向或水分条件可能不同，请重新选址。'">{{s}}</button></div>
            <div class="field-register"><div><small>样地尺寸</small><b>20 × 20 m</b></div><div><small>基本格</small><b>5 × 5 m</b></div><div><small>坡度</small><b>21°</b></div></div>
            <p class="slope-correction">边长取水平距离。沿最大坡降方向量一边时，斜距约 21.42 m。</p>
            <footer class="boundary-status">
              <div class="stake-count"><strong>角桩 {{Math.min(4,state.stakes)}} / 4</strong><span>{{state.stakes===4?'待闭合':'尚未闭合'}}</span></div>
              <ol aria-label="角桩进度"><li v-for="(n,i) in ['甲','乙','丙','丁']" :key="n" :class="{set:i<state.stakes}">{{n}}{{i<state.stakes?' ✓':''}}</li></ol>
              <p>{{state.site!==siteChoices[0]?'先选定调查林段。':state.stakes===4?'回到图中甲桩，检查边界闭合。':'下一步：在图上定位'+['甲','乙','丙','丁'][state.stakes]+'桩。'}}</p>
              <p v-if="message" class="quad-feedback" aria-live="polite">{{message}}</p>
            </footer>
          </template>
          <template v-else>
            <p>从三个模拟观察点比较冠层与林窗，再给出整块样地的估值。重复覆盖只计一次。</p>
            <div class="quad-choices"><button v-for="i in 3" :key="i" @click="visit(i-1)">仰视点 {{i}}{{state.canopy[i-1]?' ✓':''}}</button></div>
            <svg v-if="canopyView" viewBox="0 0 245 145" class="canopy" role="img" :aria-label="'观察点'+(observer+1)+'的冠层教学示意'"><rect width="245" height="145" fill="#d4dfcc"/><g :transform="'translate('+canopyOffsets[observer]!.join(' ')+')'"><circle v-for="([x,y,r],i) in canopyCrowns" :key="i" :cx="x" :cy="y" :r="r" :fill="i%2?'#4d7658':'#2e5945'" opacity=".91"/></g></svg>
            <label>整块样地郁闭度估值　{{estimate}}%<input v-model.number="estimate" type="range" min="0" max="100"/></label>
            <button :disabled="!state.canopy.every(Boolean)" @click="saveEstimate">提交估值</button>
            <p v-if="state.estimate!==null">你的估测 {{state.estimate}}% · 原表记录 80%。</p>
            <div class="quad-choices" v-if="fieldReady"><button @click="go('survey')">开始逐株踏查 →</button><button @click="go('area')">开展扩样实验</button></div>
          </template>
        </template>
        <template v-if="state.phase==='survey'">
          <h3>逐株测量</h3><p>沿（1，1）→（1，2）→（1，3）格踏查。其余25株使用原表预填数据。</p>
          <div class="tree-index"><button v-for="r in guided" :key="r.id" :aria-label="'调查'+r.id+'号树'" :aria-pressed="state.active===r.id" @click="inspect(r.id)">{{r.id}}{{state.surveyed.includes(r.id)?'✓':''}}</button></div>
          <QuadratMeasure :id="state.active" :completed="state.surveyed.includes(state.active)" @save="saveTree"/>
          <button v-if="finished" @click="go('analysis')">核对全样地，分析数据 →</button><span v-else>已录入 {{state.surveyed.length}} / 10 株</span>
        </template>
        <template v-if="state.phase==='area'">
          <h3>扩大样方，累计类群</h3><p>从（1，1）格起向外扩成正方形。每个类群只计一次，原表中“壳斗科”保留科级鉴定。</p>
          <b>当前 {{side*5}} m × {{side*5}} m · {{side*side}} 格</b>
          <ul class="taxa-list"><li v-for="n in [...new Set(rows.map(t=>t.name))]" :key="n">{{n}} <strong>{{rows.filter(t=>t.name===n).length}} 株</strong></li></ul>
          <template v-if="state.submitted<side"><label>累计可鉴定类群数<input v-model="guess" type="number" min="0" step="1"/></label><button @click="saveStep">核对并描点</button></template>
          <button v-else-if="side<4" @click="nextArea">扩至 {{(side+1)*5}} m × {{(side+1)*5}} m →</button>
          <p v-else>已完成四级扩样。全样地计35株，其中1株死亡且无法鉴定。</p>
        </template>
        <p v-if="state.phase!=='boundary' || state.stakes>=5" class="quad-feedback" aria-live="polite">{{message}}</p>
      </article>
    </div>
    <div v-if="state.stakes>=5" class="quad-gridbar"><label>格内叠加<select v-model="layer"><option value="tree">乔木层 · 5 m 基本格</option><option value="shrub">灌木层 · 2 m 示意</option><option value="herb">草本层 · 1 m 示意</option></select></label><small>地理组原表仅调查乔木；灌草方格为方法示意。</small></div>
    <section v-if="state.phase==='area'" class="curve-spread">
      <figure><figcaption>种—面积曲线 <small>按可鉴定类群归并</small></figcaption>
        <svg viewBox="0 0 460 195" role="img" :aria-label="'累计面积与类群数：'+curve.map(r=>r.area+'平方米、'+r.count+'类群').join('；')">
          <g v-for="n in [0,2,4,6]" :key="n"><path :d="'M44 '+plotY(n)+'H428'" stroke="#a6b99a66"/><text x="30" :y="plotY(n)+4">{{n}}</text></g>
          <text x="8" y="20">类群数</text><path d="M44 24V150H428" stroke="#82734b" fill="none"/>
          <polyline :points="line" fill="none" stroke="#427455" stroke-width="3"/>
          <g v-for="r in stages" :key="r.area"><text :x="plotX(r.area)" y="169" text-anchor="middle">{{r.area}}</text></g>
          <g v-for="r in curve" :key="r.area"><circle :cx="plotX(r.area)" :cy="plotY(r.count)" r="5" fill="#935e36"/><text :x="plotX(r.area)" :y="plotY(r.count)-9" text-anchor="middle">{{r.count}}</text></g>
          <text x="370" y="190">面积 / m²</text>
        </svg>
      </figure>
      <div><h3>判断取样范围</h3><p>比较每次增加的面积与新出现的类群。判断林段的代表性还需要结合地形和群落均一程度。</p>
        <template v-if="state.submitted===4"><label>根据本次结果<select v-model="state.answer"><option value="">选择判断</option><option>新增类群总体趋少，可作参考，但不能唯一确定最小面积</option><option>只要达到400 m²就能代表任意森林</option></select></label>
          <p v-if="state.answer && !state.answer.startsWith('新增')">这只是一块样地的一条嵌套扩样路线。请重新判断。</p>
          <label>观察依据<textarea v-model="state.reflection" rows="2" placeholder="比较两个面积级别的类群数变化"></textarea></label>
          <button :disabled="!state.answer.startsWith('新增')||!state.reflection.trim()" @click="saveJournal">记入调查手记</button></template><p v-else>完成四次描点后记录判断。</p>
      </div>
    </section>
    <details v-if="state.phase!=='boundary'" class="quad-sheet"><summary>查阅16格原始调查表</summary>
      <label>选取样格<select :value="selected.join(',')" @change="selected=($event.target as HTMLSelectElement).value.split(',').map(Number) as [number,number]"><option v-for="i in 16" :key="i" :value="[(i-1)%4+1,Math.floor((i-1)/4)+1].join(',')">（{{(i-1)%4+1}}，{{Math.floor((i-1)/4)+1}}）</option></select></label>
      <div class="table-wrap"><table><thead><tr><th>树号</th><th>类群</th><th>胸径/cm</th><th>树高/m</th><th>冠幅/m</th><th>状态</th></tr></thead><tbody><tr v-for="r in cellRows" :key="r.id"><td>{{r.id}}</td><td>{{r.name}}</td><td>{{r.dbh??'—'}}</td><td>{{r.height??'—'}}</td><td>{{r.crown??'—'}}</td><td>{{r.status??'—'}}</td></tr></tbody></table></div>
    </details>
  </template>
  <QuadratAnalysis v-else-if="finished"/>
  <section v-if="state.saved" class="quad-saved"><h3>调查手记</h3><p>{{state.saved}}</p><button @click="downloadText('三里亭样方调查手记.txt',state.saved)">导出手记</button></section>
</section>
</template>
<style src="./quadrat.css"></style>
