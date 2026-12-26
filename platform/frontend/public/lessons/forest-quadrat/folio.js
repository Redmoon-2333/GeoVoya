const paths={
 guide:'M12 6C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 2v14',
 arrow:'M3 12h17m-6-6 6 6-6 6',menu:'M3 6h18M3 12h18M3 18h18',
 rise:'M2 20 10 5l4 8 3-5 6 12ZM7.4 10l2.5 2.5L12 10',
 extent:'M7 4h10M4 7v10M20 7v10M7 20h10M2 2h5v5H2zM17 2h5v5h-5zM2 17h5v5H2zM17 17h5v5h-5z',
 grid:'M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18',
 cloud:'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5m-9 0 9-5M3 12l9 5 9-5',
 pin:'M19 10q0 5-7 12Q5 15 5 10a7 7 0 1 1 14 0Zm-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 growth:'M21 3C19 7 20 19 11 20 1 22-1 8 9 6c4-1 8-1 12-3ZM3 22 15 10',
 height:'M7 3V21m-4-4 4 4 4-4M3 7l4-4 4 4M14 3h7v18h-7zM14 7h3M14 12h4M14 17h3',
 dbh:'M21 9c0-8-18-8-18 0s18 8 18 0v6c0 8-18 8-18 0V9m5 5v3m4-2v3m4-4v3M9 9a3 1.7 0 1 0 6 0 3 1.7 0 1 0-6 0',
 crown:'M6 9C-1 7 6 1 10 4Q13 0 16 5c6 0 6 5 2 5H6ZM12 10v4M2 18h20M6 14l-4 4 4 4m12-8 4 4-4 4',
 layer:'m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
 closure:'M12 21C10 19 2 17 3 6c12 0 14 8 9 15Zm0 0Q25 14 21 3q-6 0-9 5M7 11l5 10 5-11'}
export const ico=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="glyph"><path d="'+paths[k]+'"/></svg>'
export const drawing=i=>'<span class="study pic'+i+'" aria-hidden="true" style="--x:'+([0,33.333,66.667,100][i%4])+'%;--y:'+(i>=4?100:0)+'%"></span>';
const names=['选择样地','确定面积','测定边界','划分样方','分层调查','整理数据','分析结果']
export function front(passed){
 return '<section class="cover"><div class="cover-art"></div><div class="chapter"><div class="loc">'+ico('pin')+'浙江 · 西天目山</div>'+
 '<h1>森林样方调查<span class="seal">研学</span></h1><p>走进常绿与落叶阔叶混交林，从一棵树读懂一片森林。</p>'+
 '<div class="facts"><span>'+ico('rise')+'海拔 626.8 m</span><span>'+ico('extent')+'20 m × 20 m</span><span>'+ico('grid')+'16 个小样方</span></div>'+
 '<div class="front-actions"><button class="primary" id="startIntro">'+(passed?'继续实测':'开始研学')+ico('arrow')+'</button><button id="seeCloud">'+ico('cloud')+'实测点云</button></div></div></section>'+
 '<section class="journey"><div class="row between"><h2>调查步骤</h2><button id="guideInline">查看完整指南 '+ico('arrow')+'</button></div><div class="track">'+
 [1,0,2,3,4,5,6].map((i,pos)=>'<button data-step="'+i+'">'+drawing(i)+'<span><em>0'+(pos+1)+'</em>'+names[i]+'</span></button>').join('')+'</div></section>'
}
export function bindCover({go,modal,tutorial,passed,full}){
 const $=q=>document.querySelector(q)
 const jump=q=>$(q)?.scrollIntoView({behavior:'smooth',block:'start'})
 $('#startIntro').onclick=()=>passed?go(1):jump('#introArea')
 $('#guideInline').onclick=$('#guideBtn').onclick;
 $('#seeCloud').onclick=()=>modal('<h2>西天目山实测点云</h2><p>3409 号扫描区 · 519,985 个采样点。可对照观察林冠，扫描区与 TM0016 样地的对应关系尚未确认。</p><iframe class="cloudBox" src="assets/lidar.html" title="西天目山 3409 号实测点云"></iframe>')
 document.querySelectorAll('[data-step]').forEach(btn=>btn.onclick=()=>{
   const i=Number(btn.dataset.step), target=['#principles','#introArea','#divide','#divide','#selectPlot','#selectPlot','#selectPlot'][i]
   const why=['道路会改变林下的光照和踩踏强度。调查典型林分时，应把边界留在连续林地内。','观察曲线的斜率。当面积继续增加而新增种很少时，说明已记录了大部分常见种。','地图上的样地面积按水平投影计算。沿坡拉足 20 米，实际水平长度仍不足 20 米。','按格依次踏查并给树木编号，回到记录表就能定位每一株树。','调查对象的尺度不同。林下植物个体小、数量多，适合在嵌套的小样方中细查。','逐一核对编号、单位和缺测值。没有调查的样方不能当作零株处理。','比较株数与胸高断面积的排序。数量最多的树种，在林内也最占优势吗？']
   modal('<div class="stepinfo">'+drawing(i)+'<span class="eyebrow">样方调查　/　0'+(i<2?2-i:i+1)+'</span><h2>'+names[i]+'</h2><p>'+tutorial[i][1]+'</p><p class="callout">'+why[i]+'</p><button id="jump" class="primary">'+(i<4?'查看相关方法':passed?(i===5?'核对记录':i===6&&full?'进入分析':'前往林间实测'):'前往选样')+'　→</button></div>')
   $('#jump').onclick=()=>{$('#modal').close();if(passed&&i>=4)go(i===5?2:i===6&&full?3:1);else jump(target)}
 })
}
