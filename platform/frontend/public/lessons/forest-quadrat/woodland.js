// Shared procedural specimens and camera placement, in metres.
export const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const bank=new Map(),tau=Math.PI*2
function art(id,w,h,paint){if(!bank.has(id)){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),random(13+id*327));bank.set(id,c)}return bank.get(id)}
export function shapeIndex(shape,name){
 if(name==='榧')return 8
 if(name==='建始槭')return 7
 if(['青钱柳','香槐','暖木'].includes(name))return 6
 return ({conifer:1,maple:2,ginkgo:3,evergreen:4,small:5}[shape]||0)
}
// Draw a leaf in its own local tangent plane. Tile coordinates are in twig space.
function leaf(g,x,y,a,L,B,c,type){
 const co=Math.cos(a),si=Math.sin(a),res=type==null?1:2
 g.setTransform(co*res,si*res,-si*res,co*res,x*res,y*res)
 g.beginPath();g.moveTo(0,0)
 if(type===2){
  for(let k=-2;k<=2;k++){
   let dir=k*.66
   for(let j=-2;j<=2;j++){
    const r=dir+j*.162,l=L*(.7+.3*Math.cos(dir))*(j===0?1:Math.abs(j)===2?.43:.6)
    g.lineTo(l*Math.cos(r),l*Math.sin(r))
   }
  }
 }else if(type===3){
  g.lineTo(.19*L,-.025*L)
  for(let j=-12;j<=12;j++){
   const z=j*.076,l=L*(.91+(j%2)*.023+.045*Math.cos(4*z)-(j===0?.18:0))
   g.lineTo(.11*L+Math.cos(z)*l,Math.sin(z)*l)
  }g.lineTo(.19*L,.025*L)
 }else if(type===1||type===8){
  g.quadraticCurveTo(.56*L,-B,L,-.075*L);g.quadraticCurveTo(.66*L,.55*B,0,0)
 }else{
  g.bezierCurveTo(.22*L,-B*1.18,.63*L,-B*.68,L,-L*.04)
  g.bezierCurveTo(.66*L,.28*B,.26*L,B*1.3,0,0)
 }
 g.closePath();g.fillStyle=c;g.fill()
 if(type==null||B<2.5)return
 g.save();g.clip()
 g.fillStyle='#15301633';g.fillRect(0,0,L,L)
 g.lineWidth=.36;g.strokeStyle='#ebf1b67a';g.beginPath()
 if(type===2||type===3){
   for(let j=-2;j<=2;j++){let u=j*(type===3?.33:.63);g.moveTo(0,0);g.lineTo(Math.cos(u)*L*.9,Math.sin(u)*L*.9)}
 }else{
   g.moveTo(0,0);g.lineTo(L,-L*.04)
   if(B>4)for(let j=1;j<=4;j++)for(let s of [-1,1]){
    const u=j*.15;g.moveTo(u*L,-.04*L*u);g.quadraticCurveTo(L*(u+.1),s*B*.23,L*(u+.22),s*B*.36)
   }
 }
 g.stroke();g.restore()
}
export function spray(type=0,v=0){
 return art(100+type*10+v,512,512,(g,R)=>{
 const pine=type===1||type===8,base=[93,119,87,76,110,99,92,104,125][type]
 const tone=[0,4,-6,1][v]||0
 function twig(x,y,xx,yy,w){
  g.setTransform(2,0,0,2,0,0);g.strokeStyle=w>1?'#52442e':'#5b582c'
  g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke()
 }
 // Diverging leaders, lateral shoots and staggered leaves. Dark rear shoots show through the gaps.
 for(let i=0;i<(pine?16:15);i++){
   const rear=i<7,dir=-1.56+((i*2.4)%3.42)-1.74+R()*.31
   const x=128+(R()-.5)*39,y=153+R()*37,reach=44+R()*49
   const hx=x+Math.cos(dir)*reach,hy=y+Math.sin(dir)*reach-21
   twig(123,201,x,y,2.2);twig(x,y,hx,hy,1.56)
   for(let j=0;j<5;j++){
    const u=.19+j*.19,p=x+(hx-x)*u,q=y+(hy-y)*u
    const a=dir+(j%2?1:-1)*(.52+R()*.75),len=22+R()*32
    const dx=Math.cos(a),dy=Math.sin(a)
    twig(p,q,p+len*dx,q+len*dy,.96)
    const count=pine?24:type===7?3:type===6?8:7
    const H=base-10+R()*17,lt=19+tone+(!rear?7:-5)+(.35-q/280)*16+R()*8
    for(let k=0;k<=count;k++){
     const f=type===7?.32+k*.2:.12+.88*k/count
     const px=p+dx*f*len,py=q+dy*f*len
     const angle=a+(k===count?0:(k%2?1:-1)*(type===8?1.23:type===1?.6+R()*.37:.66+R()*.67))
     const size=[20,12,17,18,24,17,16,17,12][type]*(.65+R()*.6)
     const blade=(aa,size2)=>leaf(g,px,py,aa,size2,size2*[.51,.12,.6,.72,.37,.52,.49,.51,.15][type],
      'hsl('+(H+R()*11-5)+','+(31+R()*24)+'%,'+(lt+R()*13-3)+'%)',type)
     if(type===7){blade(angle-.79,size*.89);blade(angle+.79,size*.89)}
     blade(angle,size)
    }
   }
 }
 })
}
export function fern(v=0){return art(310+v,256,224,(g,R)=>{
 for(let k=0;k<14;k++){
 const dx=(k%2?1:-1)*(24+96*R()),dy=42+(1-Math.abs(dx)*.006)*154*R(),c=70+R()*64;let prev=[128,221]
 for(let j=1;j<=19;j++){
 let t=j/19,x=128+dx*t,y=221-dy*t-c*4*t*(1-t)*.42,a=Math.atan2(y-prev[1],x-prev[0])
 g.resetTransform();g.strokeStyle='#708046';g.lineWidth=2*(1-t)+.5;g.beginPath();g.moveTo(...prev);g.lineTo(x,y);g.stroke();prev=[x,y]
 if(j>4)for(let s of [-1,1]){const L=(v===2?36:21)*Math.sin((t-.1)*3.3)+2;leaf(g,x,y,a+s*(v===2?.77:1.1),L,L*(v===2?.36:.24),'hsl('+(75+v*12+R()*12)+',42%,'+(20+t*18+R()*14)+'%)')}
 }
 }
})}
// Bark in four texture families. The surface detail is illustrative and not an identification key.
const atlas=new Image()
atlas.src=new URL('assets/bark.webp',import.meta.url).href
await atlas.decode().catch(()=>{})
export const barkKind=t=>t.species==='杉木'?3:['银杏','青钱柳','短尾柯','香槐'].includes(t.species)?2:['建始槭','色木槭','暖木','天目玉兰','朴树','粗枝绣球','老鸦糊'].includes(t.species)?1:0
export function barkTile(kind){
 return art(700+kind,512,512,(g,R)=>{
  if(atlas.naturalWidth){
   const w=atlas.naturalWidth/2,h=atlas.naturalHeight/2
   g.drawImage(atlas,(kind%2)*w+6,Math.floor(kind/2)*h+6,w-12,h-12,0,0,512,512)
  }else{
   g.fillStyle=['#635441','#867f6e','#55483d','#814d35'][kind];g.fillRect(0,0,512,512)
   for(let i=0;i<7000;i++){g.fillStyle=i%2?'#d6c28836':'#1e160e45';g.fillRect(R()*512,R()*512,2+R()*5,1+R()*54)}
  }
 })
}
export function bole(kind=0,v=0){return art(740+kind*4+v,272,1792,(g,R)=>{
 const tile=barkTile(kind)
 g.imageSmoothingQuality='high'
 for(let k=0;k<6;k++){
  g.save();g.translate(0,k*297);if(k%2){g.translate(0,302);g.scale(1,-1)}
  g.drawImage(tile,30+v*65,0,260,512,0,0,272,311);g.restore()
 }
 const grad=g.createLinearGradient(0,0,272,0)
 ;[[0,'#1919139c'],[.2,'#f6e9b91f'],[.38,'#fbe9a82d'],[.7,'#131c1280'],[1,'#10150eec']].forEach(([p,c])=>grad.addColorStop(p,c))
 g.fillStyle=grad;g.fillRect(0,0,272,1792)
 const moss=g.createLinearGradient(0,1490,0,1792);moss.addColorStop(0,'#252f1700');moss.addColorStop(.7,'#4457284a');moss.addColorStop(1,'#1e2714ba')
 g.fillStyle=moss;g.fillRect(0,1490,272,305)
 for(let j=0;j<60;j++){
  const x=R()*272,y=1790-R()**1.7*320,w=3+R()*15
  for(let i=0;i<32;i++){
   g.fillStyle=i%4===0?'#14201145':i%2?'#66773471':'#99a35555'
   g.beginPath();g.ellipse(x+(R()-.5)*w,y+(R()-.5)*w*1.7,.3+R()*2,.5+R()*3,R(),0,tau);g.fill()
  }
 }
})}
// A buttress sweeps outwards, becomes partially buried and branches near the surface.
// Every centreline point samples the same terrain used for the survey station.
export function rootPaths(t,ground){
 if(t.outside)return []
 const R=random(271+t.num*36977),r=t.dbh/200,out=[],n=5+Math.floor(R()*3),offset=t.num*2.399
 const g=ground(t.px,t.pz)
 for(let k=0;k<n;k++){
  const a=offset+tau*(k+.43*R())/n,span=(.14+r*4.55)*(.68+.5*R()),bend=(R()-.5)*.69,root=[]
  const wide=(.29+R()*.20)*r,rise=Math.min(.31,r*(1.13+R()*.82)),phase=R()*4
  for(let j=0;j<=11;j++){
   const u=j/11,d=r*.52+u*span,ang=a+u*bend+Math.sin(phase+u*9)*u*.093
   const x=t.px+Math.cos(ang)*d,z=t.pz+Math.sin(ang)*d
   const w=wide*(1-u*.91)**1.16
   const y=ground(x,z)+rise*(1-u)**6+w*(.08+.22*Math.sin(phase+u*14))-.033*u**5
   root.push({x,y,z,w})
  }
  out.push(root)
  if(r<.046||R()<.26)continue
  const base=root[3+Math.floor(R()*3)],a2=a+(R()<.5?-1:1)*(.34+R()*.58),fork=[]
  for(let l=0;l<=6;l++){
   const f=l/6,d=f*span*.49,x=base.x+d*Math.cos(a2+f*.13),z=base.z+d*Math.sin(a2+f*.13)
   const w=base.w*(.49-.45*f)
   fork.push({x,y:l?ground(x,z)+w*.38-.015*f**5:base.y,z,w})
  }
  out.push(fork)
 }
 return out
}
export function forestFloor(v=0){return art(370+v,400,225,(g,R)=>{
 for(let i=0;i<12600;i++){
  const x=R()*400,y=R()*225
  g.fillStyle=['#9d88585f','#46301c85','#302a1b7a','#98a64364','#6a632768'][i%5]
  g.fillRect(x,y,1+R()*2,.6+R()*1.8)
 }
 for(let i=0;i<400;i++){
 const x=R()*400,y=R()*225,r=(R()*.94+.06),C=['#8a713b','#413c24','#c9a258','#494825','#819543','#c0b366','#2d301c'][i%7];g.globalAlpha=.24+R()*.54
 leaf(g,x,y,R()*tau,4+r*14,(2+r*6)*.86,C)
 }
})}
export function shadePatch(){return art(410,192,192,g=>{
 const gra=g.createRadialGradient(96,96,1,96,96,96);gra.addColorStop(0,'#171e10cd');gra.addColorStop(1,'#1a240e00');g.fillStyle=gra;g.fillRect(0,0,192,192)
})}
export function stand(t,trees,position,d,axis=''){
 let best=-1e5,point,ang=Math.atan2(position[1]-t.pz,position[0]-t.px)
 let steps=axis?2:32
 for(let j=0;j<steps;j++){
 const a=axis?((axis==='x'?1:0)*Math.PI/2+j*Math.PI):ang+j*tau/steps
 const dx=Math.cos(a),dz=Math.sin(a),x=t.px+d*dx,z=t.pz+d*dz
 let score=Math.cos(a-ang)*.7+Math.min(0,11.64-Math.abs(x))*90+Math.min(0,11.64-Math.abs(z))*90-.08*Math.hypot(x,z)
 for(let q of trees){
 if(q.id===t.id)continue
 const rx=q.px-t.px,rz=q.pz-t.pz,p=rx*dx+rz*dz
 if(p<0||p>d+1.2)continue
 const clear=Math.hypot(rx-Math.min(p,d)*dx,rz-Math.min(p,d)*dz)-q.dbh/200
 score-=Math.max(0,.34-clear)*60+Math.max(0,1.05-clear)*1.5
 }
 if(score>best){best=score;point=[x,z]}
 }
 return point
}
export const viewDistance=(t,ratio)=>Math.min(10.5,Math.max(4.4,Math.max(t.crownZ,t.crownX)*.99/Math.min(1.28,ratio)+1.15))
export const lean=t=>t.growth==='微倾伏'?t.height*.035:0
export const taper=(height,h)=>h<1.3?1+.45*(1-h/1.3)**3:1-.9*(h-1.3)/(height-1.3)
export function compass(canvas,angle){const el=canvas.parentNode?.querySelector('.compass');if(el)el.style.transform='rotate('+angle+'rad)'}

export function rootStand(t,trees,ground){
 // Approach the flare across the slope with the terrain rising slightly behind the observer.
 let best,score=Infinity
 const d=1.09+t.dbh*.009,g=ground(t.px,t.pz)
 for(let k=0;k<32;k++){
  const a=k*tau/32,x=t.px+Math.cos(a)*d,z=t.pz+Math.sin(a)*d
  let loss=Math.abs(ground(x,z)-g-.46)+.25*(Math.max(0,Math.abs(x)-10)+Math.max(0,Math.abs(z)-10))
  for(const q of trees)if(q!==t&&q.id!==t.id)loss+=Math.max(0,.73-Math.hypot(q.px-x,q.pz-z))*8
  if(loss<score){best=[x,z];score=loss}
 }
 return best
}
