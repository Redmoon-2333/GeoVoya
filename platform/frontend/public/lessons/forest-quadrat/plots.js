const $=s=>document.querySelector(s)
const questions=[
 ['abundance','哪些树种数量多？',['n','rd','density'],'先看个体数，或换算成单位面积的株数、全部个体中的比例。'],
 ['height','不同高度段各有多少株？',['hbins'],'将树高按每 5 m 分组，统计各组株数。'],
 ['importance','综合来看，哪些树种占优势？',['iv'],'同时考虑数量、出现范围和胸高断面积。'],
 ['scatter','胸径与平均冠幅有什么关系？',['dw'],'每个点代表一株树，需成对保留两项测量值。'],
 ['life','不同生活型的组成有何差别？',['life','lifePct'],'按生活型分组，分别统计个体数或占比。'],
 ['frequency','哪些树种分布得更广？',['freq','q','rf'],'按出现的格数比较，同一格的同种树只计一次。'],
 ['size','哪些树种的树干总体更粗壮？',['dbh'],'个体数多也会使断面积总和变大。请比较各树种的平均直径。'],
 ['basal','哪些树种占据更多胸高断面积？',['ba','rdo'],'先求每株的胸高断面积，再按树种加总，或看它占总量的比例。'],
 ['dbhBins','林中哪个径级的树最多？',['dbins'],'将胸径按区间分组，比较各组的株数。'],
 ['layers','两个乔木亚层分别有多少株？',['layer'],'按记录表的亚层字段分类，分别计数。'],
 ['crown','不同树种平均冠幅有何差异？',['cw'],'每株先取东西与南北两向的均值，再按树种求平均。'],
 ['hh','树干较粗的树也更高吗？',['dh'],'把每株的胸径与树高配对观察。'],
 ['grid','哪些小样方的树更密？',['grid'],'每格面积相同，比较各格中的株数。空格也要保留。'],
 ['tall','哪些树种平均更高？',['h'],'对各树种分别求树高的算术平均值。']
]
const fields={
 n:['个体株数','株',0],freq:['频度','%',2],h:['平均树高','m',2],ba:['胸高断面积合计','m²',3],density:['密度','株/ha',0],rd:['相对密度','%',2],hbins:['树高分组株数','株',0],dw:['胸径与平均冠幅','m',2],rf:['相对频度','%',2],life:['生活型株数','株',0],dbins:['胸径分组株数','株',0],iv:['乔木重要值','%',2],rdo:['相对显著度','%',2],dh:['胸径与树高','m',2],layer:['亚层株数','株',0],cw:['平均冠幅','m',2],q:['出现格数','格',0],dbh:['平均胸径','cm',2],lifePct:['生活型株数占比','%',2],grid:['各格株数','株',0]
}
const graphs={bar:'水平条形图',column:'柱形图',stick:'棒棒糖图',dot:'点图',pie:'扇形图',ring:'环形图',hist:'直方图',path:'频数折线图',scatter:'散点图',group:'分亚层散点图',fit:'散点图与拟合线',map:'格网热力图'}
function choices(k){if(['dw','dh'].includes(k))return ['scatter','group','fit']
 const a=['bar','column','stick','dot']
 if(['n','rd','ba','rdo','life','layer','lifePct'].includes(k))a.push('ring','pie')
 if(k==='hbins'||k==='dbins')a.unshift('hist','path')
 if(k==='grid')a.unshift('map')
 return a
}
const green='#235b4a',clay='#b15c32',light='#d2d8c8',palette=['#205849','#ae6434','#85a466','#57799f','#d6af63','#526a3b','#9f5157','#449189','#9e8159','#afb669','#6a689a','#935e40','#7d977e','#d8916b','#9b7233','#58756d','#466389','#854c70','#706746']
const txt=(x,y,s,a='middle',size=15,c='#243e35')=>`<text x="${x}" y="${y}" text-anchor="${a}" font-size="${size}" fill="${c}">${s}</text>`
const path=(d,c=light,w=1)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`
const rect=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
function values(k,s){
 const mean=t=>(+t.crownX+ +t.crownZ)/2
 if(['dh','dw'].includes(k))return s.rows.map(t=>[t.id+' '+t.species,t.dbh,k==='dw'?mean(t):t.height,t.layer])
 if(k==='grid')return Array.from({length:16},(_,i)=>{const a=Math.floor(i/4)+1,b=i%4+1;return [a+','+b,s.rows.filter(t=>t.x===a&&t.y===b).length]})
 if(['life','lifePct'].includes(k))return Object.entries(s.life).map(([a,b])=>[a,k==='life'?b:b/s.N*100])
 if(k==='layer')return [['第一亚层',s.upper],['第二亚层',s.N-s.upper]]
 if(['hbins','dbins'].includes(k)){
 const ht=k==='hbins',step=ht?5:10,v=s.rows.map(t=>ht?t.height:t.dbh)
 return Array.from({length:Math.floor(Math.max(...v)/step)+1},(_,i)=>[i*step+'–'+(i+1)*step,v.filter(n=>n>=i*step&&n<(i+1)*step).length])}
 return s.items.map(a=>[a.name,k==='density'?a.density*10000:['dbh','cw'].includes(k)?s.rows.filter(t=>t.species===a.name).reduce((sum,t)=>sum+(k==='dbh'?+t.dbh:mean(t)),0)/a.n:a[k]]).sort((a,b)=>b[1]-a[1])
}
function render(s,conf){
 const {k,g}=conf,rows=values(k,s),[name,unit,digits]=fields[k],fmt=n=>Number(n).toFixed(digits),max=Math.max(...rows.map(r=>r[1])),n=rows.length
 let H=490,body='',note='',xlab=k==='hbins'?'树高区间（m）':k==='dbins'?'胸径区间（cm）':''
 const mark=(desc,el)=>`<g class="datum" data-tip="${desc}" tabindex="0" aria-label="${desc}"><title>${desc}</title>${el}</g>`
 const arg=rows.filter(r=>r[1]===max).map(r=>r[0]).join('、')
 const label=(a,b)=>a+' · '+fmt(b)+' '+unit
 const title=name+'（'+unit+'）'
 note=`${arg} 的${name}最高，为 ${fmt(max)} ${unit}。`
 if(k==='n'||k==='rd')note+='再比较它的相对显著度，数量和断面积的排序一致吗？'
 if(k==='freq')note+='同种多株出现在同一格只计一次，分母为 16 格。'
 if(k==='iv')note+='重要值取相对密度、相对频度和相对显著度的平均值。'
 if(k==='density')note+='按 400 m² 样地折算为每公顷株数，不代表整片森林。'
 if(k==='grid')note+='每格 25 m²，横向为 Y 列，纵向为 X 行。'
 if(xlab)note=`${xlab}中，${arg} 这一组别的株数最多，共 ${max} 株。各区间含下限、不含上限。`
 if(g==='map'){
 H=518
 rows.forEach(([a,b],i)=>{const x=192+i%4*101,y=62+Math.floor(i/4)*101,level=Math.round(b/max*4)
 body+=mark(label(a,b),rect(x,y,98,98,['#ecebdc','#d7e5bd','#a1c387','#558361','#22543f'][level],4)+txt(x+49,y+27,'（'+a+'）','middle',14,level>2?'white':green)+txt(x+49,y+69,b+' 株','middle',23,level>2?'white':green))})
 body+=txt(400,495,'北 ↑　　浅色至深色表示株数增加')
 }else if(['scatter','fit','group'].includes(g)){
 const X=Math.ceil(max/10)*10,Y=Math.ceil(Math.max(...rows.map(r=>r[2]))/(k==='dh'?5:1))*(k==='dh'?5:1)
 const px=x=>75+x/X*668,py=y=>416-y/Y*328
 body+=txt(72,62,k==='dh'?'树高 / m':'平均冠幅 / m','start')+txt(410,470,'胸径 / cm')
 for(let i=0;i<=5;i++){let x=px(i/5*X),y=py(i/5*Y);body+=path(`M75 ${y}H743M${x} 88V416`)+txt(62,y+5,(i/5*Y).toFixed(1),'end')+txt(x,440,+(i/5*X).toFixed(1))}
 let mx=rows.reduce((a,t)=>a+t[1],0)/n,my=rows.reduce((a,t)=>a+t[2],0)/n,xy=0,xx=0,yy=0
 for(const [a,x,y,l] of rows){xy+=(x-mx)*(y-my);xx+=(x-mx)**2;yy+=(y-my)**2
 body+=mark(a+'　胸径 '+x+' cm　'+(k==='dh'?'树高 ':'平均冠幅 ')+fmt(y)+' m',`<circle cx="${px(x)}" cy="${py(y)}" r="6.3" opacity=".82" stroke="white" fill="${g==='group'&&+l===1?clay:green}"/>`)}
 if(g==='group')body+=txt(555,58,'● 第一亚层','start',16,clay)+txt(654,58,'● 第二亚层','start',16,green)
 if(g==='fit'&&xx>0){const m=xy/xx,b=my-m*mx,range=rows.map(t=>t[1]),x1=Math.min(...range),x2=Math.max(...range)
 body+=`<defs><clipPath id="fitzone"><rect x="75" y="88" width="668" height="328"/></clipPath></defs><g clip-path="url(#fitzone)">${path(`M${px(x1)} ${py(m*x1+b)}L${px(x2)} ${py(m*x2+b)}`,clay,2.2)}</g>`+txt(740,56,`y = ${m.toFixed(3)}x ${b<0?'−':'+'} ${Math.abs(b).toFixed(2)}`,'end',17,clay)}
 note=xx*yy?`每个点代表一株树，样本量 n = ${n}。皮尔逊相关系数 r = ${(xy/Math.sqrt(xx*yy)).toFixed(3)}。观察离散程度，相关性不能单独说明因果。`:'至少一项变量没有变化，无法计算相关系数。'
 }else if(g==='ring'||g==='pie'){
 const total=rows.reduce((a,r)=>a+r[1],0),cx=212,cy=Math.max(244,(n*26+122)/2),radius=163
 H=Math.max(463,n*26+106);let theta=-Math.PI/2
 rows.forEach(([a,b],i)=>{
 let arc=b/total*2*Math.PI,to=theta+arc,col=palette[i%palette.length],x=angle=>cx+radius*Math.cos(angle),y=angle=>cy+radius*Math.sin(angle)
 const slice=b===total?`<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${col}"/>`:`<path d="M${cx} ${cy}L${x(theta)} ${y(theta)}A${radius} ${radius} 0 ${arc>Math.PI?1:0} 1 ${x(to)} ${y(to)}Z" fill="${col}" stroke="#fffdf6"/>`
 const py=cy-(n-1)*13+i*26,percent=(100*b/total).toFixed(1)+'%'
 body+=mark(label(a,b)+' · 占比 '+percent,slice+rect(424,py-11,13,13,col,3)+txt(450,py,a,'start',16)+txt(645,py,fmt(b),'end',16)+txt(742,py,percent,'end',15,green));theta=to
 })
 if(g==='ring')body+=`<circle cx="${cx}" cy="${cy}" r="96" fill="#fffdf6"/>`+txt(cx,cy-6,fmt(total),'middle',31,green)+txt(cx,cy+25,'合计 / '+unit)
 }else if(['bar','stick','dot'].includes(g)){
 const step=n<8?54:30;H=90+step*n
 rows.forEach(([a,b],i)=>{const y=70+step*i,x=124+b/max*557,col=b===max?green:'#82a178'
 body+=mark(label(a,b),txt(108,y+5,a,'end',16)+path(`M124 ${y}H681`,'#e3e6d9',1)+(g==='bar'?rect(124,y-9,x-124,18,col,3):(g==='stick'?path(`M124 ${y}H${x}`,col,4):'')+`<circle cx="${x}" cy="${y}" r="7" fill="${col}"/>`)+txt(x+13,y+5,fmt(b),'start',16,col===green?green:'#415546'))
 })
 }else{
 const w=685/n,h=287,base=364
 for(let i=0;i<=4;i++){const y=base-i*h/4;body+=path(`M80 ${y}h685`)+txt(68,y+4,+(i*max/4).toFixed(digits+2),'end',14)}
 if(g==='path')body+=path(rows.map(([,b],i)=>(i?'L':'M')+(80+w*(i+.5))+' '+(base-b/max*h)).join(' '),green,3)
 rows.forEach(([a,b],i)=>{const x=80+w*(i+.5),y=base-b/max*h,width=g==='hist'?w-1:Math.min(86,w*.67)
 body+=mark(label(a,b),(g==='path'?`<circle cx="${x}" cy="${y}" r="6" fill="${clay}"/>`:rect(x-width/2,y,width,base-y,b===max?green:'#85a584',g==='hist'?0:2))+`<g transform="translate(${x},${y-10}) rotate(${n>12&&digits>0?-50:0})">${txt(0,0,fmt(b),n>12&&digits>0?'start':'middle',14)}</g><g transform="translate(${x},388) rotate(${n>10?62:0})">${txt(0,0,a,n>10?'start':'middle',15)}</g>`)
 })
 body+=txt(416,477,xlab)
 }
 return {note,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 ${H}" width="800" height="${H}" font-family="Song,SimSun,serif" role="img" aria-label="${title} · ${graphs[g]}">${rect(0,0,800,H,'#fffdf6')}${txt(26,30,(xlab&&['bar','dot','stick'].includes(g)?xlab+' · ':'')+title,'start',18,green)}${txt(772,30,'TM0016  /  模拟样地  ·  '+graphs[g],'end',14)}${body}</svg>`}
}


