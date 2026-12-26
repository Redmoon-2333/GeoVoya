import { progressKey, backupKey, addToJournal, surveyStatus } from './integration.js'
import {lessons, jump, statTableHTML} from './lesson.js'
import {unmount,fullscreen,leaveWide,aim,staff,stakes,slope} from './field-kit.js'
import {book} from './book.js'
import {workbench,gallery} from './plots.js'
import {cloud} from './lidar-panel.js'
import {front,drawing,bindCover,ico} from './folio.js';
import {Forest} from './forest.js';
import {SoftForest} from './soft-forest.js';
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)], esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), fmt=(v,n=2)=>Number.isFinite(+v)?(+v).toFixed(n):'—';
const [D,terrain,photos]=await Promise.all(['plot','terrain','photos'].map(n=>fetch('assets/'+n+'.json').then(r=>r.json())));const trees=D.trees,spMap=Object.fromEntries(D.species.map(s=>[s.name,s])),byId=Object.fromEntries(trees.map(t=>[t.id,t]));
const botanical=await fetch('assets/atlas.json').then(r=>r.json())
const openBook=book(D,botanical,photos,html=>modal(html),esc)
$('#sourceBtn').insertAdjacentHTML('beforebegin','<button id="bookBtn">植物图鉴 · 28 种</button>')
$('#bookBtn').onclick=()=>openBook()

