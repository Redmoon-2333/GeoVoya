import {stand,lean} from './woodland.js'
const $=s=>document.querySelector(s)
export function fullscreen(){
 const b=$('#wide')
 if(!b)return
 const sync=()=>{if($('#wide'))$('#wide').textContent=document.body.classList.contains('wide')?'退出全屏':'全屏实测'}
 b.onclick=async()=>{
   if(document.body.classList.contains('wide')){leaveWide();return}
   document.body.classList.add('wide');window.scrollTo(0,0);sync()
   try{await document.documentElement.requestFullscreen({navigationUI:'hide'})}catch{}
 }
 sync()
}
export function leaveWide(){
 if(!document.body.classList.contains('wide'))return
 document.body.classList.remove('wide')
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 if($('#wide'))$('#wide').textContent='全屏实测'
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)leaveWide()})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modal')?.open)leaveWide()})
let live
export function unmount(){
 if(!live)return
 const {box,view,obs}=live;live.restore?.()
 live=null;obs?.disconnect();box.remove();view.classList.remove('optics','staffed')
 view.style.removeProperty('--offsetX');view.style.removeProperty('--offsetY')
}
function setup(f,cls){
 unmount()
 const view=$('#view'),box=document.createElement('div')
 view.classList.add(cls);box.className='worklayer';view.append(box)
 f.keys.clear();live={box,view}
 return box
}
function settle(f,box,cb){
 if(!box.isConnected)return
 if(f.tween){requestAnimationFrame(()=>settle(f,box,cb));return}
 cb()
}
// The projected stem apex can be hidden inside a broad crown. Find the highest
// visible foliage in a solo view, then keep the same screen target when nearby
// trees are shown. The point is for aiming, not for calculating a new tree height.
function silhouette(f){
 if(f.camera)f.renderer.render(f.scene,f.camera)
 else f.draw()
 const W=420,H=Math.max(96,Math.round(W*f.canvas.height/f.canvas.width))
 const plane=document.createElement('canvas');plane.width=W;plane.height=H
 const ctx=plane.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(f.canvas,0,0,W,H)
 const data=ctx.getImageData(0,0,W,H).data
 const left=Math.max(3,Math.round(W/2-H*.36)),right=W-left
 for(let y=2;y<H*.57;y++){
   let best=-1,run=0
   for(let x=left;x<right;x++){
    let i=(y*W+x)*4
    const leaf=data[i]<167 && data[i+1]<194 && data[i+2]<155
    run=leaf?run+1:0
    if(run>=3&&(best<0||Math.abs(x-1-W/2)<Math.abs(best-W/2)))best=x-1
   }
   if(best>0)return [best/W-.5, (y+2)/H-.5]
 }
 return [0,0]
}
let showGuide=true
export function aim(f,t,k,done,cancel,miss){
 const box=setup(f,'optics'),view=$('#view'),base=k==='base',name=base?'树基':'树顶'
 f.focusHeight(k)
 if(f.camera){f.laser.visible=false;f.marker.visible=false;f.laserTarget=null}
 else {f.visual.type='scope';f.dirty=true}
 const target=base?'树干与地面相接处':'目标树冠的最高点'
 const dx=((t.num%3===0?-.128:.139)*(base?1:-1)),dy=base?.114:-.115
 box.innerHTML=`<div class="lens"></div><div class="optic-data">HGT　${base?'01 / 02':'02 / 02'}　·　${t.id}　${t.species}</div><div class="acquire"></div><div class="aim-cross"></div><button class="abort">退出镜筒</button><div class="optic-msg" role="status">正在调整视角…</div>`
 const lens=box.querySelector('.lens'),msg=box.querySelector('.optic-msg'),cross=box.querySelector('.aim-cross'),ring=box.querySelector('.acquire')
 let ready=false,tx,ty,cx,cy,radius,tol,tip=[0,0]
 const follow=(x,y)=>{cx=x;cy=y;cross.style.left=x+'px';cross.style.top=y+'px'}
 function layout(){
  const w=box.clientWidth,h=box.clientHeight,diam=Math.min(w*.975,h*.95)
  radius=diam/2;tol=Math.max(14,Math.min(26,diam*.053))
  tx=w/2+dx*diam;ty=h/2+dy*diam
  const ox=dx*diam-tip[0]*1.38*w,oy=dy*diam-tip[1]*1.38*h
  view.style.setProperty('--offsetX',ox+'px');view.style.setProperty('--offsetY',oy+'px')
  lens.style.width=lens.style.height=diam+'px'
  Object.assign(ring.style,{width:2*tol+'px',height:2*tol+'px',left:tx+'px',top:ty+'px'})
  follow(w/2,h/2)
 }
 layout();live.obs=new ResizeObserver(()=>{if(!base&&ready&&box.querySelector('.scope-focus')?.getAttribute('aria-pressed')==='true')tip=silhouette(f);layout()});live.obs.observe(view)
 const help=document.createElement('button')
 help.className='scope-help';help.textContent='隐藏提示圈';help.setAttribute('aria-pressed','true');box.append(help)
 function updateGuide(){ring.style.visibility=showGuide?'visible':'hidden';help.textContent=showGuide?'隐藏提示圈':'显示提示圈';help.setAttribute('aria-pressed',String(showGuide))}
 updateGuide()
 help.onclick=()=>{showGuide=!showGuide;updateGuide();box.focus({preventScroll:true})}
 if(!base){
  const toggle=document.createElement('button');toggle.className='scope-focus';box.append(toggle)
  let isolated=false
  function isolate(b){
   isolated=b
   if(f.camera)f.focusCrown(b)
   else{f.solo=b;f.dirty=true}
   toggle.textContent=b?'恢复邻树':'隐藏邻树';toggle.setAttribute('aria-pressed',String(b))
  }
  toggle.onclick=()=>{if(ready)isolate(!isolated);box.focus({preventScroll:true})}
  live.restore=()=>{if(isolated)isolate(false)}
  isolate(true)
 }

 box.querySelector('button').onclick=()=>{unmount();cancel()}
 box.tabIndex=0;box.setAttribute('aria-label','瞄准'+name+'。移动准星，按回车或点击确认。');box.focus({preventScroll:true})
 settle(f,box,()=>{if(!base){tip=silhouette(f);layout()}ready=true;box.classList.add('steady');msg.textContent='瞄准'+name+' · 点击'+target})
 function confirm(){
  if(!ready)return
  const dist=Math.hypot(cx-tx,cy-ty)
  if(dist>tol){msg.textContent='位置偏离'+name+'，请对准'+target+'再点一次。';box.classList.add('off');miss();return}
  ready=false;box.classList.remove('off');box.classList.add('hit');msg.textContent=name+'已锁定';follow(tx,ty)
  setTimeout(()=>{if(box.isConnected){unmount();done()}},390)
 }
 box.onpointermove=e=>{if(!ready||e.target.closest('button'))return;const p=box.getBoundingClientRect();follow(e.clientX-p.left,e.clientY-p.top)}
 box.onclick=e=>{if(e.target.closest('button')||!ready)return;const p=box.getBoundingClientRect();follow(e.clientX-p.left,e.clientY-p.top);confirm()}
 box.onkeydown=e=>{
  if(e.target!==box)return
  if(e.key=='Enter'||e.key==' '){e.preventDefault();confirm();return}
  const x=({ArrowLeft:-1,ArrowRight:1}[e.key]||0),y=({ArrowUp:-1,ArrowDown:1}[e.key]||0)
  if(x||y){e.preventDefault();follow(Math.max(0,Math.min(box.clientWidth,cx+x*6)),Math.max(0,Math.min(box.clientHeight,cy+y*6)))}
 }
}
export function staff(f,t,done,cancel,miss){
 const box=setup(f,'staffed'),g=f.ground(t.px,t.pz),[x,z]=stand(t,f.data.trees,f.camera?[f.camera.position.x,f.camera.position.z]:[f.pos[0],f.pos[2]],2.9)
 const object=f.treeObjects?.get(t.id)
 if(f.camera){object.label.visible=false;object.highlight.visible=false;f.flyTo(x,z,object.root.clone().addScalar(0).setY(g+1.06),.61)}
 else {f.fly(x,z,[t.px,g+1.06,t.pz]);f.visual={type:'staff'}}
 box.innerHTML=`<svg class="staff" aria-hidden="true"></svg><div class="staff-info"><small>上坡侧 · 从地面量起</small><strong>定位胸高</strong><output>1.00 m</output><input aria-label="调整皮尺离地高度" type="range" min="0.3" max="2" step="0.05" value="1"><p role="status">拖动黄线或滑块，将尺带移到 1.30 m。</p><button class="primary">确认围尺</button></div><button class="abort">取消</button>`
 const svg=box.querySelector('svg'),input=box.querySelector('input'),msg=box.querySelector('p'),ok=box.querySelector('.primary')
 ok.disabled=true;box.querySelector('.abort').onclick=()=>{unmount();cancel()}
 function proj(h){
  const a=t.px+lean(t)*h/t.height
  if(!f.camera)return f.proj([a,g+h,t.pz])
  f.camera.updateMatrixWorld()
  const p=object.root.clone().set(a,g+h,t.pz).project(f.camera)
  return {x:(1+p.x)*box.clientWidth/2,y:(1-p.y)*box.clientHeight/2}
 }
 function draw(){
  if(!box.isConnected||f.tween)return
  const p=proj(0),q=proj(2),v=+input.value,m=proj(v)
  if(!p||!q||!m)return
  const a=p.x-Math.min(box.clientWidth*.24,Math.max(42,(p.y-q.y)*.24)),r=Math.max(20,(p.y-q.y)*t.dbh/365)
  let ticks=''
  for(let i=0;i<=20;i++){
    const b=proj(i/10),major=i%5===0||i===13;
    ticks+=`<path d="M${a} ${b.y}h-${major?18:8}" stroke="#f9f4d7" stroke-width="${major?2:1}"/>`
    if(major)ticks+=`<text x="${a-23}" y="${b.y+4}" text-anchor="end" fill="${i===13?'#ffdd69':'#fff'}">${(i/10).toFixed(1)}</text>`
  }
  svg.innerHTML=`<path d="M${a} ${p.y}H${p.x} M${a} ${p.y}V${q.y}" stroke="#fffae3" fill="none" stroke-width="2"/>${ticks}<path d="M${a} ${m.y}H${m.x+r}" stroke="#ffd05c" stroke-width="3"/><circle cx="${a}" cy="${m.y}" r="7" fill="#ffc84f"/><path d="M${m.x-r} ${m.y}q${r} 6 ${2*r} 0" stroke="#ffca4e" stroke-width="9" fill="none"/>`
  box.querySelector('output').value=v.toFixed(2)+' m'
 }
 input.oninput=draw
 function pick(e){
  if(f.tween||ok.disabled)return
  const y=e.clientY-box.getBoundingClientRect().top
  let v=.3,d=1e5;for(let i=6;i<=40;i++){const delta=Math.abs(y-proj(i/20).y);if(delta<d){v=i/20;d=delta}}
  input.value=v;draw()
 }
 svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);pick(e)};svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))pick(e)}
 ok.onclick=()=>{
   if(+input.value!==1.3){msg.textContent=`尺带偏${+input.value<1.3?'低':'高'}。请调到 1.30 m。`;miss();return}
   unmount();done()
 }
 settle(f,box,()=>{ok.disabled=false;draw();live.obs=new ResizeObserver(draw);live.obs.observe(box)})
}