let active=null
export function workbench(st,S,save,toast,esc){
 S.folio??=[]
 const opts=(list,look)=>list.map(k=>`<option value="${k}">${look(k)}</option>`).join('')
 $('#workbench').innerHTML=`<section class="section"><div class="section-head"><div><h2>分析工作台</h2><p>先选能回答问题的指标，再试着用不同的图表达同一个发现。</p></div><span class="tag" id="qnum"></span></div>
 <div class="analysis-grid"><div class="card configure"><h3>设计我的图表</h3>
 <div class="fieldgroup"><label for="taskSelect">研究问题</label><select id="taskSelect"><option value="">请选择研究问题</option>${opts(questions.map(a=>a[0]),k=>questions.find(a=>a[0]===k)[1])}</select></div>
 <div class="fieldgroup"><label for="metricSelect">统计指标</label><select id="metricSelect"><option value="">请选择指标</option>${opts(Object.keys(fields),k=>fields[k][0])}</select></div>
 <div class="fieldgroup"><label for="chartSelect">图表形式</label><select id="chartSelect"></select></div>
 <button id="generateChart" class="primary">分析数据并生成图表</button><p id="analysisFeedback" role="status" class="callout"></p><button id="tip" class="outline small">给我一点提示</button></div>
 <div class="card chartstudio" id="output"></div></div></section>`
 const q=$('#taskSelect'),m=$('#metricSelect'),g=$('#chartSelect'),feed=$('#analysisFeedback')
 const current=()=>questions.find(a=>a[0]===q.value)
 const update=()=>{$('#qnum').textContent='已探究 '+S.generated.length+' / '+questions.length+' 个问题'}
 const valid=()=>current()?.[2].includes(m.value)
 function guide(){
  const wrong=!!m.value&&!valid(),ok=!!valid()
  m.disabled=!q.value;g.disabled=!ok
  $('#tip').hidden=!q.value
  const ready=ok&&!!g.value,btn=$('#generateChart')
  btn.disabled=!ready
  ;[q,m,g].forEach((el,i)=>{el.parentElement.classList.toggle('now',i===(!q.value?0:!ok?1:!ready?2:-1));el.parentElement.classList.toggle('settled',!!el.value&&(el!==m||ok))})
  feed.classList.toggle('bad',wrong)
  feed.textContent=!q.value?'先选一个想弄清的问题。':wrong?'再想一想。'+current()[3]:!m.value?'接下来，选一个能回答这个问题的统计指标。':!g.value?'指标选对了。选一种图表，你也可以稍后换一种试试。':'选择已完成。点击上方按钮，用调查表生成图表。'
 }
 function changed(){
  g.innerHTML=valid()?'<option value="">请选择图表形式</option>'+opts(choices(m.value),v=>graphs[v]):'<option value="">先选合适的指标</option>'
  guide()
 }
 const resetChart=()=>{
  active=null
  const ex=q.value?current()[1]:'调查表里藏着什么规律？'
  const step=!q.value?'先选研究问题':!valid()?'选一个合适的指标':!g.value?'选一种图表形式':'点击「分析数据并生成图表」'
  const note=!q.value?'可以从「哪些树种数量多？」开始，也可以选择自己感兴趣的问题。':!valid()?'思考一下，回答这个问题需要比较哪一列数据？':!g.value?'你选了「'+fields[m.value][0]+'」。现在可以选择 '+choices(m.value).length+' 种图表。':'将用「'+graphs[g.value]+'」展示'+fields[m.value][0]+'。'
  $('#output').innerHTML='<div class="empty-state"><div><div class="legendDots" aria-hidden="true"><i></i><i></i><i></i></div><h3>'+ex+'</h3><strong>'+step+'</strong><p>'+note+'</p></div></div>'
 }
 q.onchange=()=>{m.value='';changed();resetChart()};m.onchange=()=>{changed();resetChart()};g.onchange=()=>{guide();resetChart()}
 $('#tip').onclick=()=>{if(current())feed.textContent=current()[3]}
 const show=conf=>{
 const {svg,note}=render(st,conf)
 $('#output').innerHTML=`<div class="row between"><h3>${current()[1]}</h3><small>${graphs[conf.g]}</small></div><div class="graphic">${svg}</div><p id="readPoint" aria-live="polite">点击图形或移入鼠标，读取具体数值。</p><p class="callout">${note}</p><div class="actions"><button class="primary" id="keepChart">收进研学报告</button><button class="outline" id="exportPlot">导出 PNG</button></div>`
 const tag=e=>{const el=e.target.closest('[data-tip]');if(el)$('#readPoint').textContent=el.dataset.tip}
 for(const type of ['pointerover','focusin','click'])$('.graphic').addEventListener(type,tag)
 $('#exportPlot').onclick=()=>png(svg,conf,toast)
 $('#keepChart').onclick=()=>{if(!S.folio.some(a=>a.k===conf.k&&a.g===conf.g)){S.folio.push({...conf,text:''});save();display();toast('已收进研学报告。可以在下方写下发现。')}else toast('这张图已在报告中。');$('#collection').scrollIntoView({block:'start',behavior:'smooth'})}
 }
 const display=()=>{ $('#collection')?.remove();gallery($('#workbench'),S,st,esc,save,restore) }
 function restore(conf){active=conf;q.value=conf.id;m.value=conf.k;changed();g.value=conf.g;guide();feed.textContent='图表已生成。可以换一种图形进行比较，或将发现记入报告。';show(conf)}
 $('#generateChart').onclick=()=>{
 const t=current()
 if(!m.value||!t[2].includes(m.value)){feed.textContent=m.value?('这个指标回答的是另一个问题。'+t[3]):'请先选择统计指标。';feed.classList.add('bad');return}
 if(!g.value){feed.textContent='指标正确。请再选择一种图形。';return}
 if(!S.generated.includes(q.value))S.generated.push(q.value)
 active={id:q.value,k:m.value,g:g.value};save();update();display()
 $('#goReport').disabled=false;feed.classList.remove('bad');feed.textContent='指标正确。要保留这张图，请先收进研学报告。还可以更换图形，比较展示效果。'
 show(active)
 if(innerWidth<800)$('#output').scrollIntoView({block:'center',behavior:'smooth'})
 }
 update();changed()
 if(active&&S.generated.includes(active.id))restore(active)
 else resetChart()
 display()
}
function png(svg,conf,toast){
 const img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}))
 img.onload=()=>{const c=document.createElement('canvas');c.width=1600;c.height=img.naturalHeight*2;c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url)
 const a=document.createElement('a');a.href=c.toDataURL();a.download='TM0016_'+fields[conf.k][0]+'_'+graphs[conf.g]+'.png';a.click()}
 img.onerror=()=>{URL.revokeObjectURL(url);toast?.('未能导出图片，请重试。')};img.src=url
}
export function gallery(container,S,st,esc,save,restore){
 S.folio??=[]
 const lab=!!restore
 const node=document.createElement('section');node.id='collection';node.className='section'
 function refresh(){
 node.innerHTML=`<div class="row between"><h2>我的图表　${S.folio.length}</h2>${!lab?'<button class="outline" id="printout">打印报告与图表</button>':''}</div><p>${S.folio.length?'图表随记录表更新。修改测量值后，请核对自己的解释。':'在分析工作台点击「收进研学报告」，就能在这里添加图表和笔记。'}</p><div class="kept">${S.folio.map((a,i)=>`<article class="card"><h3>${fields[a.k][0]} · ${graphs[a.g]}</h3><div class="graphic">${render(st,a).svg}</div><label>我的发现<textarea rows="3" data-notes="${i}" placeholder="图上哪两个数字最能支持你的判断？">${esc(a.text||'')}</textarea></label><p class="printed">${esc(a.text||'')}</p><div class="actions">${lab?'<button class="outline small" data-open="'+i+'">回到工作台</button>':''}<button class="outline small" data-out="${i}">导出 PNG</button><button class="outline small" data-drop="${i}">移出报告</button></div></article>`).join('')}</div>`
 if(lab&&S.generated.length){
   node.insertAdjacentHTML('beforeend','<div class="lesson-end"><button class="outline small" id="again">再选一个问题</button><button class="primary small" id="draftReport">下一步 · 撰写研学报告</button></div>')
   $('#draftReport').onclick=()=>$('#goReport').click()
   $('#again').onclick=()=>{$('#taskSelect').value='';$('#taskSelect').onchange();$('#workbench').scrollIntoView({block:'start',behavior:'smooth'})}
 }
 if(!lab)$('#printout').onclick=()=>window.print()
 node.querySelectorAll('[data-notes]').forEach(b=>b.oninput=()=>{S.folio[b.dataset.notes].text=b.value;b.parentElement.nextElementSibling.textContent=b.value;save()})
 node.querySelectorAll('[data-out]').forEach(b=>b.onclick=()=>{const a=S.folio[b.dataset.out];png(render(st,a).svg,a)})
 node.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.drop),[old]=S.folio.splice(i,1);save();refresh();const u=document.createElement('button');u.className='outline small';u.textContent='撤销移除';u.onclick=()=>{S.folio.splice(i,0,old);save();refresh()};node.prepend(u)})
 node.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{restore(S.folio[b.dataset.open]);$('#workbench').scrollIntoView({block:'start',behavior:'smooth'})})
 }
 container.append(node);refresh()
 if(!lab){
 const before=document.createElement('p');before.className='printed';before.textContent=S.report;$('#reportText').after(before);$('#reportText').addEventListener('input',e=>before.textContent=e.target.value)
 if(S.review)container.insertAdjacentHTML('afterbegin','<p class="callout">模型已校正。旧版文字已保留，请用更新后的数据核对结论。</p>')
 }
}

