// Original vector studies, not photographs or measurements.
import sharp from 'sharp'
import {join} from 'node:path'
function studio(seed){
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const n=(v)=>Math.round(v*10)/10
  const b=[]
  const leaf=(x,y,r,a,c,w=.38)=>b.push('<path transform="translate('+n(x)+' '+n(y)+') rotate('+n(a)+') scale('+n(r)+' '+n(r*w)+')" d="M0 0 Q.4 -1.1 1 0 Q.38 .9 0 0" fill="'+c+'"/>')
  const stroke=(d,c,w)=>b.push('<path d="'+d+'" stroke-width="'+n(w)+'" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke="'+c+'"/>')
  const draw=(a,z)=>'<svg xmlns="http://www.w3.org/2000/svg" width="840" height="600" viewBox="0 0 840 600"><defs><linearGradient id="wash" x2=".6" y2="1"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+z+'"/></linearGradient></defs><rect width="840" height="600" fill="url(#wash)"/>'+b.join('')+'</svg>'
  return {rng,leaf,stroke,draw}
}
function floor(){
  const {rng:r,leaf,stroke,draw}=studio(17)
  const litter=['#556143','#777947','#b2864c','#d7a75f','#593d2b','#724c38','#e4c88a','#46634f']
  for(let i=0;i<860;i++)leaf(890*r(),660*r(),12+85*r(),360*r(),litter[~~(r()*8)])
  stroke('M-67 143 Q197 268 508 199 T902 112','#362922',128)
  stroke('M-67 125 Q197 250 508 181 T902 94','#866145',111)
  for(let i=0;i<48;i++){
    const y=68+100*r()
    stroke('M-67 '+y+' Q197 '+(y+105)+' 508 '+(y+56)+' T902 '+(y-27),['#452c1f','#ad854f','#69402f','#cd9f62'][i%4],1+r()*6)
  }
  const greens=['#d8e78e','#a6c85c','#4b8739','#417652','#356449','#b4d680']
  function spray(x,y,a,len){
    const co=Math.cos(a),si=Math.sin(a)
    stroke('M'+x+' '+y+' l'+(co*len)+' '+(si*len),'#ced87a',3.8)
    for(let j=0;j<22;j++){
      const t=j/22,u=x+co*len*t,v=y+si*len*t
      for(const q of [-1,1])leaf(u,v,17+len*.18*Math.sin(t*Math.PI),a*180/Math.PI+q*(46+r()*7),greens[~~(r()*6)],.23)
    }
  }
  for(let j=0;j<10;j++)spray(245,564,-2.97+j*.306,215+210*r())
  for(let j=0;j<6;j++)spray(748,464,-3.17+j*.49,105+164*r())
  return draw('#89a265','#352e28')
}
function detail(){
  const {rng:r,stroke,draw}=studio(23)
  for(let j=0;j<34;j++){
    const x=j*28-20
    let d='M'+x+' -30'
    for(let k=0;k<28;k++)d+=' l'+(r()-.48)*15+' '+(17+r()*20)
    const c=['#6a4031','#a96742','#c98c63','#8b4b34','#814933','#ac6945'][j%6]
    stroke(d,'#301f1e',49);stroke(d,'#583326',37);stroke(d,c,32);stroke(d,'#d29b6c',2)
  }
  for(let i=0;i<830;i++){
    const x=r()*844,y=r()*620
    stroke('M'+x+' '+y+'l'+(r()-.5)*13+' -'+(3+69*r()),['#553329','#a96137','#d39662','#dea46c','#572c1c'][i%5],1+r()*4)
  }
  const split='M414 -24 L438 112 419 215 444 285 420 333 432 423 398 522 394 621'
  stroke(split,'#da965e',45);stroke(split,'#733f28',36);stroke(split,'#2f211d',20)
  stroke('M444 285 L469 199 467 148 489 92','#3f2a1d',9)
  stroke('M399 517 L352 417 361 372 330 257','#452d23',7)
  return draw('#8a684e','#49342a')
}
function canopy(){
  const {rng:r,leaf,stroke,draw}=studio(2026)
  const palette=['#416e54','#577b44','#96b355','#5c8f57','#c1cc77','#9bb654','#2f563a']
  for(let k=0;k<13;k++){
    const a=k*Math.PI*2/13,co=Math.cos(a),si=Math.sin(a)
    const x=407+co*660,y=265+si*620
    const tx=407+co*(144+r()*210),ty=265+si*(131+r()*135)
    stroke('M'+x+' '+y+'L'+tx+' '+ty,'#3b3123',19+r()*39)
    for(let m=0;m<19;m++){
      const ox=tx+r()*292-146,oy=ty+r()*194-97
      stroke('M'+tx+' '+ty+'L'+ox+' '+oy,'#57442b',2+5*r())
      for(let l=0;l<33;l++)leaf(ox+r()*57-26,oy+r()*57-26,23+51*r(),r()*360,palette[~~(r()*7)],.47)
    }
  }
  return draw('#88c0c5','#fcf1c4')
}
export async function illustrate(dir){
  for(const fn of [floor,detail,canopy])await sharp(Buffer.from(fn())).webp({quality:87}).toFile(join(dir,fn.name+'.webp'))
}