export function stakes(trees,finish,restored=0,save=()=>{}){
 const box=$('#content')
 let count=restored,spacing=0
 const xy=[[80,80],[480,80],[480,480],[80,480]],captions=['A','B','C','D'],dirs=['以西北角为起点，先钉下 A 桩。','从 A 向东拉出基线，量满 20 m 后落下 B 桩。','在 B 点转直角，向南量 20 m 定出 C 点。','向西量取 20 m，落下 D 桩，连接回 A 点。']
 let seed=42;const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const background=trees.map(t=>{
  let x=280+20*t.px,y=280+20*t.pz,rx=10*t.crownX,ry=10*t.crownZ,c=['#6c8956','#285645','#57805a','#97a15b','#385b42'][t.num%5]
  return `<g transform="translate(${x} ${y}) scale(${rx} ${ry})"><ellipse cx=".1" cy=".15" rx="1" ry="1" fill="#283518" opacity=".38"/>${Array.from({length:20},(_,i)=>{let a=i*2.4,r=i<14?.72:.36;return `<circle cx="${r*Math.cos(a)}" cy="${r*Math.sin(a)}" r="${.25+rand()*.25}" fill="${i%3?c:'#bfcb84'}" opacity="${i%3?.96:.34}"/>`}).join('')}<circle r=".09" fill="#202a17"/></g>`
 }).join('')
 box.innerHTML=`<section class="lay"><div class="board"><svg viewBox="0 0 560 560" role="img" aria-label="教学样地树冠俯视图，北向朝上"><rect width="560" height="560" fill="#a1ad76"/>${background}<rect width="560" height="560" fill="#0a2218" opacity=".23"/><path d="M42 50v-28l-6 13m6-13 6 13" stroke="white" fill="none" stroke-width="2"/><text x="36" y="66" fill="white">N</text><path d="M80 80H480V480H80Z" stroke="white" fill="none" stroke-dasharray="5 6" stroke-width="2"/><g id="rope"></g></svg><div id="anchors"></div></div><aside><div class="eyebrow">林间实测　/　样地布设</div><h1>定桩拉绳</h1><p>对照树冠俯视图，围出一块 20 m × 20 m 的样地。坡面上量取的是水平距离。</p><div class="lay-progress"></div><h3 id="layTitle"></h3><p id="layTip"></p><div id="layInputs"></div><div class="feedback" role="status" id="layMsg"></div><div class="actions"><button class="outline small" id="redo">重新布设</button><button id="layStart" class="primary">进入林间实测 →</button></div></aside></section>`
 const board=$('.board'),rope=$('#rope'),tip=$('#layTip'),msg=$('#layMsg')
 function coords(e){const r=board.getBoundingClientRect();return [(e.clientX-r.left)*560/r.width,(e.clientY-r.top)*560/r.height]}
 function place(i){
  if(i!==count){msg.textContent='顺序有误。请沿指引方向，找到 '+captions[count]+' 点。';return}
  count++;save(count);paint()
 }
 function paint(){
  msg.textContent=''
  $('.lay-progress').innerHTML=Array.from({length:5},(_,j)=>`<i class="${j<count?'done':''}"></i>`).join('')
  $('#layTitle').textContent=count<4?`第 ${count+1} 桩 · ${captions[count]} 点`:count===4?'检查闭合 · 划分格网':'布设完成'
  tip.textContent=count<4?dirs[count]:count===4?'四边各 20 m，两条对角线均约 28.28 m。要把样地平分为 16 格，应该每隔几米拉一条绳？':'每格 5 m × 5 m，共 16 格。沿格网逐株调查，先从（1,1）出发。'
  const line=xy.slice(0,Math.min(4,count));if(count>=4)line.push(xy[0])
  rope.innerHTML=`<polyline points="${line.map(a=>a.join(',')).join(' ')}" stroke="#ffcf64" stroke-width="4" fill="none"/><line id="rubber" stroke="#fff4c3" stroke-width="3"/>`+(count===4?'<path d="M80 80L480 480 M480 80L80 480" stroke="#fff7c2" stroke-width="2" stroke-dasharray="7 5"/>':'')+(count===5?Array.from({length:3},(_,i)=>`<path class="laid" style="animation-delay:${i*.16}s" d="M${180+100*i} 80v400M80 ${180+100*i}h400" stroke="#fff1b3" stroke-width="3"/>`).join('')+Array.from({length:16},(_,i)=>`<text x="${130+100*(i%4)}" y="${136+100*Math.floor(i/4)}" fill="white" font-weight="bold" text-anchor="middle" stroke-width="3" stroke="#234535" paint-order="stroke">(${1+Math.floor(i/4)},${i%4+1})</text>`).join(''):'')
  $('#anchors').innerHTML=xy.map(([x,y],j)=>`<button aria-label="${captions[j]} 桩" class="pole ${j<count?'set':''} ${j===count?'here':''}" style="left:${x/5.6}%;top:${y/5.6}%" ${count>=4?'disabled':''}>${captions[j]}</button>`).join('')+(count>=2?'<b>20 m</b>':'')
  board.querySelectorAll('.pole').forEach((b,i)=>{b.onclick=e=>{e.stopPropagation();place(i)}})
  $('#layInputs').innerHTML=count<4?`<small>${count?'从上一根桩拖到闪光处，或点击下一处桩位。':'点击闪光处，固定第一根桩。'}</small>`:count===4?[2,5,10].map(n=>`<button class="outline" data-gap="${n}">${n} m</button>`).join(''):'<div class="formula">4 × 4 × 25 m² = 400 m²</div>'
  $('#layInputs').querySelectorAll('button').forEach(b=>b.onclick=()=>{spacing=+b.dataset.gap;if(spacing===5){count++;save(count);paint()}else msg.textContent=`按 ${spacing} m 间距会得到 ${(20/spacing)**2} 格。每边应分成 4 段。`})
  $('#layStart').disabled=count<5
 }
 let dragging=false
 board.onpointerdown=e=>{if(!count||count>=4)return;const [x,y]=coords(e),[u,v]=xy[count-1];if(Math.hypot(u-x,v-y)<35){dragging=true;board.setPointerCapture(e.pointerId)}}
 board.onpointermove=e=>{if(!dragging)return;let [x,y]=coords(e),[u,v]=xy[count-1];Object.entries({x1:u,y1:v,x2:x,y2:y}).forEach(([k,a])=>$('#rubber').setAttribute(k,a));msg.textContent='水平距离 '+(Math.hypot(x-u,y-v)/20).toFixed(1)+' m'}
 board.onpointercancel=()=>{dragging=false;paint()}
 board.onpointerup=e=>{if(!dragging)return;dragging=false;const [x,y]=coords(e),[u,v]=xy[count];if(Math.hypot(x-u,y-v)<33)place(count);else{paint();msg.textContent='绳端还没有对准桩位。沿虚线拉到闪光处。'}}
 $('#redo').onclick=()=>{count=0;save(0);paint()}
 $('#layStart').onclick=finish;paint();window.scrollTo(0,0)
}
export function slope(){
 const p=$('#divide .formula');if(!p)return
 p.insertAdjacentHTML('afterend',`<div class="hill"><div class="row between"><b>坡上拉尺</b><output id="hillValue"></output></div><svg viewBox="0 0 360 193"></svg><input type="range" min="0" max="45" value="21" aria-label="坡角"><p></p></div>`)
 const b=$('.hill'),el=b.querySelector('input')
 el.oninput=()=>{const a=+el.value,r=a*Math.PI/180,x=208*Math.cos(r),y=208*Math.sin(r)
 $('#hillValue').value=a+'°'
 b.querySelector('svg').innerHTML=`<g transform="translate(65 165)"><path d="M0 0 L${x} -${y} V0Z" fill="#a6bd8a75" stroke="#789373"/><path d="M0 0H208" stroke="#ad7140" stroke-width="2" stroke-dasharray="3 3"/><path d="M0 0L${x} -${y}" stroke="#1f5639" stroke-width="3"/><text fill="#154435" x="${x/2-25}" y="${-y/2-9}">斜距 20 m</text><text fill="#8d552c" x="45" y="21">水平距离 ${(20*Math.cos(r)).toFixed(2)} m</text></g>`
 b.querySelector('p').textContent=`拖动坡角试一试。要保证水平距离为 20 m，沿坡面需量 ${(20/Math.cos(r)).toFixed(2)} m。`}
 el.oninput()
}

