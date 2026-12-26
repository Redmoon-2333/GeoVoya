let dataset
const info={'3409':{code:'20260820164533409',grid:327,echo:[33,34.8,32.1]},'2030':{code:'20260820165612030',grid:297,echo:[35.9,38.4,25.7]}}
const $=s=>document.querySelector(s)
export function cloud(modal,compare=false){
 const state={zone:'3409',band:0}
 modal(`<section class="laserLab"><div class="eyebrow">西天目山　/　LiDAR</div><h2>从林冠上方看森林</h2><div class="row" id="scanTabs"><button>实测点云</button><button>两区对照</button><button>处理方法</button></div><div id="scanBody"></div></section>`)
 const host=$('#scanBody')
 function switchPage(i){
 document.querySelectorAll('#scanTabs button').forEach((b,j)=>{b.className=(j===i?'primary':'outline')+' small';b.onclick=()=>switchPage(j)})
 host.innerHTML=''
 if(i===0){host.innerHTML='<p>3409 号扫描区 · 519,985 个采样点。观察林冠空隙，再从侧面看树高分布。扫描范围与 TM0016 样地的位置关系尚未确认。</p><iframe class="cloudBox" src="assets/lidar.html" title="3409 号实测点云"></iframe><a href="assets/lidar.html" target="_blank" rel="noopener">单独打开点云查看器 ↗</a>';return}
 if(i===2){host.innerHTML=`<div class="guide-list">${[
 ['去噪与分类','筛除明显噪声，分出地面点。地面点用于构建数字高程模型（DEM），可见表面的点用于构建数字表面模型（DSM）。'],
 ['归一化高度','山坡上两株等高的树，树顶海拔也可能不同。将高程减去对应地面高程，才便于对比离地高度。冠层高度模型（CHM）可近似由 DSM 减去 DEM 获得。'],
 ['分割树冠','根据冠层高度模型划出单木冠区，提取高度、两个方向的冠径与冠面积。相邻树冠重叠或下层树木被遮挡会影响结果。'],
 ['对照检查','单木属性表中个别冠径为 0，可能与边缘截断或分割有关。冠面积取自原表，不用零冠径替代。单木分割数不能直接推断每公顷株数。']
 ].map(([a,b],i)=>`<article><h3>0${i+1}　${a}</h3><p>${b}</p></article>`).join('')}</div><p class="muted">资料来自《天目山混交林 LiDAR 单木提取与结构分析报告》（2026 年 12 月 14 日）及两份 CHM 分割单木属性表。现有资料不足以检验单木分割精度或判别树种。</p>`;return}
 host.innerHTML='<p>正在整理单木属性表…</p>'
 if(dataset)draw();else fetch('assets/segments.json').then(r=>r.json()).then(d=>{dataset=d;if(host.isConnected&&$('#scanTabs button:nth-child(2)').classList.contains('primary'))draw()}).catch(()=>host.textContent='无法读取单木属性表，请重新加载。')
 }
 function draw(){
 const z=state.zone,d=dataset[z],rows=d.filter(r=>!state.band||(r[1]<4?1:r[1]<10?2:3)===state.band)
 const avg=(v,i)=>(v.reduce((a,b)=>a+b[i],0)/v.length).toFixed(2)
 host.innerHTML=`<p>点击样区切换数据。选择同一高度段，比较两区的树冠大小。</p><div class="scans">${['3409','2030'].map(id=>`<button class="${id===z?'chosen':''}" data-zone="${id}"><b>样区 ${id}</b>　${dataset[id].length} 株分割木<br>平均树高 <strong>${avg(dataset[id],1)}</strong> m　平均冠面积 ${avg(dataset[id],2)} m²</button>`).join('')}</div>
 <div class="row between"><label>树高范围　<select id="band">${['全部高度','低于 4 m','4 至不足 10 m','10 m 及以上'].map((t,i)=>`<option ${i===state.band?'selected':''} value="${i}">${t}</option>`).join('')}</select></label><small>${rows.length} 株 · 平均冠面积 ${avg(rows,2)} m²</small></div>
 <svg id="scanPlot" viewBox="0 0 740 254" aria-label="树高与冠面积散点图"></svg><div class="callout" id="pointInfo">选择一个点，查看分割木编号与测值。</div>
 <h3>不同高度的回波比例</h3><small>按 5 m 网格逐格取平均。深绿为距地 10 m 及以上，中绿为 4 至不足 10 m，浅绿为不足 4 m。</small>
 ${['3409','2030'].map(id=>`<div class="echo"><small>${id}　${info[id].grid} 格</small>${info[id].echo.map((v,j)=>`<span style="width:${v}%;background:${['#e0e6be','#9dbb8e','#235542'][j]};color:${j===2?'white':'#193b2a'}">${v}%</span>`).join('')}</div>`).join('')}
 <p>3409 区的平均树高比 2030 区高 4.19 m，10 m 及以上回波比例高约 6.4 个百分点。回波比例不能直接代替郁闭度。</p>
 <small>数据源　${info[z].code} 单木属性表及两区结构量化报告。统计值经四舍五入。</small>`
 host.querySelectorAll('[data-zone]').forEach(b=>b.onclick=()=>{state.zone=b.dataset.zone;draw()});$('#band').onchange=e=>{state.band=+e.target.value;draw()}
 const svg=$('#scanPlot'),xx=r=>45+r[1]*19,yy=r=>218-r[2]*7.7
 svg.innerHTML=`<text x="10" y="15">冠面积 (m²)</text>${[0,5,10,15,20,25].map(n=>`<path stroke="#ced7c8" d="M45 ${218-7.7*n}h665"/><text x="15" y="${222-7.7*n}">${n}</text>`).join('')}${[0,5,10,15,20,25,30,35].map(n=>`<text x="${40+n*19}" y="238">${n}</text>`).join('')}<text x="350" y="252">树高 (m)</text>${rows.map(r=>`<circle cx="${xx(r)}" cy="${yy(r)}" r="3.3" fill="${r[1]>=10?'#226952':'#b87c32'}" opacity=".52"/>`).join('')}<circle id="spot" r="6" fill="#be4729" stroke="#fff" cx="-10"/>`
 const show=e=>{const p=svg.getBoundingClientRect(),x=(e.clientX-p.left)*740/p.width,y=(e.clientY-p.top)*254/p.height
 let dist=Infinity,nearest;for(let r of rows){let a=Math.hypot(xx(r)-x,yy(r)-y);if(a<dist){nearest=r;dist=a}}
 if(!nearest||dist>26)return;$('#spot').setAttribute('cx',xx(nearest));$('#spot').setAttribute('cy',yy(nearest))
 $('#pointInfo').textContent=`编号 ${nearest[0]}　树高 ${nearest[1]} m　冠面积 ${nearest[2]} m²　东西 / 南北冠径 ${nearest[3]} / ${nearest[4]} m${!nearest[3]||!nearest[4]?'（含零值，需复核）':''}`}
 svg.onpointermove=show;svg.onclick=show
 }
 switchPage(compare?1:0)
}

