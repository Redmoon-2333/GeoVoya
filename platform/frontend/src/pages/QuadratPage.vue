<script setup lang="ts">
import { computed, ref } from 'vue'
import { useActivityRoute, useActivityRouter } from '../inlineStudy'
import ForestSurvey from '../components/ForestSurvey.vue'
import ModuleSubnav from '../components/ModuleSubnav.vue'
import QuadratForest from '../components/QuadratForest.vue'
import QuadratBriefing from '../components/QuadratBriefing.vue'
import QuadratMeasure from '../components/QuadratMeasure.vue'
import QuadratAnalysis from '../components/QuadratAnalysis.vue'
import trees from '../course/quadrat-trees.json' with { type: 'json' }
import { localState } from '../localState'
import { recordKey } from '../account'
import { downloadText } from '../curriculum'
import { useDrawnQuadrat } from '../course/useDrawnQuadrat'
import { surveyTrees } from '../course/quadratGeometry'

const route=useActivityRoute()
const router=useActivityRouter()
const sanliting=computed(()=>route.query.survey==='sanliting')
function changePlot(legacy:boolean){
  void router.replace({path:route.path,query:{...route.query,survey:legacy?'sanliting':undefined},hash:route.hash})
}

type Phase='boundary'|'survey'|'area'|'analysis'
const state=localState('sanliting-quadrat-v1',{
  phase:'boundary' as Phase, site:'', stakes:0, canopy:[false,false,false], estimate:null as number|null,
  active:1, surveyed:[] as number[], step:0, submitted:0, answer:'', reflection:'', saved:'',
})
const { plot, feedback, lastTree, editingCorner, selectCorner, confirmRedraw, area, tally, sides, drawnJournal, addCorner, undoCorner, closePlot, countTree, undoTree, verify, redraw } = useDrawnQuadrat()
const started = localState('sanliting-briefing-v1', false)
const returning = computed(() => started.value || plot.value.corners.length > 0 || plot.value.hasVerified || state.value.phase !== 'boundary' || state.value.stakes > 0)
const briefing = ref(!returning.value)
function enterField() {
  started.value = true
  briefing.value = false
}
const message=ref(''),guess=ref(''),observer=ref<number|null>(null),estimate=ref(state.value.estimate??50)
const selected=ref<[number,number]>([1,1]),layer=ref<'tree'|'shrub'|'herb'>('tree'),manual=ref(false)
const phases:Record<Phase,string>={boundary:'自主划方与清点',survey:'逐株测量',area:'标准格扩样',analysis:'全样地分析'}
const all=surveyTrees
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
const fieldReady=computed(()=>plot.value.hasVerified || (state.value.stakes===5 && state.value.estimate!==null))
const forestMode=computed(()=>{
  if (state.value.phase==='area') return 'area'
  if (state.value.phase==='survey') return 'inspect'
  return plot.value.closed ? 'count' : 'draw'
})
const lastRecord = computed(() => all.find(tree => tree.id === lastTree.value))
const steps=[
  ['踏查选地','选择坡向、坡位与干扰状况相近，林分结构均一的地段，避开道路、溪沟和林窗。'],
  ['确定最小面积','从同一起点逐步扩大样方，记录每次新增的类群。曲线趋缓时，讨论多大面积可供参考。中亚热带常绿阔叶林的经验范围为 400～800 m²。'],
  ['定界分格','按水平距离量出边长 20 m 的正方形，分成 16 个 5 m × 5 m 的方格。在坡地上，水平距离＝斜距 × cos（坡角）。'],
  ['登记概况','三里亭附近，119.442343°E、30.331074°N，海拔 630 m，东 82° 坡向，坡度 21°，黄化红壤。'],
  ['逐株调查乔木','胸径达到 5 cm 的乔木都要登记。依次核对树号、类群、亚层、树高、胸径、两个方向的冠幅和长势。'],
  ['调查林下层','教材示范在 8 处设置 2 m × 2 m 灌木样方和 1 m × 1 m 草本样方。本次调查表只有乔木层实测数据。'],
  ['核对原始表','第 26 条表示（4，3）格已查，没有达到起测标准的树木。36 号树已死亡，无法鉴定。冠幅栏中的「/」表示未记录。'],
  ['统计解释','比较各类群的株数、出现格数和胸高断面积。点选图中数据，核对相应的树号，再想想这块样地能代表多大范围。'],
]
function go(phase:Phase){state.value.phase=phase;message.value='';observer.value=null}
function visit(i:number){observer.value=i;state.value.canopy[i]=true;message.value=''}
function saveEstimate(){state.value.estimate=estimate.value;observer.value=null}
function inspect(id:number){
  if(state.value.phase==='boundary'){countTree(id);return}
  const t=trees.find(r=>r.id===id);if(!t)return
  selected.value=[t.x,t.y]
  if(id<=10){state.value.active=id;message.value=''}
  else message.value=id+' 号的测量结果可在调查表里查看。本次请选 1 至 10 号树练习。'
}
function saveTree(id:number){if(!state.value.surveyed.includes(id))state.value.surveyed.push(id)}
function saveStep(){
  const n=side.value, expected=stages[n-1]!.count
  if(String(guess.value).trim()===''||Number(guess.value)!==expected){message.value='请再核对类群，把不同格内的同名记录合并，排除无法鉴定的个体。';return}
  state.value.submitted=n;message.value='已描点：'+25*n*n+' m²，累计 '+expected+' 个可鉴定类群。';guess.value=''
}
function nextArea(){state.value.step++;message.value='';guess.value=''}
const journal=computed(()=> '三里亭 1 号标准样地 · 水平面积 400 m²（16 格）。'+(state.value.estimate===null?'':'郁闭度估测'+state.value.estimate+'%，原表80%。')+'已测量 '+state.value.surveyed.length+' / 10 株。各级样方面积与累计类群数为'+curve.value.map(r=>r.area+' m² / '+r.count+'类群').join('，')+'。我的判断是'+state.value.answer+'。'+state.value.reflection.trim())
function writeJournal(noteKey:string, text:string){
  try {
    const key = recordKey('geovoya:scene-field-notes')
    const notes = JSON.parse(localStorage.getItem(key) || '{}') as Record<string,string>
    notes[noteKey] = text
    const value = JSON.stringify(notes)
    localStorage.setItem(key,value)
    window.dispatchEvent(new StorageEvent('storage',{key,newValue:value}))
    return '已收录到终章科考手记。'
  } catch {
    return '未能写入终章手记。请在本页下方导出手记，保留这次调查结果。'
  }
}
function saveJournal(){
  state.value.saved=journal.value
  message.value=writeJournal('topic-05A',journal.value)
}
function saveDrawnJournal(){
  if (!plot.value.verified) return
  plot.value.saved = drawnJournal.value
  feedback.value = writeJournal('quadrat-05A', drawnJournal.value)
}
</script>
<template>
<ForestSurvey v-if="!sanliting" @switch-plot="changePlot(true)"/>
<section v-else class="quadrat-lab">
  <header class="quad-heading"><h2>三里亭一号样地</h2><ModuleSubnav/><button type="button" @click="changePlot(false)">返回森林样方调查</button><button v-if="!briefing" @click="briefing=true">调查前讲解</button><button v-if="!briefing" :aria-expanded="manual" @click="manual=!manual">{{manual?'收起调查步骤':'查阅调查步骤'}}</button></header>
  <QuadratBriefing v-if="briefing" :returning="returning" @start="enterField"/>
  <template v-else>
  <div v-if="manual" class="quad-manual"><ol><li v-for="[title,body] in steps" :key="title"><b>{{title}}</b><p>{{body}}</p></li></ol><button @click="manual=false">回到调查</button></div>
  <nav class="quad-tabs" aria-label="样方调查环节"><button v-for="(name,phase) in phases" :key="phase" :aria-current="state.phase===phase?'step':undefined" :disabled="(phase==='survey'||phase==='area')&&!fieldReady || phase==='analysis'&&!finished" @click="go(phase)">{{name}}</button></nav>
  <template v-if="state.phase!=='analysis'">
    <div class="quad-spread">
      <QuadratForest :mode="forestMode" :corners="state.phase==='boundary' ? plot.corners : []" :closed="state.phase==='boundary' && plot.closed" :counted="state.phase==='boundary' ? plot.counted : state.surveyed"
        :active="state.phase==='survey' ? state.active : lastTree" :side="side" :layer="layer" :canopy-point="observer" :editing-corner="editingCorner"
        @ground="p=>{if(state.phase==='boundary') addCorner(p)}" @tree="inspect" @cell="(x,y)=>selected=[x,y]"/>
      <article class="quad-leaf">
        <template v-if="state.phase==='boundary'">
          <header class="quadrat-task-heading">
            <h3>{{ !plot.closed ? '画出你的样方' : plot.verified ? '整理样方记录' : '逐株清点' }}</h3>
          </header>
          <template v-if="!plot.closed">
            <p>在俯视图或平面图里找一块林木分布均匀的地段。在 20 m × 20 m 格网内沿边界依次点下四角。要移桩，先选表中的角点，再点新位置。</p>
            <div class="field-register draw-register">
              <div><small>已设角点</small><b>{{plot.corners.length}} / 4</b></div>
              <div><small>水平面积</small><b>{{plot.corners.length===4?area.toFixed(1)+' m²':'—'}}</b></div>
            </div>
            <div class="plot-actions">
              <button class="primary-field" :disabled="plot.corners.length!==4 || editingCorner!==null" @click="closePlot">闭合样方</button>
              <button :disabled="!plot.corners.length" @click="undoCorner">撤回上一角</button>
            </div>
            <table class="vertex-register" aria-label="四角水平坐标">
              <thead><tr><th scope="col">角点</th><th scope="col">X / m</th><th scope="col">Z / m</th></tr></thead>
              <tbody><tr v-for="(label,i) in ['A','B','C','D']" :key="label"><th scope="row"><button v-if="plot.corners[i]" :aria-label="'调整 '+label+' 角'" :aria-pressed="editingCorner===i" @click="selectCorner(i)">{{label}} · {{editingCorner===i?'取消移动':'移桩'}}</button><span v-else>{{label}}</span></th><td>{{plot.corners[i]?.x.toFixed(1)??'—'}}</td><td>{{plot.corners[i]?.z.toFixed(1)??'—'}}</td></tr></tbody>
            </table>
            <p v-if="sides.length" class="quadrat-dimensions">水平边长　{{sides.map(n=>n.toFixed(1)+' m').join(' · ')}}</p>
          </template>
          <template v-else>
            <div class="field-register draw-register"><div><small>水平面积</small><b>{{area.toFixed(1)}} m²</b></div><div><small>已挂签</small><b>{{plot.counted.length}} 株</b></div></div>
            <template v-if="!plot.verified">
              <p>逐株点选树干或平面图上的圆点。树干基部在样方内或压线的计入，只有树冠伸进来的跳过。胸径达到 5 cm 的枯立木也要登记。</p>
              <div v-if="lastRecord" class="last-observation"><span>刚刚查看</span><b>{{lastRecord.id}} 号 · {{lastRecord.name}}</b><small>原表第（{{lastRecord.x}}，{{lastRecord.y}}）格</small></div>
              <div class="plot-actions">
                <button class="primary-field" @click="verify">核对本方计数</button>
                <button :disabled="!plot.counted.length" @click="undoTree">撤回上一株</button>
              </div>
            </template>
            <template v-else>
              <p>已核对 {{plot.counted.length}} 株。换算密度为每 100 m² {{(100*plot.counted.length/area).toFixed(1)}} 株。</p>
              <label class="quadrat-reflection">选址与计数依据<textarea v-model="plot.remarks" rows="2" placeholder="样方的坡位、林缘距离，或你如何处理边界木"></textarea></label>
              <button class="primary-field" @click="saveDrawnJournal">{{plot.saved===drawnJournal?'已收录到手记':'收录到调查手记'}}</button>
            </template>
            <ul v-if="tally.length" class="taxa-list"><li v-for="[name,count] in tally" :key="name">{{name}}<strong>{{count}} 株</strong></li></ul>
            <div class="replot" v-if="!confirmRedraw"><button @click="confirmRedraw=true">重新划方</button></div>
            <div v-else class="replot"><p>重新划方会清除当前角点、挂签和未收录的说明。已收录的手记仍可回看。</p><div class="quad-choices"><button @click="redraw">确认重新划方</button><button @click="confirmRedraw=false">继续本方</button></div></div>
          </template>
          <p v-if="feedback" class="quad-feedback" role="status">{{feedback}}</p>
          <div v-if="fieldReady" class="practice-next">
            <button @click="go('survey')">进入标准样地测量 →</button>
            <button @click="go('area')">开展嵌套扩样 →</button>
          </div>
        </template>
        <template v-if="state.phase==='survey'">
          <h3>标准样地逐株测量</h3><p>在 20 m × 20 m 标准样地内，依次调查（1，1）、（1，2）、（1，3）格的 10 株树。完成 10 株测量后可分析全样地，其余 25 株采用原表数据。</p>
          <div class="tree-index"><button v-for="r in guided" :key="r.id" :aria-label="'调查'+r.id+'号树'" :aria-pressed="state.active===r.id" @click="inspect(r.id)">{{r.id}}{{state.surveyed.includes(r.id)?'✓':''}}</button></div>
          <QuadratMeasure :id="state.active" :completed="state.surveyed.includes(state.active)" @save="saveTree"/>
          <button v-if="finished" @click="go('analysis')">核对全样地，分析数据 →</button><span v-else>已录入 {{state.surveyed.length}} / 10 株</span>
          <details class="canopy-survey" @toggle="event=>{if(!(event.target as HTMLDetailsElement).open) observer=null}">
            <summary>仰视林冠，估测郁闭度</summary>
            <p>依次查看三个仰视点，估计树冠遮住了多少天空。拖动滑块，提交你对整块样地郁闭度的估计。</p>
            <div class="quad-choices"><button v-for="i in 3" :key="i" :aria-pressed="observer===i-1" @click="visit(i-1)">仰视点 {{i}}{{state.canopy[i-1]?' ✓':''}}</button></div>
            <label>郁闭度估值 {{estimate}}%<input v-model.number="estimate" type="range" min="0" max="100"/></label>
            <div class="quad-choices"><button :disabled="!state.canopy.every(Boolean)" @click="saveEstimate">提交估值</button><button v-if="observer!==null" @click="observer=null">返回调查视角</button></div>
            <p v-if="state.estimate!==null">你的估测 {{state.estimate}}% · 原表记录 80%。</p>
          </details>
        </template>
        <template v-if="state.phase==='area'">
          <h3>扩大样方，累计类群</h3><p>从（1，1）格开始，逐步扩大正方形。每个类群只数一次。「壳斗科」按原表记作一个类群，无法鉴定的个体不计入类群数。</p>
          <b>当前 {{side*5}} m × {{side*5}} m · {{side*side}} 格</b>
          <ul class="taxa-list"><li v-for="n in [...new Set(rows.map(t=>t.name))]" :key="n">{{n}} <strong>{{rows.filter(t=>t.name===n).length}} 株</strong></li></ul>
          <template v-if="state.submitted<side"><label>累计可鉴定类群数<input v-model="guess" type="number" min="0" step="1"/></label><button @click="saveStep">核对并描点</button></template>
          <button v-else-if="side<4" @click="nextArea">扩至 {{(side+1)*5}} m × {{(side+1)*5}} m →</button>
          <p v-else>四个面积等级都已核对。全样地共 35 株，其中 1 株已死亡且无法鉴定。请看下方曲线，写下你的判断。</p>
        </template>
        <p v-if="state.phase!=='boundary' && message" class="quad-feedback" aria-live="polite">{{message}}</p>
      </article>
    </div>
    <div v-if="state.phase==='area'" class="quad-gridbar"><label>取样层次<select v-model="layer"><option value="tree">乔木层 · 5 m 基本格</option><option value="shrub">灌木层 · 2 m 示意</option><option value="herb">草本层 · 1 m 示意</option></select></label><small>灌木和草本方格只示范取样方法。本次实测数据只涵盖乔木层。</small></div>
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
          <label>观察依据<textarea v-model="state.reflection" rows="2" placeholder="面积从多少扩大到多少？新增了几个类群？"></textarea></label>
          <button :disabled="!state.answer.startsWith('新增')||!state.reflection.trim()" @click="saveJournal">记入调查手记</button></template><p v-else>完成四次描点后记录判断。</p>
      </div>
    </section>
    <details v-if="state.phase!=='boundary'" class="quad-sheet"><summary>查阅 16 格原始调查表</summary>
      <label>选取样格<select :value="selected.join(',')" @change="selected=($event.target as HTMLSelectElement).value.split(',').map(Number) as [number,number]"><option v-for="i in 16" :key="i" :value="[(i-1)%4+1,Math.floor((i-1)/4)+1].join(',')">（{{(i-1)%4+1}}，{{Math.floor((i-1)/4)+1}}）</option></select></label>
      <div class="table-wrap"><table><thead><tr><th>树号</th><th>类群</th><th>胸径/cm</th><th>树高/m</th><th>冠幅/m</th><th>状态</th></tr></thead><tbody><tr v-for="r in cellRows" :key="r.id"><td>{{r.id}}</td><td>{{r.name}}</td><td>{{r.dbh??'—'}}</td><td>{{r.height??'—'}}</td><td>{{r.crown??'—'}}</td><td>{{r.status??'—'}}</td></tr></tbody></table></div>
    </details>
  </template>
  <QuadratAnalysis v-else-if="finished"/>
  <section v-if="plot.saved" class="quad-saved"><h3>自主样方手记</h3><p>{{plot.saved}}</p><button @click="downloadText('三里亭自主样方手记.txt',plot.saved)">导出自主样方手记</button></section>
  <section v-if="state.saved" class="quad-saved"><h3>调查手记</h3><p>{{state.saved}}</p><button @click="downloadText('三里亭样方调查手记.txt',state.saved)">导出手记</button></section>
  </template>
</section>
</template>
<style src="./quadrat.css"></style>