const stages=['调查先导','林间实测','调查记录','群落分析','研学报告'];
$('#guideBtn').insertAdjacentHTML('afterbegin',ico('guide'));$('#mobileNav').innerHTML=ico('menu');
$('#home').onclick=()=>go(0);
const railOpen=v=>{$('#rail').classList.toggle('open',v);$('#mobileNav').setAttribute('aria-expanded',String(v))};
document.addEventListener('click',e=>{if(!e.target.closest('#mobileNav'))railOpen(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')railOpen(false)});
$('#modal').addEventListener('close',()=>$('#modalContent').replaceChildren());
const defaults=()=>({version:3,stage:0,folio:[],retries:{},prep:{area:false,choice:false,areaTry:0,choiceTry:0},records:{},operations:{},emptyCells:[],closure:null,closureObservations:[],layers:{shrub:{},herb:{}},layerSelected:{shrub:false,herb:false},full:false,generated:[],matched:false,report:'',reportSaved:false,student:'',date:new Date().toISOString().slice(0,10)});
let S=defaults();try{const stored=JSON.parse(localStorage.getItem(progressKey));if(stored?.version===3)S={...S,...stored};}catch{}
if(!S.edition){
 const existed=Object.keys(S.records).length>0
 if(existed){try{if(!localStorage.getItem(backupKey))localStorage.setItem(backupKey,JSON.stringify(S))}catch{}}
 for(const [id,prev] of Object.entries(D.legacy)){
  const r=S.records[id]||S.layers.herb[id],t=byId[id]||D.layers.herb.find(row=>row.id===id)
  if(r&&t)for(const k in prev)if(r[k]===prev[k])r[k]=t[k]
 }
 S.edition=4;S.review=existed&&!!S.report;S.staked=existed
}

let forest=null,currentCell=[1,1],selected=trees[0].id,tool='height',step=0,measure=null,choice=-1,area=400,layoutMode='all',resultTask='abundance',choiceMetric='',choiceChart='',chartShown=null,pointMode=false,selectedLayer='shrub',layerDataIndex=0,toastTimer=null,loadingMeasure=false;
const cells=Array.from({length:16},(_,i)=>[Math.floor(i/4)+1,i%4+1]);const key=(x,y)=>x+','+y,cellTrees=(x,y)=>trees.filter(t=>t.x===x&&t.y===y),cellDone=(x,y)=>{const t=cellTrees(x,y);return t.length?t.every(a=>complete(a.id)):S.emptyCells.includes(key(x,y))},fields=['height','dbh','crownX','crownZ','growth','layer'],complete=id=>fields.every(f=>S.records[id]?.[f]!==undefined&&S.records[id]?.[f]!==null&&S.records[id]?.[f]!==''),completedCells=()=>cells.filter(([x,y])=>cellDone(x,y)),handsCells=()=>cells.filter(([x,y])=>{const ts=cellTrees(x,y);return ts.length&&ts.every(t=>['height','dbh','crown','growth','layer'].every(f=>S.operations[t.id]?.[f]))}).length,completed=()=>trees.filter(t=>complete(t.id)).length;
const save=()=>{
 let saved=false
 try{localStorage.setItem(progressKey,JSON.stringify(S));saved=true}catch{}
 $('#saveState').textContent=saved?'已保存到本机当前账号':'本机空间不足，离开前请导出报告'
 renderNav()
 return saved
};
const toast=msg=>{const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3100);};
const modal=(html)=>{$('#modalContent').innerHTML=html;$('#modal').showModal();};
$('.close-modal').onclick=()=>$('#modal').close();$('#modal').addEventListener('click',e=>{if(e.target===$('#modal'))$('#modal').close()});
const tutorial=[
 ['样地选择','综合判断代表性、一致性、同质性，避免道路、林窗、溪沟或群落界线穿越。'],
 ['最小面积确定','采用逐渐扩大的样方统计物种数，绘制种—面积曲线。曲线趋缓的面积可作为群落最小面积参考。'],
 ['样地边界测定','用罗盘确定基线方位，皮尺量取水平距离。坡地需测水平投影距离，检查直角和边界闭合。'],
 ['样方划分','20 m×20 m乔木层样地划为16个5 m×5 m小样方，按规律布置8个2 m×2 m灌木样方和8个1 m×1 m草本样方。'],
 ['分层调查','按小样方逐株记录乔木层树种、层次、树高、胸径、冠幅及长势。灌木、草本分别记录树种数、个体数、盖度与高度。'],
 ['数据处理','检查重复、遗漏、单位和调查范围，计算密度、频度、显著度、重要值等数量特征。'],
 ['结果分析','结合图表归纳群落组成、垂直结构、优势种及形态关系，并说明方法和数据局限。']
];
const toolsData={
 height:{name:'树高',icon:'⌖',label:'激光测距仪',desc:'树高为树基与树顶之间的垂直高度。选择视野清晰且有一定距离的位置，依仪器测高模式依次照准树基与树顶，必要时换位置或重复测量。'},
 dbh:{name:'胸径',icon:'◉',label:'皮尺',desc:'胸径是距地面1.3 m处的树干直径。坡地从上坡侧确定胸高。普通皮尺量出胸围 C（cm），用它除以圆周率 π（约 3.1416），得到胸径 DBH（cm）。若使用胸径尺可直接读直径。皮尺要贴紧树干，尺带所在平面应与树干轴线垂直。'},
 crown:{name:'冠幅',icon:'↔',label:'双人皮尺',desc:'将树冠边缘垂直投影至地面，两名调查者拉尺量取东西、南北两个相互垂直方向的水平宽度，依次记录东西宽度和南北宽度（m）。不能沿斜坡直接以坡长代替水平距离。'},
 growth:{name:'长势',icon:'♧',label:'观察',desc:'结合树冠、枝叶、树干、病虫害或倒伏情况判断生长状况，观察是定性记录而非仅凭树高判断。'},
 layer:{name:'层次',icon:'▤',label:'垂直结构',desc:'结合树冠所处空间、邻近乔木高度及群落垂直结构，判断第一或第二亚层。高度区间可辅助，本教学样地设定的亚层不是普适阈值。'},
 closure:{name:'郁闭度',icon:'☀',label:'仰视估计',desc:'郁闭度是乔木树冠垂直投影覆盖面积占样地面积的比例。在多个代表性位置仰视观察，估计整块样地郁闭度，不重复累加重叠树冠。'}
};
function renderNav(){const surveyDone=S.full&&S.closure!==null;$('#nav').innerHTML=stages.map((n,i)=>{const unlock=i===0||(i<=2&&S.prep.choice)||(i===3&&surveyDone)||(i===4&&S.generated.length>0);const done=i===0?S.prep.choice:i===1?surveyDone:i===2?S.full:i===3?S.generated.length>=5:S.reportSaved;return '<button data-nav="'+i+'" class="'+(S.stage===i?'active':'')+'" '+(!unlock?'aria-disabled="true"':S.stage===i?'aria-current="step"':'')+'><span class="stepn">0'+(i+1)+'</span><span>'+n+'</span><span class="state">'+(done?'✓':'')+'</span></button>';}).join('');const p=(S.prep.choice?1:0)+(surveyDone?1:0)+(S.full?1:0)+(S.generated.length?1:0)+(S.reportSaved?1:0);$('#progressBar').style.width=p/5*100+'%';$('#progressText').textContent='学习进度 '+p+'/5 阶段';}
function go(n){if(n>0&&!S.prep.choice){toast('请先完成调查先导中的样地选择。');return}if(n>=3&&(!S.full||S.closure===null||!validate(false))){toast('先完成至少两个小样方、郁闭度估计并确认数据表。');return}if(n===4&&!S.generated.length){toast('请先生成至少一张分析图表。');return}unmount();leaveWide();if(forest){forest.destroy();forest=null;}S.stage=n;save();render();$('#rail').classList.remove('open');window.scrollTo(0,0);}
function render(){surveyStatus(stages[S.stage]);document.body.dataset.page=S.stage;renderNav();$('#breadcrumb').textContent=stages[S.stage];if(S.stage===0)intro();if(S.stage===1)lab();if(S.stage===2)recordTable();if(S.stage===3)analysis();if(S.stage===4)report();}
$('#nav').addEventListener('click',e=>{let b=e.target.closest('[data-nav]');if(b)go(+b.dataset.nav)});
$('#mobileNav').onclick=()=>railOpen(!$('#rail').classList.contains('open'));
$('#guideBtn').onclick=()=>modal('<h2>样方调查指南</h2><p class="muted">先选定一片有代表性的林地，再从逐株记录中寻找群落结构的线索。</p><div class="guide-list">'+[1,0,2,3,4,5,6].map((j,i)=>[tutorial[j],j]).map(([t,j],i)=>'<article class="how">'+drawing(j)+'<h3>'+String(i+1).padStart(2,'0')+'　'+t[0]+'</h3><p>'+t[1]+'</p></article>').join('')+'</div><h3 style="margin-top:25px">测量操作要领</h3><div class="guide-list">'+Object.values(toolsData).map(t=>'<article><h3>'+t.label+' · '+t.name+'</h3><p>'+t.desc+'</p></article>').join('')+'</div><div class="callout" style="margin-top:15px">本实验乔木层采用胸径（DBH）≥5 cm 的教学记录标准。数字化图表为原理演示，不将教学模拟数据作为实测科研成果。</div>');
$('#sourceBtn').onclick=()=>modal('<h2>数据来源与实验说明</h2><div class="guide-list"><article><h3>真实样地</h3><p>浙江大学 GinkgoDB，<a href="'+D.plot.source+'" target="_blank" rel="noopener">TM0016</a>。20×20 m、626.8 m、2020-08-13建立，2025-08-06公开名录：乔木19种、灌木5种、草本7种。数据库公开页不提供逐株数量和测量值。文献：Gu et al. (2022), <i>Database</i>, baac046。</p></article><article><h3>教学模拟</h3><p>53 株达到测径门槛的木本植物包含少量灌木或小乔木，按本练习的林木层口径统计。株数、格网位置、树高、胸径、冠幅、长势和上下亚层等由教学模型构建，非真实样地逐株实测。本次以胸径 5 cm 为起测门槛。模型参考植物形态资料及<a target="_blank" rel="noopener" href="https://zlxb.zafu.edu.cn/article/doi/10.11833/j.issn.2095-0756.20190631?viewType=HTML">天目山紫楠种群研究</a>。所有图表和参考总结均由当前调查表计算。</p></article><article><h3>实测激光雷达</h3><p>扫描区 3409、2030 的单木表来自激光雷达处理成果。3409 号激光雷达点云（519,985点）独立展示。地形借鉴对应DEM裁片相对起伏（约 '+terrain.range+' m）。该数据与TM0016未确认同址，不能当作该样地实测三维重建。</p><p><a href="assets/lidar.html" target="_blank">查看实测点云</a></p></article><article><h3>调查方法</h3><p>参考《样方调查》、三里亭 1 号调查表及<a href="https://www.plant-ecology.com/article/2020/1005-264X/1005-264X-44-2-128.shtml" target="_blank" rel="noopener">《中国植被志》研编内容与规范</a>。种与面积的关系曲线用于演示。</p></article><article><h3>植物照片</h3><p>照片来自iNaturalist或Wikimedia Commons，经名称核对。图鉴显示每张照片的作者、许可和来源链接。同种植物可出现在多个调查层。28 种植物均附实拍图，部分照片限非商业使用。图鉴中的照片供辨识参考，拍摄地点见原始记录。</p></article></div>');
$('#resetBtn').onclick=()=>modal('<h2>重新开始学习</h2><p>清除当前账号在本机的 TM0016 调查进度、图表和报告。终章已收录的手记与三里亭练习会保留。</p><div class="actions"><button class="outline" id="cancelReset">取消</button><button class="primary danger" id="confirmReset">清除并重新开始</button></div>');
document.addEventListener('click',e=>{if(e.target.id==='cancelReset')$('#modal').close();if(e.target.id==='confirmReset'){S=defaults();S.edition=4;currentCell=[1,1];selected=trees[0].id;tool='height';area=400;chartShown=null;layoutMode='all';$('#modal').close();choice=-1;go(0);}});
const head=(title,sub,extra='')=>'<div class="page-title"><div><div class="eyebrow">西天目山　/　TM0016</div><h1>'+title+'</h1><p class="muted">'+sub+'</p></div>'+extra+'</div>';
const mapHTML=(mini=false)=>'<div class="plot-layout">'+cells.map(([x,y])=>{let k=key(x,y),cls=(currentCell[0]===x&&currentCell[1]===y&&mini?' current':'')+(mini&&cellDone(x,y)?' '+(S.full&&!cellTrees(x,y).every(t=>!S.records[t.id]?.system)?'system':'done'):'');const nest=(y%2===1&&layoutMode!=='tree'&&!mini)?'<span class="nested" style="'+(layoutMode==='herb'?'width:20%;height:20%;background:#ddc28a':'')+'">'+(layoutMode==='all'?'<span class="herb" style="display:block"></span>':'')+'</span>':'';return '<button class="plotcell'+cls+'" '+(mini?'data-cell="'+k+'"':'disabled')+'>'+nest+'<span>'+ (mini?'('+k+')':(x-1)*4+y)+'</span>'+(mini?'<span class="cell-count">'+cellTrees(x,y).filter(t=>complete(t.id)).length+'/'+cellTrees(x,y).length+'</span>':'')+'</button>'}).join('')+'</div>';
function intro(){
 $('#content').innerHTML=front(S.prep.choice)+
 '<section class="section" id="introArea"><div class="section-head"><div><h2>多大的样地才合适？</h2><p>种—面积曲线与逐步扩大样方</p></div><span class="tag">方法探究</span></div><div class="grid"><div class="card"><div class="row between"><div><h3>扩大样方，观察新增物种</h3><small>拖动滑块，比较扩大样方前后的种数。图中为示例数据。</small></div><span class="tag" id="areaNum">400 m²</span></div><div class="split" style="margin-top:10px"><div style="flex:.72"><canvas id="nestedCurve" class="chart" style="height:245px" aria-label="逐步扩大嵌套样方"></canvas></div><div><canvas id="speciesCurve" class="chart" aria-label="种面积曲线"></canvas></div></div><input class="range" type="range" min="25" max="800" step="25" value="'+area+'" id="areaSlider"><div class="callout" id="areaHint"></div></div><div class="card"><h3>不同森林植被类型的最小面积参考值</h3><table class="compact"><thead><tr><th>植被类型</th><th>最小面积 / m²</th></tr></thead><tbody>'+[['热带雨林','2500～4000'],['南亚热带常绿阔叶林','约1200'],['中亚热带常绿阔叶林','400～800'],['落叶阔叶林','200～500'],['常绿针叶林','100～250']].map((a,i)=>'<tr class="'+(i===2?'highlight':'')+'"><td>'+a[0]+'</td><td>'+a[1]+'</td></tr>').join('')+'</tbody></table><p class="muted" style="font-size:13px">这些数值是经验参考。还需结合群落的均一程度、地形和调查目的，确定样地面积。</p><div class="question"><b>参照中亚热带常绿阔叶林的取值范围，哪一项适合本次乔木层调查？</b><div class="answer-options"><button data-area-answer="100">100 m²</button><button data-area-answer="400" class="'+(S.prep.area?'selected':'')+'">400 m²</button><button data-area-answer="2500">2500 m²</button></div><div id="areaFeedback" class="feedback">'+(S.prep.area?'400 m² 落在参考范围内。接下来比较各处的生境。':'')+'</div></div></div></div></section>'+
 '<section id="principles" class="section"><div class="section-head"><div><h2>怎样选出有代表性的林地？</h2><p>先看面积是否足够，再比较坡位、干扰和林分结构。</p></div></div><div class="grid three">'+[['代表性','面积应能够包含群落中的绝大多数植物种类（满足最小面积要求）。','面积 · 组成'],['一致性','样地范围内坡向、坡位、生境、干扰状况应基本一致。','地形 · 生境'],['同质性','内部群落组成与结构相对均一，避免跨越明显林窗、道路、溪沟和群落交界。','群落 · 结构']].map(a=>'<div class="card"><span class="eyebrow">'+a[2]+'</span><h3 style="font-size:23px;margin:8px 0">'+a[0]+'</h3><p>'+a[1]+'</p></div>').join('')+'</div></section>'+
 '<section id="divide" class="section"><div class="section-head"><div><h2>用一套格网调查三个层次</h2><p>20×20 m样地的嵌套划分</p></div></div><div class="grid"><div class="card"><div class="row"><button data-layout="all" class="active small">全部</button><button data-layout="tree" class="small">乔木</button><button data-layout="shrub" class="small">灌木</button><button data-layout="herb" class="small">草本</button></div><div id="introMap">'+mapHTML()+'</div><div class="mini-label">20 m × 20 m · 每格 5 m × 5 m</div></div><div class="card"><h3>从边界到分层调查</h3><p>以罗盘定向并设置基线，量取水平距离，检查直角和闭合。坡地应将斜距换算为水平距离。</p><div class="formula">L<sub>水平</sub> = L<sub>坡面</sub> × cos θ<small class="explainSlope">L<sub>水平</sub> 为水平距离，L<sub>坡面</sub> 为沿坡量得的斜距，两者均以米计。θ 是测线与水平面的夹角（°），cos 表示取余弦。</small></div><div class="guide-list"><article><h3>乔木层　16个</h3><p>每格5 m×5 m，按格逐株记录。</p></article><article><h3>灌木层　8个</h3><p>每个2 m×2 m，按规律布置于乔木样方内。</p></article><article><h3>草本层　8个</h3><p>每个1 m×1 m，可与灌木样方嵌套。</p></article></div><div class="callout" style="margin-top:15px">进林后先定四个角桩，拉绳划分格网。沿格网逐株调查，按坐标记录，避免漏记或重复。</div></div></div></section>'+
 '<section class="section" id="selectPlot"><div class="section-head"><div><h2>哪块林地最适合调查？</h2><p>选择一块 20 m × 20 m 的连续林地，确认后即可进入样地。</p></div><span class="tag">选样练习</span></div><div class="grid four">'+[['A','10×10 m','林内生境相对一致，样地仅100 m²。'],['B','20×20 m','样地内有游步道穿过，存在干扰。'],['C','20×20 m','连续林地，坡位、生境和群落结构相对一致。'],['D','20×20 m','样地跨越明显林窗与林缘。']].map((a,i)=>'<button class="choice-card '+((choice===i||S.prep.choice&&i===2)?'selected':'')+'" data-choice="'+i+'"><canvas class="candidate" data-candidate="'+i+'" aria-label="'+a[0]+'号候选样地俯视示意"></canvas><div class="choice-text"><strong>样地 '+a[0]+'　'+a[1]+'</strong><p>'+a[2]+'</p></div></button>').join('')+'</div><div id="plotFeedback" class="feedback">'+(S.prep.choice?'已选定 C 地。你的调查样地为 TM0016。':'')+'</div><div class="actions"><button id="confirmPlot" class="outline" '+(choice<0&&!S.prep.choice?'disabled':'')+'>确认选择</button><button class="primary" id="enterLab" '+(!S.prep.choice?'disabled':'')+'>进入林间实测</button></div></section><p class="footer-note">示意图用于理解调查设计，不代表候选地真实地理坐标。</p>';
 bindCover({go,modal,tutorial,passed:S.prep.choice,full:S.full});slope()
 const route=()=>{
  let state=S.prep.choice?(S.full?2:1):0
  let btn=$('#startIntro')
  btn.innerHTML=(state===2?'继续核对记录':state===1?'继续实测':S.prep.area?'继续选择样地':'开始研学')+ico('arrow')
  btn.onclick=()=>state?go(state):jump($(S.prep.area?'#principles':'#introArea'))
  $('#firstHint').textContent=state===2?'调查记录已保存，可从顶部导航返回任一已开放阶段。':state===1?'选样完成。'+(S.staked?'继续逐株测量，再估测郁闭度。':'下一步，进林立桩，拉绳定界。'):S.prep.area?'接着比较林地条件，选出一处合适的样地。':'第一步，拖动面积滑块，看看新增物种何时变少。'
  $('#areaNext').hidden=!S.prep.area
  $$('[data-area-answer]').forEach(b=>{if(S.prep.area)b.classList.toggle('selected',+b.dataset.areaAnswer===400)})
 }
 $('.front-actions').insertAdjacentHTML('afterend','<p id="firstHint"></p>')
 ;[['#introArea','areaNext','下一步 · 判断选样条件','#principles'],['#principles','boundaryNext','下一步 · 看懂格网','#divide'],['#divide','compareNext','下一步 · 选择林地','#selectPlot']].forEach(([from,id,label,to],i)=>{
   const h=$(from+' h2')
   h.innerHTML='<small class="stepPrefix">0'+(i+1)+'</small>'+h.innerHTML
   $(from).insertAdjacentHTML('beforeend','<button class="trailLink" id="'+id+'">'+label+ico('arrow')+'</button>')
   $('#'+id).onclick=()=>jump($(to))
 })
 $('#selectPlot h2').insertAdjacentHTML('afterbegin','<small class="stepPrefix">04</small>')
 route()
 $('.cover').insertAdjacentHTML('beforeend','<i aria-hidden="true" class="rod left"></i><i aria-hidden="true" class="rod right"></i>')
 $('#seeCloud').onclick=()=>cloud(modal)
 $('#startIntro').insertAdjacentHTML('afterend','<button id="introBook" class="outline">植物图鉴</button>')
 $('#introBook').onclick=()=>openBook()
 $('#areaSlider').oninput=e=>{area=+e.target.value;drawCurve();};drawCurve();$$('[data-area-answer]').forEach(b=>b.onclick=()=>{S.prep.areaTry++;S.prep.area=+b.dataset.areaAnswer===400;$$('[data-area-answer]').forEach(x=>x.classList.toggle('selected',x===b));$('#areaFeedback').className='feedback '+(S.prep.area?'':'bad');$('#areaFeedback').textContent=S.prep.area?'选对了。20 m × 20 m 正好是 400 m²，达到本次调查的参考下限。':'请找出表中“中亚热带常绿阔叶林”的参考范围，再选一次。';save();route();});
 $$('[data-layout]').forEach(b=>b.onclick=()=>{layoutMode=b.dataset.layout;$$('[data-layout]').forEach(x=>x.classList.toggle('active',x===b));$('#introMap').innerHTML=mapHTML();});
 $$('[data-choice]').forEach(b=>b.onclick=()=>{choice=+b.dataset.choice;$$('[data-choice]').forEach(x=>x.classList.toggle('selected',x===b));$('#confirmPlot').disabled=false;$('#plotFeedback').textContent='';});
 $('#confirmPlot').onclick=()=>{if(choice<0&&S.prep.choice){toast('此前已通过样地选择。');return}S.prep.choiceTry++;if(choice===2){S.prep.choice=true;$('#plotFeedback').className='feedback';$('#plotFeedback').textContent='C 地的面积足够，坡位和植被结构也较一致。现在可以进林调查了。';$('#enterLab').disabled=false;}else{$('#plotFeedback').className='feedback bad';$('#plotFeedback').textContent=['面积未达到本次设定的400 m²，代表性不足。','道路造成干扰，可能破坏一致性。','','明显林窗使群落结构同质性不足。'][choice];}save();route();};$('#enterLab').onclick=()=>go(1);
 $$('.candidate').forEach(c=>drawCandidate(c,+c.dataset.candidate));}
function canvasContext(c){const w=c.clientWidth||320,h=c.clientHeight||245,d=Math.min(devicePixelRatio,2);c.width=w*d;c.height=h*d;const x=c.getContext('2d');x.scale(d,d);return [x,w,h];}
function drawCurve(){let c=$('#speciesCurve');if(!c)return;const [g,w,h]=canvasContext(c),pad={l:32,r:13,t:18,b:37};const pts=[[0,0],[25,6],[50,10],[100,15],[200,22],[300,26],[400,29],[500,30],[600,31],[800,32]],x=v=>pad.l+v/800*(w-pad.l-pad.r),y=v=>h-pad.b-v/35*(h-pad.t-pad.b);g.fillStyle='#e7eedc';g.fillRect(x(400),pad.t,x(800)-x(400),h-pad.b-pad.t);g.font='11px sans-serif';g.strokeStyle='#d6ddd0';g.fillStyle='#657367';for(let v=0;v<=30;v+=10){g.beginPath();g.moveTo(pad.l,y(v));g.lineTo(w-pad.r,y(v));g.stroke();g.fillText(v,8,y(v)+4);}for(let v=0;v<=800;v+=200){g.fillText(v,x(v)-9,h-pad.b+16);}g.strokeStyle='#415f3d';g.lineWidth=2.5;g.beginPath();pts.forEach(([a,n],i)=>i?g.lineTo(x(a),y(n)):g.moveTo(x(a),y(n)));g.stroke();let idx=pts.findIndex(p=>p[0]>=area);let n=idx<=0?0:pts[idx-1][1]+(pts[idx][1]-pts[idx-1][1])*(area-pts[idx-1][0])/(pts[idx][0]-pts[idx-1][0]);g.strokeStyle='#b18c44';g.setLineDash([5,4]);g.beginPath();g.moveTo(x(area),pad.t);g.lineTo(x(area),h-pad.b);g.stroke();g.setLineDash([]);g.fillStyle='#a78248';g.beginPath();g.arc(x(area),y(n),5,0,Math.PI*2);g.fill();g.fillStyle='#647361';g.fillText('种数',8,12);g.fillText('面积 m²',w-60,h-5);$('#areaNum').textContent=area+' m² · '+Math.round(n)+'种';$('#areaHint').textContent=area<400?'新增物种仍较快，面积可能不足。继续扩大观察。':'曲线趋缓，新增物种逐渐减少。结合参考表和实际群落确定最小面积。';
 const nc=$('#nestedCurve');const [z,nw,nh]=canvasContext(nc);const sz=Math.min(nw-25,nh-35),ox=(nw-sz)/2,oy=(nh-sz)/2;z.fillStyle='#f0f1e7';z.fillRect(ox,oy,sz,sz);const a=Math.sqrt(area/800)*sz;z.fillStyle='#b7cca2';z.fillRect(ox,oy,a,a);z.strokeStyle='#8a9c7d';z.lineWidth=1;for(const f of [.177,.25,.354,.5,.707,1]){z.strokeRect(ox,oy,sz*f,sz*f);}z.fillStyle='#4f6347';z.font='11px sans-serif';z.fillText('嵌套面积扩增',ox,nh-4);}
function drawCandidate(c,i){const [g,w,h]=canvasContext(c);g.fillStyle='#dce7ce';g.fillRect(0,0,w,h);const size=Math.min(w,h)-24,x=(w-size)/2,y=(h-size)/2;g.fillStyle=i===3?'#e0e5cf':'#c8d8b4';g.fillRect(x,y,size,size);const rng=j=>((Math.sin(j*12.9898+i*6.7)*43758.5453)%1+1)%1;for(let j=0;j<36;j++){let xx=x+rng(j+1)*size,yy=y+rng(j+51)*size;if(i===3&&xx>x+size*.58)continue;g.fillStyle=['#55784a','#76935c','#365b38'][j%3];g.beginPath();g.arc(xx,yy,Math.max(4,size*.083*rng(j+75)+4),0,Math.PI*2);g.fill();g.fillStyle='#2f492d';g.beginPath();g.arc(xx,yy,1.6,0,Math.PI*2);g.fill();}if(i===1){g.strokeStyle='#b5a384';g.lineWidth=14;g.beginPath();g.moveTo(x,y+size*.24);g.lineTo(x+size,y+size*.78);g.stroke();}g.strokeStyle='#526846';g.setLineDash([4,3]);g.lineWidth=2;const ss=i===0?size*.5:size;g.strokeRect(x+(size-ss)/2,y+(size-ss)/2,ss,ss);g.setLineDash([]);}
const checklist=['height','dbh','crown','growth','layer'];
const pending=id=>checklist.find(k=>!S.operations[id]?.[k]);
let motion=0,pointAt=0;
function buildPlot(repeat=false){
 unmount();leaveWide();if(forest){forest.destroy();forest=null}
 stakes(trees,()=>{S.staked=true;S.pins=5;save();lab()},repeat?0:S.pins||0,n=>{if(!repeat){S.pins=n;save()}})
}
function lab(){
 if(!S.staked){buildPlot();return}

 if(!byId[selected]||(!pending(selected)&&!S.full)){
 const first=trees.find(t=>pending(t.id))||trees[0];currentCell=[first.x,first.y];selected=first.id;
 }
 tool=pending(selected)||'height';
 $('#content').innerHTML='<div class="page-title"><div class="field-title"><h1>林间实测</h1><span>TM0016 · 教学样地</span></div><div class="fieldbuttons"><button id="wide" class="outline small">全屏实测</button><button id="restake" class="outline small">定桩拉绳</button><button id="fieldHelp" class="outline small">操作指南</button><button id="openData" class="outline small">查看记录表</button><button class="primary small" id="quickFinish">结束实测</button></div></div>'+'<div class="lab-layout"><div><div class="viewport" id="view"><canvas id="sceneCanvas" aria-label="可漫游三维森林"></canvas><div class="scene-label" id="sceneLabel">小样方（1,1） · 模拟森林</div><div class="scene-tools"><button data-view="walk" class="active">漫游</button><button data-view="overview">俯视</button><button data-view="lidar">实测点云</button></div><div class="crosshair" id="crosshair"></div><div class="scene-hint" id="sceneHint">W A S D 或方向键移动 · 拖拽观察 · 点击树干选择</div><div id="instrument" class="instrument-overlay hidden"></div></div><div class="lab-toolbar">'+Object.entries(toolsData).map(([k,t])=>'<button class="tool '+(tool===k?'active':'')+'" data-tool="'+k+'">'+ico(k)+''+t.name+'</button>').join('')+'</div><div class="card taskbox" style="margin-top:12px" id="task"></div><div class="records-short" id="quickRecord"></div><div class="card" style="margin-top:14px"><div class="row between"><h3>灌木与草本调查</h3><span class="tag">可跳过</span></div><p class="muted">按嵌套样方观察植物种类、个体数、盖度和高度。</p><div class="row"><button class="outline small" data-layer="shrub">进入灌木层（2×2 m）</button><button class="outline small" data-layer="herb">进入草本层（1×1 m）</button></div></div></div><div class="side"><div class="card sidebar-card"><div class="row between"><h3>调查格网</h3><span class="tag" id="cellProgress">0/16</span></div><div id="surveyMap"></div><div class="mini-label">浅绿：已记录 · 金色：当前格</div><div id="cellTreeList"></div><div class="row" style="margin-top:12px"><button class="outline small" id="nextCell">下一小样方</button></div></div><div class="card sidebar-card" id="atlasPanel"></div><div class="card sidebar-card"><h3>调查进度</h3><div id="surveyProgress"></div><div class="actions"><button id="finishSurvey" class="primary" style="width:100%">完成调查并整理数据</button></div></div></div></div>';
 pointMode=false;step=0;measure=null;loadingMeasure=false;motion++;fullscreen();$('#restake').onclick=()=>buildPlot(true)

 $('.lab-layout .side').prepend($('#atlasPanel'));
 $('.lab-layout .side').insertAdjacentHTML('afterbegin','<div class="field-route" id="fieldRoute" aria-live="polite"></div>')
 $('#task').insertAdjacentHTML('afterend','<div id="nextAction"></div>');
 $('#fieldHelp').onclick=()=>modal('<h2>林间实测</h2><div class="guide-list"><article><h3>01　找到调查对象</h3><p>拖动视野，滚动鼠标或按 W、A、S、D 行走。靠近树木时会显示物种卡片。也可以点树干，或在格网中选一格，再按编号选树。</p></article><article><h3>02　完成一株记录</h3><p>透过镜筒点击树基与树顶。贴着树干从上坡侧量到 1.30 m，再水平围尺。接着完成两向冠幅、长势和亚层判断。记录保存在当前浏览器，随时可在记录表中核对。</p></article><article><h3>03　踏查下一格</h3><p>完成两个小样方的全部树木，再从三个位置仰视估计整块样地的郁闭度。你可以继续调查全部 16 格，或用模拟数据补全剩余记录。</p></article></div>');
 $('#quickFinish').onclick=finishSurvey;
 $('#view').insertAdjacentHTML('beforeend','<div class="sight" aria-hidden="true"></div><button id="fieldAtlas"></button><div class="compass" aria-hidden="true"><span>N</span></div>');$('#fieldAtlas').onclick=()=>showAtlas(byId[selected].species);
 const callbacks={select:id=>selectTree(id,true),near:id=>{if(tool==='closure'||loadingMeasure||step!==0)return;if(id!==selected)selectTree(id,false)},cell:(x,y)=>selectCell(x,y)};try{forest=new Forest($('#sceneCanvas'),D,terrain,callbacks);}catch(e){console.warn('WebGL unavailable, using CPU perspective renderer',e);const previous=$('#sceneCanvas'),next=document.createElement('canvas');next.id='sceneCanvas';next.setAttribute('aria-label','可漫游三维森林（兼容渲染）');previous.replaceWith(next);forest=new SoftForest(next,D,terrain,callbacks);$('#sceneHint').textContent='兼容模式 · WASD移动 · 拖拽视角 · 点击树干';}forest.goCell(...currentCell);if(selected)forest.selectTree(selected,true);
 updateLab();
 $('#openData').onclick=()=>go(2);
 $$('[data-tool]').forEach(b=>b.onclick=()=>{unmount();motion++;if(pointMode||tool==='closure'||forest.mode==='overview'||step){setView('walk')}tool=b.dataset.tool;step=0;measure=null;loadingMeasure=false;forest?.clearVisual();if(tool==='closure'){pointAt=0;forest?.canopy(-6,-6);S.closureObservations=Array.from(new Set([...S.closureObservations,0]));save();}updateLab();});
 $$('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));$$('[data-layer]').forEach(b=>b.onclick=()=>openLayer(b.dataset.layer));$('#nextCell').onclick=()=>{const i=cells.findIndex(([x,y])=>x===currentCell[0]&&y===currentCell[1]);selectCell(...cells[(i+1)%16]);};$('#finishSurvey').onclick=finishSurvey;
 $('#surveyMap').onclick=e=>{const b=e.target.closest('[data-cell]');if(b)selectCell(...b.dataset.cell.split(',').map(Number));};
 $('#cellTreeList').onclick=e=>{let b=e.target.closest('[data-tree]');if(b)selectTree(b.dataset.tree,true);if(e.target.id==='emptyConfirm'){if(!S.emptyCells.includes(key(...currentCell)))S.emptyCells.push(key(...currentCell));save();updateLab();toast('已记录：该小样方无符合DBH标准的乔木。')}};
}
function setView(mode){if(!$('#view'))return;unmount();$$('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===mode));if(mode==='lidar'){if(pointMode)return;motion++;loadingMeasure=false;step=0;forest?.clearVisual();$('#view').removeAttribute('data-aim');$('#task').innerHTML='<h3>实测点云 · 3409 号扫描区</h3><p>留意树冠高低与林间空隙。这里的点云只能用于对照观察，逐株测量请回到 TM0016 教学场景。</p><div class="actions"><button class="outline" id="compareScans">比较两片样区</button><button class="primary" id="returnPlot">返回样地测量</button></div>';$('#compareScans').onclick=()=>cloud(modal,true);$('#returnPlot').onclick=()=>setView('walk');$('#nextAction').innerHTML='';$('#view').dataset.mode='lidar';pointMode=true;fieldRoute();$('#sceneCanvas')?.classList.add('hidden');$('#crosshair')?.classList.add('hidden');$('#sceneHint')?.classList.add('hidden');$('#instrument')?.classList.add('hidden');$('#view').insertAdjacentHTML('afterbegin','<iframe id="cloudFrame" src="assets/lidar.html" title="3409真实激光雷达点云"></iframe>');$('#sceneLabel').textContent='3409 · 独立点云资料';$('#sceneLabel').style.zIndex=2;$('.scene-tools').style.zIndex=3;}else{motion++;loadingMeasure=false;step=0;pointMode=false;$('#cloudFrame')?.remove();$('#sceneCanvas')?.classList.remove('hidden');$('#sceneHint')?.classList.remove('hidden');$('#crosshair')?.classList.toggle('hidden',mode==='overview');forest?.clearVisual();if(mode==='overview')forest?.overview();else {if(tool==='closure')tool=pending(selected)||'height';forest?.walk();}updateLab();}}
function selectCell(x,y){unmount();currentCell=[x,y];step=0;measure=null;loadingMeasure=false;forest?.clearVisual();if(pointMode)setView('walk');forest?.goCell(x,y);const ts=cellTrees(x,y);selected=ts.find(t=>!complete(t.id))?.id||ts[0]?.id||null;if(selected)forest?.selectTree(selected,true);else{forest.selected=null;forest.treeObjects?.forEach(o=>o.label.visible=o.highlight.visible=false)}tool=pending(selected)||'height';motion++;updateLab();}
function selectTree(id,move=true){if(!byId[id])return;unmount();selected=id;currentCell=[byId[id].x,byId[id].y];step=0;measure=null;loadingMeasure=false;if(pointMode)setView('walk');forest?.clearVisual();forest?.selectTree(id,move);tool=pending(id)||'height';motion++;updateLab();}
function updateLab(){if(S.stage!==1||!$('#surveyMap'))return;$('#surveyMap').innerHTML=mapHTML(true);$('#cellProgress').textContent=completedCells().length+'/16';$('#sceneLabel').textContent=pointMode?'3409 · 独立点云资料':'小样方（'+currentCell.join(',')+'） · '+(selected||'无乔木')+' · 模拟森林';
 const ts=cellTrees(...currentCell);$('#cellTreeList').innerHTML=ts.length?'<div class="tree-list">'+ts.map(t=>'<button class="'+(t.id===selected?'active':'outline')+'" data-tree="'+t.id+'">'+t.id+' '+t.species+(complete(t.id)?' ✓':'')+'</button>').join('')+'</div>':'<p class="muted" style="font-size:13px">无DBH≥5 cm乔木。</p><button id="emptyConfirm" class="small outline">确认空格记录</button>';
 $('#atlasPanel').innerHTML=selected?atlasHTML(byId[selected]):'<h3>植物图鉴</h3><p>本格无符合调查标准的乔木。</p>';
 if(selected){
  const t=byId[selected]
  $('#atlasPanel [data-atlas]').insertAdjacentHTML('afterend','<button class="outline small" id="inspectRoots">近看根系</button><button class="outline small" id="inspectLeaves">仰观树冠</button>')
  function inspect(leaf){
    if(loadingMeasure||step){toast('请先完成或退出当前测量。');return}
    if(pointMode||tool==='closure'||forest.mode==='overview')setView('walk')
    forest.inspect(leaf)
    $('#sceneHint').textContent=(leaf?'留意叶形与分枝':'观察根颈、侧根和树皮纹理')+' · 点「漫游」返回测量位置'
    $('#sceneLabel').textContent=t.id+' · '+t.species+(leaf?' · 树冠':' · 根颈')
    if(innerWidth<900)jump($('#view'))
  }
  $('#inspectRoots').onclick=()=>inspect(false)
  $('#inspectLeaves').onclick=()=>inspect(true)
 }
 $('#atlasPanel').querySelector('[data-atlas]')?.addEventListener('click',()=>showAtlas(byId[selected].species));
 $('#surveyProgress').innerHTML='<p><b>'+completed()+'</b> / '+trees.length+' 株已完成记录</p><div class="progress-line" style="background:#e5e9df"><span style="background:#6b925a;width:'+completed()/trees.length*100+'%"></span></div><p style="font-size:13px">独立实操 '+handsCells()+'/2 格 · 郁闭度 '+(S.closure===null?'待估计':S.closure+'%')+'</p><small>完成任意2个有乔木的小样方的全部操作后，可以补全其余格。也可继续16格完整调查。</small>';
 $('#finishSurvey').disabled=handsCells()<2||S.closure===null;
 $('#quickFinish').disabled=$('#finishSurvey').disabled;
 $('#quickFinish').textContent=handsCells()<2?'实测 '+handsCells()+' / 2 格':S.closure===null?'待估郁闭度':'结束实测';
 const mode=pointMode?'lidar':forest?.mode||'walk';
 $('#view').dataset.mode=mode;
 $$('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===mode));$('#crosshair').classList.toggle('hidden',mode!=='walk');
 $('#sceneHint').textContent=mode==='overview'?'拖动旋转 · 滚轮缩放':'拖动环视 · 滚轮或 WASD 行走 · 点选树干';
 const t=byId[selected],p=t?photos[spMap[t.species].latin]:null;
 $('#fieldAtlas').hidden=!t||tool==='closure';
 if(t)$('#fieldAtlas').innerHTML=(p?.file?'<img src="'+esc(p.file)+'" alt="">':ico('growth'))+'<span><strong>'+t.species+'</strong><small>查看图鉴　↗</small></span>';
 $$('[data-tool]').forEach(b=>{b.classList.toggle('active',b.dataset.tool===tool);b.classList.toggle('used',b.dataset.tool==='closure'?S.closure!==null:!!S.operations[selected]?.[b.dataset.tool]);});
 renderTask();renderQuick();nextAction();fieldRoute();}
function fieldRoute(){
 const box=$('#fieldRoute');if(!box)return
 const t=byId[selected],done=handsCells()
 let label,detail,run,progress=''
 const next=$('#nextAction button')
 if(pointMode){label='返回样地测量';detail='点云用于对照观察。';run=()=>setView('walk')}
 else if(tool==='closure'&&S.closure===null){
   label='仰视估测郁闭度';detail='已观察 '+S.closureObservations.length+' / 3 处，再填全样地估计值。'
 }else if(!t){
   const ready=cellDone(...currentCell)
   label=ready?'进入下一小样方':'确认空格记录';detail=ready?'本格已记录，继续踏查。':'无达到胸径标准的树也需要记录。';run=()=>$(ready?'#nextCell':'#emptyConfirm').click()
 }else if(next){
   label=next.textContent;detail=S.full?'已补齐记录。可继续实测，或核对后制图。':done>=2?'已达两格要求，也可继续踏查。':'完成同一格的所有树，累计调查两格。';run=()=>next.click()
 }else{
   const k=pending(t.id)||'height',order=checklist.indexOf(k)+1
   label=tool===k?'第 '+order+' 步 · '+toolsData[k].name:'继续测量 · '+toolsData[k].name
   detail={height:'打开镜筒，先瞄树基，再瞄树顶。',dbh:'从上坡侧量到 1.30 m，再绕干围尺。',crown:'先量东西向，再量南北向。',growth:'观察树冠与枝叶，选择长势。',layer:'对比相邻树冠，确定乔木亚层。'}[k]
   progress='<div class="fieldTicks">'+checklist.map(x=>'<i class="'+(S.operations[t.id]?.[x]?'ok':k===x?'due':'')+'">'+toolsData[x].name+'</i>').join('')+'</div>'
   run=()=>{if(tool!==k&&!step&&!loadingMeasure)$('[data-tool="'+k+'"]').click();jump($('#task'))}
 }
 box.innerHTML='<div class="row between"><small>下一步</small><small>实操 '+done+' / 2 格</small></div><button>'+label+ico('arrow')+'</button><p>'+detail+'</p>'+progress
 box.querySelector('button').onclick=run||(()=>jump($('#task')))
}
function nextAction(){
 const el=$('#nextAction');if(!el)return
 el.innerHTML='';if(!selected)return;
 let n=cellTrees(...currentCell).find(t=>pending(t.id)),done=handsCells(),label,run;
 if(S.full&&S.closure!==null){label='查看完整调查表';run=()=>go(2)}
 else if(tool==='closure'&&S.closure!==null&&done>=2){label='整理全样地记录';run=finishSurvey}
 else if(!pending(selected)){
 if(n){label='下一株　'+n.id+' '+n.species;run=()=>selectTree(n.id)}
 else if(done>=2&&S.closure===null){label='估测全样地郁闭度';run=()=>$('[data-tool="closure"]').click()}
 else if(done>=2){label='整理全样地记录';run=finishSurvey}
 else{label='进入下一小样方';run=()=>$('#nextCell').click()}
 }
 if(run){el.innerHTML='<button class="primary">'+label+' '+ico('arrow')+'</button>';el.firstChild.onclick=run}
}
function photoHTML(latin,cls='tree-photo'){const p=photos[latin];return p?.file?'<img class="'+cls+'" src="'+esc(p.file)+'" alt="'+esc(latin)+'真实植物照片">':'<div class="'+cls+'" style="display:grid;place-items:center;text-align:center;font-size:12px;padding:8px;color:#667963">暂无已核验<br>开放照片</div>';}
function atlasHTML(t){const s=spMap[t.species],p=photos[s.latin];return '<div class="plant-card">'+photoHTML(s.latin)+'<div><h3>'+s.name+'</h3><i>'+s.latin+'</i><span class="tag">'+s.life+'</span><p class="muted" style="font-size:12px">'+t.id+' · （'+t.x+','+t.y+'）</p></div></div><p style="font-size:14px;margin-top:10px">'+esc(botanical[s.name]?.leaf||s.cue)+'</p><button class="outline small" data-atlas="1">打开植物图鉴</button>'+(p?.file?'<div class="specimen-credit" style="margin-top:5px">'+esc(p.credit.split(',')[0])+' · '+esc(p.license.toUpperCase())+'</div>':'');}
function showAtlas(name){openBook(name)}
function renderQuick(){let t=byId[selected],r=S.records[selected]||{};if(!t){$('#quickRecord').innerHTML='';return}$('#quickRecord').innerHTML='<div class="row">'+[['树高',r.height!==undefined?r.height+' m':'—'],['胸径',r.dbh!==undefined?r.dbh+' cm':'—'],['冠幅',r.crownX!==undefined?r.crownX+' × '+r.crownZ+' m':'—'],['长势',r.growth||'—'],['亚层',r.layer?'第 '+r.layer+' 亚层':'—']].map(a=>'<div><span>'+a[0]+'</span><b>'+a[1]+'</b></div>').join('')+'</div>';}
function renderTask(){
 const el=$('#task');if(!el)return;const spec=toolsData[tool],t=byId[selected];let content='<div class="row between"><h3>'+spec.label+' · '+spec.name+'</h3><button class="outline small" id="toolInfo">操作说明</button></div>';if(!t&&tool!=='closure'){el.innerHTML=content+'<p>请选择有乔木的小样方，或记录空样方。</p>';$('#toolInfo').onclick=()=>modal('<h2>'+spec.label+'</h2><p>'+spec.desc+'</p>');return}
 const rec=S.records[selected]||{};const used=S.operations[selected]?.[tool];let msg='',actions='',inst='';
 if(tool==='height'){if(step===0){msg='站在能看清树梢的位置，先瞄准树干与地面交接处。';actions='<button class="primary" data-measure="base">打开镜筒 · 瞄准树基</button>';}else if(step===1){msg='已锁定树基。保持站位，对准树冠最高点。';actions='<button class="primary" data-measure="top">瞄准树顶</button>';inst='树基锁定';}else{msg='树顶与树基的高差就是树高。请写入记录表。';actions='<button class="primary" data-measure="recordHeight">记录树高</button>';inst=t.height.toFixed(1)+' m';content+='<div class="measure-value">'+t.height.toFixed(1)+' <small>m</small></div>';}}
 if(tool==='dbh'){if(step===0){msg='从上坡侧的树干基部量到 1.30 m。围尺一周，读出周长，再换算直径。';actions='<button class="primary" data-measure="tape">定位 1.30 m 并围尺</button>';}else{const circumference=t.dbh*Math.PI;msg='胸高 1.30 m 处的树干周长为 '+circumference.toFixed(2)+' cm。用 DBH=C/π 得到胸径。';content+='<div class="measure-value">'+t.dbh.toFixed(2)+' <small>cm</small></div>';actions='<button class="primary" data-measure="recordDBH">记录胸径</button>';inst=circumference.toFixed(2)+' cm C';}}
 if(tool==='crown'){if(step===0){msg='与同伴分站在树冠东、西两端的正下方。对齐标杆上的同一水平面，拉直皮尺。';actions='<button class="primary" data-measure="crownX">拉尺 · 东西方向</button>';}else if(step===1){msg='东西向冠幅为 '+t.crownX.toFixed(1)+' m。换到南北两端，再测一次。';actions='<button class="primary" data-measure="crownZ">拉尺 · 南北方向</button>';inst=t.crownX.toFixed(1)+' m E–W';}else{msg='按东西、南北的顺序，记录两个方向的冠幅。';content+='<div class="measure-value">'+t.crownX.toFixed(1)+' × '+t.crownZ.toFixed(1)+' <small>m</small></div>';actions='<button class="primary" data-measure="recordCrown">记录冠幅</button>';inst=t.crownX.toFixed(1)+' × '+t.crownZ.toFixed(1)+' m';}}
 if(tool==='growth'){const cues={'好':'冠层枝叶较丰满，树干状态较完整。','一般':'冠层密度中等，部分枝叶生长较弱。','差':'树冠较稀疏，部分枝条衰弱。','微倾伏':'主干存在轻度倾斜，树体仍直立生长。'};msg='观察树干与树冠。这株树的'+cues[t.growth]+'请选择长势。';actions='<div class="answer-options">'+['好','一般','差','微倾伏'].map(g=>'<button class="outline '+(rec.growth===g?'active':'')+'" data-growth="'+g+'">'+g+'</button>').join('')+'</div>';}
 if(tool==='layer'){msg='这株树高约 '+t.height.toFixed(1)+' m。先看树冠在林中的位置。为便于练习，本样地将高于 16 m 的乔木记入第一亚层，其余记入第二亚层。';actions='<button class="outline" data-layer-answer="1">乔木第一亚层</button><button class="outline" data-layer-answer="2">乔木第二亚层</button><button class="small outline" data-measure="overviewLayer">俯视群落结构</button>';}
 if(tool==='closure'){msg='从三处仰视林冠，综合估计整块样地有多少地面被树冠覆盖。';actions='<div class="row">'+['西北观测点','中心观测点','东南观测点'].map((x,i)=>'<button class="small '+(S.closureObservations.includes(i)?(pointAt===i?'primary':'active'):'outline')+'" data-observe="'+i+'">'+x+(S.closureObservations.includes(i)?' ✓':'')+'</button>').join('')+'</div><div class="row"><input id="closure" type="range" min="0" max="100" step="1" value="'+(S.closure??70)+'" style="flex:1;min-width:120px;accent-color:#406742"><b id="closureValue">'+(S.closure??70)+'%</b><button class="primary" data-measure="recordClosure" '+(S.closureObservations.length<3?'disabled':'')+'>记录郁闭度</button></div>';if(S.closure!==null)msg+='　你的估测：'+S.closure+'%。模型树冠投影并集参考 '+D.plot.closureModel+'%。';}
 if(used&&tool!=='closure'&&!step)content=content.replace('</h3>',' <span class="tag">已记录</span></h3>');
 if(!step&&!loadingMeasure)$('#view').removeAttribute('data-aim');
 if(selected&&!step&&tool!=='closure'&&pending(selected)===tool)content=content.replace('<h3>','<h3><small class="toolStage">0'+(checklist.indexOf(tool)+1)+' / 05</small>');
 el.innerHTML=content+'<p>'+msg+'</p><div class="actions">'+actions+'</div>';if(step&&$('#fieldRoute p'))$('#fieldRoute p').textContent=msg;$('#toolInfo').onclick=()=>modal('<div class="eyebrow">调查工具 · 操作规范</div><h2>'+spec.label+'</h2><p>'+spec.desc+'</p>'+(tool==='dbh'?'<div class="formula">DBH = C / π</div>':'')+'<div class="callout">在野外，枝叶遮挡和坡度都会影响测量。读数异常时，应调整站位再测一次。</div>');
 if($('#instrument')){$('#instrument').classList.toggle('hidden',!inst||pointMode);$('#instrument').innerHTML=inst?'<small style="color:#afd5a6">'+spec.label.toUpperCase()+'</small><b>'+inst+'</b>测量模式':'';}
 $$('[data-measure]',el).forEach(b=>b.onclick=()=>onMeasure(b.dataset.measure));$$('[data-growth]',el).forEach(b=>b.onclick=()=>{if(b.dataset.growth!==t.growth){toast('再观察树冠、树干和枝叶状态后判断。');return}record('growth',{growth:b.dataset.growth});});$$('[data-layer-answer]',el).forEach(b=>b.onclick=()=>{if(+b.dataset.layerAnswer!==t.layer){toast('请再比较树冠位置。按本次练习的约定，恰好 16 m 仍归入第二亚层。');return}record('layer',{layer:+b.dataset.layerAnswer});});$$('[data-observe]',el).forEach(b=>b.onclick=()=>{const i=+b.dataset.observe;pointAt=i;keepSceneVisible();const p=[[-6,-6],[0,0],[6,6]][i];forest?.canopy(...p);if(!S.closureObservations.includes(i))S.closureObservations.push(i);save();renderTask();});$('#closure')?.addEventListener('input',e=>$('#closureValue').textContent=e.target.value+'%');
}
function keepSceneVisible(){
 const box=$('#view')?.getBoundingClientRect();
 const margin=($('.mast')?.offsetHeight||70)+10;
 if(box&&box.top<margin-4&&box.height+margin<window.innerHeight){
  window.scrollBy({top:box.top-margin,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
 }
}
function onMeasure(action){const t=byId[selected];if(loadingMeasure||pointMode)return;const advance=(n,d=750)=>{keepSceneVisible();const token=++motion,oldTree=selected,oldTool=tool;loadingMeasure=true;$('#view').dataset.aim=action;$('#crosshair').classList.remove('hidden');$$('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view==='walk'));$$('[data-measure]',$('#task')).forEach(b=>b.disabled=true);setTimeout(()=>{if(token!==motion)return;loadingMeasure=false;if(S.stage===1&&selected===oldTree&&tool===oldTool){step=n;renderTask();}},d);};
 switch(action){case 'base':case 'top':case 'tape':{
 keepSceneVisible();loadingMeasure=true;$('#fieldAtlas').hidden=true;$('#instrument').classList.add('hidden')
 const tag=++motion
 const miss=()=>{S.retries??={};S.retries[action]=(S.retries[action]||0)+1;save()}
 const cancel=()=>{loadingMeasure=false;step=0;forest.clearVisual();forest.walk();updateLab()}
 $('#task .actions').innerHTML='<button class="outline" id="cancelMeasure">取消测量</button>'
 $('#cancelMeasure').onclick=()=>{unmount();cancel()}
 $('#task p').textContent=action==='tape'?'从上坡侧地面起算，拖动标尺定位胸高。':'移动准星，点击镜筒内的'+(action==='base'?'树干基部。':'树冠最高点。')+'也可用方向键微调，回车确认。'
 if(action==='tape')staff(forest,t,()=>{forest.tape(1.3);advance(1,850)},cancel,miss)
 else aim(forest,t,action,()=>{if(tag!==motion)return;loadingMeasure=false;step=action==='base'?1:2;renderTask()},cancel,miss)
 break}case 'recordHeight':record('height',{height:t.height});break;

 case 'recordDBH':record('dbh',{dbh:t.dbh});break;case 'crownX':forest?.crown('x');advance(1,1400);break;case 'crownZ':forest?.crown('z');advance(2,1400);break;case 'recordCrown':record('crown',{crownX:t.crownX,crownZ:t.crownZ});break;case 'overviewLayer':setView('overview');break;
 case 'recordClosure':{if(S.closureObservations.length<3)return;S.closure=+$('#closure').value;save();toast(Math.abs(S.closure-D.plot.closureModel)<=10?'郁闭度已记录，估计与模型参考值较接近。':'已记录。可对照模型参考值，再观察林冠并修正。');updateLab();break;}}
}
function record(k,values){let r=S.records[selected]||{};S.records[selected]={...r,...values,system:!!r.system&&checklist.some(u=>u!==k&&!S.operations[selected]?.[u]),species:r.species||byId[selected].species};S.operations[selected]={...(S.operations[selected]||{}),[k]:true};save();const next=pending(selected);
 step=0;forest?.clearVisual();if(forest?.mode==='overview'||!['growth','layer'].includes(k))forest?.walk();
 if(next)tool=next;
 const label=k==='height'?values.height+' m':k==='dbh'?values.dbh+' cm':k==='crown'?values.crownX+' × '+values.crownZ+' m':k==='growth'?values.growth:'第 '+values.layer+' 亚层';
 toast(selected+'　'+toolsData[k].name+' '+label+' 已记录'+(!next?'，本株调查完成':''));
 updateLab();
}
function finishSurvey(){if(handsCells()<2||S.closure===null){toast('请完成2格乔木实操和郁闭度估测。');return}const missing=trees.filter(t=>!complete(t.id)).length;modal('<h2>完成野外调查</h2><div class="metrics"><div><b>'+handsCells()+'</b><span>独立实操小样方</span></div><div><b>'+completed()+'/'+trees.length+'</b><span>逐株记录</span></div></div><p>'+(missing?'你可以继续踏查全部 16 格，也可以导入剩余树木的模拟记录。表中会注明哪些记录由系统补全。':'乔木数据已填写完整，可以进入数据整理。')+'</p><div class="actions"><button class="outline" id="continueSurvey">继续实操</button><button class="primary" id="fillSurvey">'+(missing?'补全剩余 '+missing+' 株并查看表格':'确认完整数据表')+'</button></div>');
 $('#continueSurvey').onclick=()=>$('#modal').close();$('#fillSurvey').onclick=()=>{for(const t of trees){let r=S.records[t.id]||{};if(!complete(t.id)){S.records[t.id]={species:t.species,height:t.height,dbh:t.dbh,crownX:t.crownX,crownZ:t.crownZ,growth:t.growth,layer:t.layer,...Object.fromEntries(Object.entries(r).filter(([,v])=>v!==null&&v!=='')),system:true};}else if(r.system===undefined)r.system=!Object.keys(S.operations[t.id]||{}).length;}for(const [x,y] of cells)if(cellTrees(x,y).length===0&&!S.emptyCells.includes(key(x,y)))S.emptyCells.push(key(x,y));S.full=true;save();$('#modal').close();go(2);};}
function openLayer(layer){if(pointMode)setView("walk");if(loadingMeasure){toast("请先完成本次测量或点击取消。");return}selectedLayer=layer;S.layerSelected[layer]=true;save();let rows=D.layers[layer],ks=[...new Set(rows.map(t=>key(t.x,t.y)))],current=ks.includes(key(...currentCell))?key(...currentCell):ks[0];const label=layer==='shrub'?'灌木层':'草本层';const render=()=>{const [x,y]=current.split(',').map(Number);forest?.showLayer(layer,x,y);const rs=rows.filter(t=>key(t.x,t.y)===current);$('#modalContent').innerHTML='<h2>'+label+'嵌套样方观察</h2><p>教学模拟 · '+(layer==='shrub'?'2×2 m':'1×1 m')+' · 8个调查样方。选择一格观察，记录种类、个体数、盖度和高度。</p><div class="row" style="margin:12px 0"><label>样方号 <select id="nestedSelect">'+ks.map(k=>'<option '+(k===current?'selected':'')+'>'+k+'</option>').join('')+'</select></label></div><div class="grid" style="margin-bottom:14px">'+rs.map(r=>'<div class="card plant-card">'+photoHTML(r.latin)+'<div><b>'+r.species+'</b><small>'+r.latin+'</small><details><summary>识别要点</summary>'+esc(botanical[r.species]?.leaf||'')+'</details><p>观察：'+r.count+' 个体 · 盖度约 '+r.cover+'%</p></div></div>').join('')+'</div><div class="table-wrap"><table class="compact"><thead><tr><th>样方号</th><th>种类</th><th>个体数</th><th>盖度%</th><th>最高cm</th><th>一般cm</th><th>最低cm</th></tr></thead><tbody>'+rs.map(r=>'<tr><td>'+current+'</td><td>'+r.species+'</td>'+['count','cover','high','mid','low'].map(f=>'<td><input data-lrow="'+r.id+'" data-lfield="'+f+'" type="number" min="0" value="'+(S.layers[layer][r.id]?.[f]??r[f])+'"></td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="muted" style="font-size:13px">难以区分个体的植物，可采用盖度为主要指标。表中为简化观测读数。高度为最高、一般、最低。</p><div class="actions"><button class="outline" id="fillLayer">补全其他嵌套样方</button><button class="primary" id="saveLayer">记录此样方</button></div>';
 $('#nestedSelect').onchange=e=>{current=e.target.value;render()};$('#saveLayer').onclick=()=>{for(const r of rs){const vals={};$$('[data-lrow="'+r.id+'"]').forEach(i=>vals[i.dataset.lfield]=+i.value);S.layers[layer][r.id]={...r,...vals,system:false};}save();toast(label+'样方（'+current+'）已记录。');$('#modal').close();};$('#fillLayer').onclick=()=>{for(const r of rows)if(!S.layers[layer][r.id])S.layers[layer][r.id]={...Object.fromEntries(Object.entries(r).filter(([,v])=>v!==null&&v!=='')),system:true};save();toast('已补全'+label+'教学数据。');$('#modal').close();};};modal('<h2>观察嵌套样方</h2>');render();}
function recordTable(){
 const today=S.date,full=S.full;let meta=[['调查日期','<input type="date" id="surveyDate" value="'+esc(today)+'">'],['调查者','<input id="studentName" placeholder="姓名或小组" value="'+esc(S.student)+'">'],['样地编号','TM0016'],['样地面积','20 m × 20 m'],['地理位置','西天目山'],['海拔','626.8 m'],['植被类型','常绿—落叶阔叶混交林'],['坡向、坡度、土壤','暂无公开记录'],['经纬度','未提供精确坐标'],['地形','山地（模拟地形参考3409 DEM）'],['郁闭度（%）','<input id="closureInput" type="number" min="0" max="100" step="1" value="'+(S.closure??'')+'" placeholder="待估计" style="width:95px">'],['干扰状况','教学设定：内部连续林地']];
 $('#content').innerHTML=head('调查记录表','植物群落样地调查表（林木层，胸径 DBH ≥ 5 cm）','<button class="outline small" id="backLab">返回森林</button>')+steps([['核对表头','填写姓名、日期，核对郁闭度'],['检查逐株数据','检查缺项与单位，订正异常值'],[S.full?'确认调查表':'继续实测',S.full?'用核对后的数据做分析':'完成两格并估测郁闭度']])+'<div class="card"><div class="row between"><h3>样地基本情况</h3><span class="tag warn">逐株记录为教学模拟</span></div><div class="table-wrap" style="max-height:none;margin-top:12px"><table class="compact"><tbody>'+Array.from({length:6},(_,i)=>'<tr>'+meta.slice(i*2,i*2+2).map(([k,v])=>'<th style="background:#e9eee3;width:17%">'+k+'</th><td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><div class="callout" style="margin-top:14px">乔木层每株唯一编号，按（1,1）、（1,2）、（1,3）……排序。系统补全行与学生实操行分开标记，空样方仍纳入频度计算。以下单元格可编辑。</div><div class="table-actions"><button class="outline small" id="exportTree">导出乔木层CSV（Excel可打开）</button><button class="outline small" id="validateData">检查数据</button><span class="tag">'+completed()+'/'+trees.length+'条完整记录</span></div><div id="validation" aria-live="polite"></div><div class="table-wrap"><table class="compact" id="treeTable"><thead><tr><th>序号</th><th>X</th><th>Y</th><th>植物名称</th><th>层次位置</th><th>高度（m）</th><th>胸径（cm）</th><th>冠幅（m×m）</th><th>长势</th><th>记录来源</th></tr></thead><tbody>'+cells.map(([x,y])=>{const ts=cellTrees(x,y);if(!ts.length)return '<tr><td>—</td><td>'+x+'</td><td>'+y+'</td><td colspan="7">无DBH≥5 cm乔木 · 已调查空格（保留频度分母）</td></tr>';return ts.map(t=>{const r=S.records[t.id]||{};return '<tr><td>'+t.num+'</td><td>'+x+'</td><td>'+y+'</td><td><select data-id="'+t.id+'" data-field="species"><option value="">待识别</option>'+D.species.map(s=>'<option '+((r.species||t.species)===s.name?'selected':'')+'>'+s.name+'</option>').join('')+'</select></td><td><select data-id="'+t.id+'" data-field="layer"><option value="">—</option><option value="1" '+(r.layer==1?'selected':'')+'>第一亚层</option><option value="2" '+(r.layer==2?'selected':'')+'>第二亚层</option></select></td><td><input type="number" step=".1" min="0" data-id="'+t.id+'" data-field="height" value="'+(r.height??'')+'"></td><td><input type="number" step=".01" min="5" data-id="'+t.id+'" data-field="dbh" value="'+(r.dbh??'')+'"></td><td><div class="row" style="flex-wrap:nowrap;gap:4px"><input type="number" step=".1" min="0.1" data-id="'+t.id+'" data-field="crownX" value="'+(r.crownX??'')+'" style="width:62px"> × <input type="number" step=".1" min="0.1" data-id="'+t.id+'" data-field="crownZ" value="'+(r.crownZ??'')+'" style="width:62px"></div></td><td><select data-id="'+t.id+'" data-field="growth"><option value="">—</option>'+['好','一般','差','微倾伏'].map(a=>'<option '+(r.growth===a?'selected':'')+'>'+a+'</option>').join('')+'</select></td><td>'+(r.system?'<span class="tag warn">系统补全</span>':complete(t.id)?'<span class="tag">学生记录</span>':r.height||r.dbh?'<small>记录中</small>':'<small>待调查</small>')+'</td></tr>'}).join('')}).join('')+'</tbody></table></div></div>'+
 ['shrub','herb'].map(l=>layerTable(l)).join('')+'<div class="actions"><button class="outline" id="backLab2">继续野外调查</button><button class="primary" id="toAnalysis" '+(!S.full||S.closure===null?'disabled':'')+'>确认调查表，进入数据分析</button></div>';
 way([()=>jump($('#studentName'),true),()=>{validate(true);jump($('#validateData'),true)},()=>{if(!S.full){go(1);return}if(validate(true))go(3);else jump($('#validation'))}]);
 $('#backLab').onclick=$('#backLab2').onclick=()=>go(1);$('#studentName').onchange=e=>{S.student=e.target.value;save()};$('#surveyDate').onchange=e=>{S.date=e.target.value;save()};$('#closureInput').onchange=e=>{S.closure=e.target.value===''?null:Math.max(0,Math.min(100,+e.target.value));save();$('#toAnalysis').disabled=!S.full||S.closure===null;};
 $('#treeTable').addEventListener('change',e=>{let input=e.target.closest('[data-id]');if(!input)return;let id=input.dataset.id,f=input.dataset.field,v=input.value;S.records[id]={...(S.records[id]||{}),[f]:v===''?null:['species','growth'].includes(f)?v:+v};save();});$('#validateData').onclick=()=>{validate(true);jump($('#validateData'))};$('#toAnalysis').onclick=()=>{if(validate(true))go(3)};$('#exportTree').onclick=exportTrees;
 $$('[data-layer-export]').forEach(b=>b.onclick=()=>exportLayers(b.dataset.layerExport));$$('[data-layer-edit]').forEach(b=>b.onchange=()=>{const l=b.dataset.layerEdit,id=b.dataset.row,f=b.dataset.field;S.layers[l][id][f]=b.value===''?null:+b.value;save();});
}
function layerTable(l){const label=l==='shrub'?'灌木层':'草本层',rs=Object.values(S.layers[l]);return '<div class="section card"><div class="row between"><h3>'+label+'调查记录表</h3>'+(rs.length?'<button class="outline small" data-layer-export="'+l+'">导出CSV</button>':'<span class="tag">选做未调查</span>')+'</div>'+(rs.length?'<div class="table-wrap" style="margin-top:12px"><table class="compact"><thead><tr><th rowspan="2">样方号</th><th rowspan="2">种类</th><th rowspan="2">个体数</th><th rowspan="2">盖度（%）</th><th colspan="3" style="text-align:center">高度（cm）</th><th rowspan="2">记录来源</th></tr><tr><th>最高</th><th>一般</th><th>最低</th></tr></thead><tbody>'+rs.map(r=>'<tr><td>'+key(r.x,r.y)+'</td><td>'+r.species+'</td>'+['count','cover','high','mid','low'].map(f=>'<td><input type="number" min="0" data-layer-edit="'+l+'" data-row="'+r.id+'" data-field="'+f+'" value="'+(r[f]??'')+'"></td>').join('')+'<td><span class="tag '+(r.system?'warn':'')+'">'+(r.system?'系统补全':'学生记录')+'</span></td></tr>').join('')+'</tbody></table></div>':'<p class="muted">未选做该层调查。不会纳入乔木层统计，也不会影响基本学习评价。</p>')+'</div>';}
function validate(display=false){const err=[];for(const t of trees){const r=S.records[t.id]||{};if(!complete(t.id)){err.push(t.id+' 缺少测量值');continue}if(!(r.height>0&&r.height<=70&&r.dbh>=5&&r.dbh<=300&&r.crownX>0&&r.crownX<=30&&r.crownZ>0&&r.crownZ<=30))err.push(t.id+' 测量值范围或单位异常');const cap=botanical[r.species||t.species]?.maxHeight;if(cap&&r.height>cap*1.25)err.push(t.id+' 超出图鉴参考树高，请核对物种和单位');if((r.height*100/r.dbh>160||r.height*100/r.dbh<12||Math.max(r.crownX,r.crownZ)>r.height*1.6||Math.max(r.crownX,r.crownZ)>4*Math.min(r.crownX,r.crownZ)))err.push(t.id+' 树高、胸径与冠幅的比例超出本练习范围，请复核');if(!spMap[r.species||t.species])err.push(t.id+' 树种缺失');}
 if(S.closure===null||S.closure<0||S.closure>100)err.push('郁闭度应为0～100%');if(display&&$('#validation'))$('#validation').innerHTML='<div class="callout '+(err.length?'warn':'')+'" style="margin-bottom:12px">'+(err.length?'检查发现 '+err.length+' 项需修正：'+esc(err.slice(0,8).join('。')):'检查通过。'+(S.full?'请确认调查表，进入数据分析。':'请回到林间实测，完成调查并整理数据。'))+'</div>';return err.length===0;}
function download(name,rows,type='text/csv;charset=utf-8'){let s=Array.isArray(rows)?'\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n'):rows;const url=URL.createObjectURL(new Blob([s],{type}));let a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function exportTrees(){const rows=[['植物群落样地调查表（林木层，DBH≥5 cm）'],['样地','TM0016','调查者',S.student,'调查日期',S.date,'样地面积(m²)',400,'海拔(m)',626.8,'郁闭度(%)',S.closure],['数据性质','GinkgoDB真实物种名录。所有逐株数据为教学模拟'],['序号','X','Y','植物名称','层次位置','高度(m)','胸径(cm)','冠幅东西(m)','冠幅南北(m)','长势','记录来源']];for(const [x,y] of cells){const ts=cellTrees(x,y);if(!ts.length)rows.push(['',x,y,'无DBH≥5cm乔木']);for(const t of ts){const r=S.records[t.id]||{};rows.push([t.num,t.x,t.y,r.species||t.species,r.layer,r.height,r.dbh,r.crownX,r.crownZ,r.growth,r.system?'系统补全':complete(t.id)?'学生记录':'待测']);}}download('TM0016_乔木层调查记录.csv',rows);}
function exportLayers(l){download('TM0016_'+(l==='shrub'?'灌木层':'草本层')+'.csv',[['样方号','种类','个体数','盖度（%）','最高(cm)','一般(cm)','最低(cm)','来源'],...Object.values(S.layers[l]).map(r=>[key(r.x,r.y),r.species,r.count,r.cover,r.high,r.mid,r.low,r.system?'系统补全':'学生记录'])]);}








function stats(){const rows=trees.map(t=>({...t,...S.records[t.id],species:S.records[t.id]?.species||t.species})).filter(t=>t.height>0&&t.dbh>=5&&t.crownX>0&&t.crownZ>0),N=rows.length;const group={};for(const t of rows){let g=group[t.species]??={name:t.species,n:0,q:new Set(),ba:0,h:0};g.n++;g.q.add(key(t.x,t.y));g.ba+=Math.PI*(t.dbh/100)**2/4;g.h+=t.height;}
 const items=Object.values(group),Q=16,A=400,totalF=items.reduce((s,g)=>s+g.q.size,0),ba=items.reduce((s,g)=>s+g.ba,0);
 items.forEach(g=>{g.q=g.q.size;g.abund=g.n/Q;g.density=g.n/A;g.freq=g.q/Q*100;g.rd=g.n/N*100;g.rf=g.q/totalF*100;g.rdo=g.ba/ba*100;g.iv=(g.rd+g.rf+g.rdo)/3;g.h/=g.n;});const life={};for(const r of rows){let lifeName=spMap[r.species]?.life||'未确定';life[lifeName]=(life[lifeName]||0)+1;}const xs=rows.map(r=>r.dbh),ys=rows.map(r=>(+r.crownX + +r.crownZ)/2),mean=a=>a.reduce((s,x)=>s+x,0)/a.length,mx=mean(xs),my=mean(ys);let num=0,dx=0,dy=0;for(let i=0;i<xs.length;i++){num+=(xs[i]-mx)*(ys[i]-my);dx+=(xs[i]-mx)**2;dy+=(ys[i]-my)**2;}const corr=dx&&dy?num/Math.sqrt(dx*dy):null;return{rows,N,A,Q,items,ba,life,corr,upper:rows.filter(t=>t.layer==1).length,meanH:mean(rows.map(t=>t.height)),maxH:Math.max(...rows.map(t=>t.height))};}
function steps(items){
 return '<div class="waypoints" aria-label="本页操作顺序">'+items.map(([t,sub],i)=>'<button data-way="'+i+'"><b>0'+(i+1)+'</b><span><strong>'+t+'</strong><small>'+sub+'</small></span>'+ico('arrow')+'</button>').join('')+'</div>'
}
function way(actions){$$('[data-way]').forEach((b,i)=>b.onclick=actions[i])}
function analysis(){
 const st=stats()
 $('#content').innerHTML=head('群落数据分析','从一个树种入手，看看它的株数、分布和胸高断面积如何影响重要值。','<button class="outline small" id="backTable">查看完整记录表</button>')+
 steps([['读懂指标','点选术语，换树种看算例'],['选题制图','选问题、指标和图形，再生成'],['记录发现','收图后写笔记，整理研学报告']])+
 '<div class="census">'+[[st.N,'株乔木'],[st.items.length,'个树种'],[st.Q,'个小样方'],[st.A,'m² 调查面积']].map(([v,u])=>'<span><b>'+v+'</b> '+u+'</span>').join('')+'</div>'+
 '<div class="card" id="knowledge"></div><div id="workbench"></div><section id="summaryTable" class="section"><div class="section-head"><div><h2>群落数量特征汇总表</h2><p>点表头查看符号含义。点某个数值，可以看到这个树种的计算过程。</p></div></div><div class="card" id="statTable">'+statTableHTML(st)+'</div></section><div class="actions"><button class="outline" id="exportStats">导出数量特征 CSV</button><button class="primary" id="goReport" '+(!S.generated.length?'disabled':'')+'>进入研学报告</button></div>'
 workbench(st,S,save,toast,esc)
 lessons(st,S,save,modal,esc)
 way([()=>jump($('#knowledge')),()=>jump($('#workbench')),()=>{
  if(S.folio.length)jump($('#collection'))
  else if($('#keepChart')){jump($('#keepChart'),true);toast('点击「收进研学报告」保存当前图表。')}
  else {jump($('#workbench'));toast('先生成一张图，再把它收进研学报告。')}
 }])
 $('#backTable').onclick=()=>go(2)
 $('#goReport').onclick=()=>go(4)
 $('#exportStats').onclick=()=>download('TM0016_数量特征.csv',[['树种','株数','出现格数','多度(平均/格)','密度(株/m²)','频度%','胸高断面积合计（m²）','相对密度 RD（%）','相对频度 RF（%）','相对显著度 RDo（%）','重要值 IV（%）'],...stats().items.sort((a,b)=>b.iv-a.iv).map(g=>[g.name,g.n,g.q,fmt(g.abund,3),fmt(g.density,4),fmt(g.freq),fmt(g.ba,5),fmt(g.rd),fmt(g.rf),fmt(g.rdo),fmt(g.iv)])])
}
function summary(s){const rank=[...s.items].sort((a,b)=>b.iv-a.iv),num=[...s.items].sort((a,b)=>b.n-a.n),top=rank[0],second=rank[1],types=Object.entries(s.life).map(([n,v])=>n+' '+v+'株（'+fmt(v/s.N*100,1)+'%）').join('、');return '本次调查以西天目山 TM0016 的物种名录为基础，使用模拟的逐株数据。样地海拔 626.8 m，面积 400 m²。在 16 个小样方中，共记录到'+s.N+'株胸径不小于 5 cm 的木本植物，共'+s.items.length+'个树种。按生活型统计，'+types+'。\n\n先比较各树种的株数，再看它们占据的空间。'+num[0].name+'的株数最多（'+num[0].n+'株）。结合相对密度、相对频度和相对显著度，'+top.name+'的重要值最高（'+fmt(top.iv,2)+'%）'+(second?'，'+second.name+'次之（'+fmt(second.iv,2)+'%）':'')+'。这表明需要同时考虑个体数量、空间分布及胸高断面积，才能较全面判断群落优势种。\n\n样地平均树高为'+fmt(s.meanH,1)+' m，最高'+fmt(s.maxH,1)+' m，第一亚层'+s.upper+'株、第二亚层'+(s.N-s.upper)+'株。'+(s.corr===null?'胸径或平均冠幅没有变化，无法计算相关系数。':'胸径与平均冠幅的皮尔逊相关系数 r = '+fmt(s.corr,3)+'，'+(s.corr>0?'二者在该模拟样地中呈正相关':s.corr<0?'二者在该模拟样地中呈负相关':'未见线性相关')+'。')+'个体差异可能与树种特性、冠层位置和邻近竞争有关，但不能据相关直接判定因果。\n\n本次目测郁闭度为'+S.closure+'%，与模型投影并集参考值'+D.plot.closureModel+'%相比'+(Math.abs(S.closure-D.plot.closureModel)<=10?'较接近':'存在一定差异')+'。本调查的物种名录和样地基本信息来自GinkgoDB公开记录，逐株位置、数值与林层结构为教学模拟，不代表TM0016真实群落的定量结论。3409点云为另一独立参考数据。真实研究仍需现场测量、核对样方和扩大调查范围。';}
function report(){let s=stats(),prep=(S.prep.choice?14:0)+(S.prep.area?6:0),practice=Math.min(30,handsCells()*15)+(S.closure!==null?Math.abs(S.closure-D.plot.closureModel)<=10?10:7:0),ana=Math.min(25,S.generated.length*5)+(S.matched?5:0),rep=S.reportSaved?10:0,score=prep+practice+ana+rep;$('#content').innerHTML=head('研学报告','从图中选两个数字支持判断，写下一个需要回到样地核实的问题。','<button class="outline small" id="reportBack">继续数据分析</button>')+steps([['回看图表',S.folio.length?'对照笔记，挑出支持判断的数据':'回到工作台收录图表'],['撰写总结','写出发现、证据和调查局限'],['保存并导出','核对姓名，保存报告再导出']])+'<div class="completion"><div class="scorecircle">'+score+'<small style="font-size:12px">/ 100</small></div><div><h2>你的调查实践报告</h2><p>已完成 '+handsCells()+' 个独立实操小样方、'+completed()+' 株林木记录，探究了 '+S.generated.length+' 个问题，收录了 '+S.folio.length+' 张图。</p><p class="muted">完成两格或全部 16 格，按同一标准评价。灌木和草本调查为选做。</p></div></div><div class="grid" style="margin-top:18px"><div class="card"><h3>过程性评价</h3><table><thead><tr><th>评价维度</th><th>得分</th><th>证据</th></tr></thead><tbody>'+[['调查原理',prep+'/20','面积判断与样地选择'],['调查实践',practice+'/40','完整仪器操作、估测郁闭度'],['数据分析',ana+'/30','图表生成、公式配对'],['综合总结',rep+'/10','编辑保存调查结论']].map(x=>'<tr><td>'+x[0]+'</td><td><b>'+x[1]+'</b></td><td>'+x[2]+'</td></tr>').join('')+'</tbody></table></div><div class="card"><h3>接下来可以完善</h3><div class="guide-list"><article><h3>'+(S.prep.area?'✓':'○')+' 最小面积与选样原则</h3><p>'+(S.prep.area?'已理解本次面积的选择。':'回到先导尝试面积题。')+'</p></article><article><h3>'+(S.generated.length>=5?'✓':'○')+' 数据分析完整性</h3><p>已分析 '+S.generated.length+' 项研究问题。完成 5 项可获得全部制图分。</p></article><article><h3>'+(S.matched?'✓':'○')+' 数量特征公式</h3><p>'+(S.matched?'已完成配对。':'可返回分析页面完成配对。')+'</p></article></div></div></div><section class="section"><div class="section-head"><div><h2>撰写群落调查报告</h2><p>先尝试依据证据自主概括。可查看基于当前数据生成的参考总结，再编辑。</p></div></div><div class="card report-card"><div class="row between"><label>调查者 <input id="reportStudent" value="'+esc(S.student)+'" placeholder="姓名或小组"></label><button id="refSummary" class="outline">查看参考总结</button></div><textarea id="reportText" rows="15" placeholder="请写出物种组成、优势种、垂直结构及胸径—冠幅关系，并说明本次调查的数据来源与局限。">'+esc(S.report)+'</textarea><div class="actions"><button class="outline" id="downloadReport">导出报告</button><button class="primary" id="saveReport">保存我的总结</button></div></div></section>';const r=S.retries||{}
const errors=(r.base||0)+(r.top||0)+(r.tape||0)
const advice=errors?'本次练习中，树基瞄偏 '+(r.base||0)+' 次，树顶瞄偏 '+(r.top||0)+' 次，围尺高度偏离 '+(r.tape||0)+' 次。'+((r.top||r.base)?'复测时，先沿树干确认目标树冠，再从同一站位锁定树基和树顶。':'')+(r.tape?'从上坡侧量至 1.30 m，检查尺带是否扭曲。':''):'试一试在镜筒中隐藏提示圈，再对同一株树独立测高。'
$('.completion').insertAdjacentHTML('afterend','<p class="callout"><b>操作回顾　</b>'+advice+' 纠错次数不影响得分。</p>')
if(S.review)$('#reportText').insertAdjacentHTML('beforebegin','<p class="callout">已保留你的原稿。样株尺寸已校订，请按新图表复核结论和数字后再保存。</p>')
gallery($('#content'),S,s,esc,save);
way([()=>S.folio.length?jump($('#collection')):go(3),()=>jump($('#reportText'),true),()=>jump($('#saveReport'),true)]);
$('#reportBack').onclick=()=>go(3);$('#reportStudent').onchange=e=>{S.student=e.target.value;save()};$('#reportText').oninput=e=>{S.report=e.target.value;S.reportSaved=false;save();};$('#refSummary').onclick=()=>modal('<h2>基于完整数据的参考总结</h2><div class="report-content">'+esc(summary(stats()))+'</div><div class="actions"><button class="outline" id="closeReference">仅查看</button><button class="primary" id="useReference">载入参考总结并编辑</button></div>');$('#saveReport').onclick=()=>{if(S.report.trim().length<25){toast('请至少写出有证据支持的完整调查结论。');return}S.reportSaved=true;S.review=false;
if(!save()){S.reportSaved=false;toast('本机未能保存，请先导出报告。');return}
const archived=addToJournal(S.report,handsCells(),completed())
report();toast(archived?'报告已保存，已收录到终章科考手记。':'报告已保存，手记空间不足，请导出报告。');};$('#downloadReport').onclick=()=>download('TM0016_个人调查报告.txt','GeoVoya｜植物群落调查报告\n调查者：'+S.student+'\n日期：'+S.date+'\n\n'+(S.report||'尚未撰写总结')+'\n\n数据声明：逐株数据为教学模拟。','text/plain;charset=utf-8');}
document.addEventListener('click',e=>{if(e.target.id==='closeReference')$('#modal').close();if(e.target.id==='useReference'){S.report=summary(stats());S.reportSaved=false;save();$('#reportText').value=S.report;$('#modal').close();toast('已载入参考总结，可自主修改。');}});
window.addEventListener('resize',()=>{if(S.stage===0){drawCurve();$$('.candidate').forEach(c=>drawCandidate(c,+c.dataset.candidate));}});
render();