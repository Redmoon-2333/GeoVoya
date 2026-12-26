// Formulas, worked examples and table controls share the same statistics.
const $=s=>document.querySelector(s)
const n=(v,k=2)=>Number(v).toFixed(k)
const pc=v=>n(v)+'%'
const species='下标 i 指当前树种。'
const sum='Σ 表示求和。'
const A=['A','调查面积，单位为平方米（m²）']
const N=['Nᵢ','该树种的个体总数（株）']
const Q=['Q','调查过的小样方总数，包括空格']
const F=['Fᵢ','该树种的频度（%）']
const RD=['RDᵢ','相对密度，反映个体数量占比（%）']
const RF=['RFᵢ','相对频度，反映出现次数占比（%）']
const RDo=['RDoᵢ','相对显著度，反映胸高断面积占比（%）']
const eqs=[
 ['多度','平均每格有几株？','多度记录一个树种的个体总数。本练习同时计算所有小样方的每格平均株数。','N̄ᵢ = Nᵢ ÷ Q',[['N̄ᵢ','平均多度，上横线表示平均（株/格）'],N,Q],species],
 ['密度','单位面积里有几株？','把某个树种的总株数除以调查面积，便于比较面积不同的样地。','Dᵢ = Nᵢ ÷ A',[['Dᵢ','该树种的密度（株/m²）'],N,A],species+'1 公顷（ha）等于 10,000 m²。'],
 ['相对密度','每一百株里，它占几株？','比较同一调查范围内，各树种的株数占全部个体的比例。','RDᵢ = Dᵢ ÷ ΣD × 100%',[RD,['Dᵢ','该树种的密度（株/m²）'],['ΣD','所有树种的密度之和（株/m²）']],species+sum],
 ['频度','它出现在哪些小样方里？','把有该树种的小样方数除以调查过的小样方总数。同一格内有多株同种树，只记一次出现。','Fᵢ = qᵢ ÷ Q × 100%',[F,['qᵢ','该树种出现的小样方数（格）'],Q],species+'注意区分小写 q 和大写 Q。'],
 ['相对频度','所有树种的出现次数中，它占多少？','每个树种分别计算频度，再将该树种的频度除以全部树种的频度之和。','RFᵢ = Fᵢ ÷ ΣF × 100%',[RF,F,['ΣF','全部树种频度的总和，可以超过 100%']],species+sum],
 ['显著度','这类树的树干合计有多粗？','将每株树在胸高处的横截面积相加，除以调查面积。断面积随胸径的平方增大。','Doᵢ = Σⱼ gᵢⱼ ÷ A',[['Doᵢ','该树种单位面积的胸高断面积（m²/m²）'],['gᵢⱼ','该树种第 j 株树的胸高断面积（m²）'],['Σⱼ gᵢⱼ','该树种各株胸高断面积之和（m²）'],A],species+'下标 j 指该树种中的单株。'+sum],
 ['相对显著度','全部树干的断面积中，它占多少？','用胸高断面积比较各树种的结构优势。几株粗树也可能占有较大的份额。','RDoᵢ = Doᵢ ÷ ΣDo × 100%',[RDo,['Doᵢ','该树种的显著度（m²/m²）'],['ΣDo','所有树种的显著度之和（m²/m²）']],species+sum+'Do 中的 o 是字母。'],
 ['盖度','从上向下看，它覆盖了多少地面？','计算某种植物地上部分在样方内的垂直投影。同种植物的重叠部分只计一次，不同种可分别计算。','Cᵢ = aᵢ ÷ A × 100%',[['Cᵢ','该植物种的盖度（%）'],['aᵢ','该种在样方内的垂直投影并集面积（m²）'],A],species+'本例用小样方的面积。'],
 ['重要值','综合比较，哪个树种更占优势？','本练习对乔木层的数量、分布和胸高断面积赋予相同权重，取三项相对量的算术平均值。','IVᵢ = (RDᵢ + RFᵢ + RDoᵢ) ÷ 3',[['IVᵢ','该树种的乔木层重要值（%）'],RD,RF,RDo],species+'除以 3 表示三项指标等权。']
]
export function jump(el,focus=false){
 if(!el)return
 if(focus)el.focus({preventScroll:true})
 el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
}
export function worked(st,t,k){
 const {A,Q,N,items,ba}=st, totalQ=items.reduce((a,x)=>a+x.q,0)
 const set=st.rows.filter(v=>v.species===t.name),sample=set[0],g=Math.PI*Math.pow(sample.dbh/100,2)/4
 const f=(x,y,z='')=>x+' ÷ '+y+(z?' × 100%':'')
 const key=items.length>1?'把树种换成另一种，再比较两个结果。':''
 const plots=Array.from({length:16},(_,i)=>set.filter(r=>(r.x-1)*4+r.y===i+1).length)
 const peak=Math.max(...items.map(v=>v.iv)),u=' m²'
 const value=[
 [f(t.n,Q),n(t.abund,3)+' 株/格',t.name+'共有 '+t.n+' 株。没有该种的格也计入分母。'],
 [f(t.n,A),Number(n(t.density,5))+' 株/m²','换算成每公顷约 '+n(t.density*10000,0)+' 株。制图时采用株/ha。'],
 [f(t.n,N,true),pc(t.rd),'同一块样地的面积相同，密度之比可直接用株数之比计算。'],
 [f(t.q,Q,true),pc(t.freq),t.n+' 株分布在 '+t.q+' 格。深色格表示有该种，格中数字为株数。'],
 [f(t.q,totalQ,true),pc(t.rf),'各树种的出现格数相加为 '+totalQ+' 格次。所有频度的分母相同，可以直接用格次相除。'],
 [n(t.ba,5)+' ÷ '+A,n(t.ba/A,7)+' m²/m²','以 '+sample.id+' 为例，胸径 '+sample.dbh+' cm，断面积为 '+n(g,5)+' m²。全种 '+t.n+' 株合计 '+n(t.ba,5)+u+'。'],
 [f(n(t.ba,5),n(ba,5),true),pc(t.rdo),'同一调查范围内，面积可以约去。用该种 '+t.n+' 株的断面积之和除以全部 '+N+' 株的断面积之和，结果相同。'],
 ['1 ÷ 4 × 100%','25%','假设一株灌木的投影在 2 m × 2 m 的样方内占 1 m²。这里使用演示数值，不计入乔木统计。'],
 ['('+pc(t.rd)+' + '+pc(t.rf)+' + '+pc(t.rdo)+') ÷ 3',pc(t.iv),'按重要值从高到低，在 '+items.length+' 个树种中排第 '+(1+items.filter(x=>x.iv>t.iv).length)+'。'+(t.iv===peak?'再比较它的株数排名。':key)]
 ][k]
 const bar=[null,null,t.rd,t.freq,t.rf,null,t.rdo,25,t.iv][k]
 const grid=[0,3,4].includes(k)?'<div class="sample-grid" aria-label="各格株数">'+plots.map((v,i)=>'<span title="第（'+(1+Math.floor(i/4))+'，'+(1+i%4)+'）格" class="'+(v?'present':'')+'">'+v+'</span>').join('')+'</div>':''
 return '<div class="calc-grid">'+grid+'<div><div class="substitution">'+value[0]+'</div><strong class="ans">'+value[1]+'</strong>'+(bar!==null&&!grid?'<div class="fraction-bar"><i style="width:'+bar+'%"></i></div>':'')+'</div></div><p>'+value[2]+'</p>'
}
export function lessons(st,S,save,modal,esc){
 const el=$('#knowledge'),sorted=st.items.slice().sort((a,b)=>b.iv-a.iv)
 let k=Number.isInteger(S.term)&&eqs[S.term]?S.term:3
 let tree=sorted.find(x=>x.name===S.example)||sorted[0]
 el.innerHTML='<div class="row between"><h2>数量特征知识库</h2><button class="outline small" id="matchFormula">公式配对 · 小练习'+(S.matched?' ✓':'')+'</button></div><div class="term-nav">'+eqs.map((a,i)=>'<button data-term="'+i+'">'+a[0]+'</button>').join('')+'</div><div id="termBody"></div><div class="lesson-end"><button class="outline small" id="seeStats">查阅汇总表</button><button id="startChart" class="primary small">下一步 · 选题制图</button></div>'
 function choose(i,name){
   k=i;S.term=k
   if(name)tree=sorted.find(t=>t.name===name)||tree
   S.example=tree.name
   const [term,q,meaning,expression,defs,idx]=eqs[k]
   el.querySelectorAll('[data-term]').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===k)))
   $('#termBody').innerHTML='<div class="explainer"><h3>'+term+'<small>'+q+'</small></h3><p>'+meaning+'</p><div class="typed-eq">'+expression+'</div><dl class="notation">'+defs.map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('')+'</dl><p class="index-def">'+idx+'</p>'+(k===5?'<p class="index-def">单株断面积 g = π × (DBH ÷ 100)² ÷ 4。DBH 为胸径（cm），除以 100 转为米，π 为圆周率，² 表示平方。</p>':'')+'</div><div class="exampleBox"><div class="row between"><h3>'+(k===7?'灌木样方示例':'代入调查表')+'</h3>'+(k===7?'':'<label>树种 <select id="sampleSpecies" aria-label="代入树种">'+sorted.map(t=>'<option '+(t===tree?'selected':'')+'>'+esc(t.name)+'</option>').join('')+'</select></label>')+'</div><div id="exampleCalc" aria-live="polite"></div></div>'
   $('#exampleCalc').innerHTML=worked(st,tree,k)
   if($('#sampleSpecies'))$('#sampleSpecies').onchange=e=>{tree=sorted.find(t=>t.name===e.target.value);S.example=tree.name;save();$('#exampleCalc').innerHTML=worked(st,tree,k)}
 }
 choose(k)
 el.querySelectorAll('[data-term]').forEach(b=>b.onclick=()=>{choose(+b.dataset.term);save()})
 $('#startChart').onclick=()=>jump($('#workbench'))
 $('#seeStats').onclick=()=>jump($('#summaryTable'))
 $('#matchFormula').onclick=()=>match(S,save,modal)
 $('#statTable').onclick=e=>{
   const b=e.target.closest('[data-read]');if(!b)return
   choose(+b.dataset.read,b.dataset.tree);save();jump(el)
   $('#seeStats').textContent='返回汇总表'
 }
}
function match(S,save,modal){
 const ids=[3,1,8],pool=[1,8,3]
 modal('<h2>数量特征与公式配对</h2><p>看清每个指标的分母，给三个术语选出对应的公式。</p><details class="key-guide"><summary>查看符号含义</summary><p>i 指当前树种。qᵢ 为出现格数，Q 为调查总格数。Nᵢ 为该种株数，A 为调查面积（m²）。Fᵢ 表示频度，Dᵢ 表示密度，IVᵢ 表示重要值。RDᵢ、RFᵢ、RDoᵢ 分别是相对密度、相对频度和相对显著度。</p></details><div class="guide-list">'+ids.map((i,j)=>'<article><label for="quiz'+j+'"><b>'+eqs[i][0]+'</b></label><p>'+eqs[i][2]+'</p><select id="quiz'+j+'"><option value="">选择公式</option>'+pool.map(x=>'<option value="'+x+'">'+eqs[x][3]+'</option>').join('')+'</select><p id="quizNote'+j+'"></p></article>').join('')+'</div><div id="matchFeedback" role="status"></div><div class="actions"><button class="primary" id="checkMatch">提交配对</button></div>')
 $('#checkMatch').onclick=()=>{
   let score=0
   ids.forEach((id,j)=>{const correct=$('#quiz'+j).value===String(id);if(correct)score++
    const tip=$('#quizNote'+j);tip.className=correct?'correct-answer':'try-again';tip.textContent=correct?'配对正确。':['关注出现的格数和总格数。','看看分母是不是面积。','合并三项相对量，再求平均。'][j]})
   $('#matchFeedback').textContent='已配对 '+score+' / 3 项。'+(score===3?'可以回到工作台，用调查表制图了。':'按提示再试一次。')
   if(score===3){S.matched=true;save();$('#matchFormula').textContent='公式配对 · 小练习 ✓'}
 }
}
export const columns=[['树种','',null],['株数','Nᵢ · 株',0],['出现格数','qᵢ · 格',3],['频度','F · %',3],['胸高断面积合计','Σⱼ gᵢⱼ · m²',5],['相对密度','RD · %',2],['相对频度','RF · %',4],['相对显著度','RDo · %',6],['重要值','IV · %',8]]
export function statTableHTML(st){
 const rows=st.items.slice().sort((a,b)=>b.iv-a.iv)
 return '<div class="table-wrap"><table class="compact tree-stats"><thead><tr>'+columns.map(([c,u,i])=>'<th scope="col">'+(i==null?c:'<button data-read="'+i+'">'+c+'<small>'+u+'</small></button>')+'</th>').join('')+'</tr></thead><tbody>'+rows.map((t,j)=>'<tr class="'+(j===0?'highlight':'')+'"><th scope="row">'+t.name+'</th>'+[t.n,t.q,n(t.freq),n(t.ba,5),n(t.rd),n(t.rf),n(t.rdo),n(t.iv)].map((v,a)=>'<td><button aria-label="'+t.name+' '+columns[a+1][0]+' '+v+'，查看算法" data-read="'+columns[a+1][2]+'" data-tree="'+t.name+'">'+v+'</button></td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="muted">同种在一格内出现多株只记一次。各树种的出现格数合计 '+rows.reduce((a,x)=>a+x.q,0)+' 格次。计算使用原始精度，显示值经过四舍五入。</p>'
}

