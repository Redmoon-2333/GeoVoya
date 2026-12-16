// Original procedural observations, not photographs or traced illustrations.
// The field lens and the canopy share the same brush anatomy.
export type Family='cedar'|'oak'|'ginkgo'|'bamboo'
type C=CanvasRenderingContext2D
const ink=(h:number,s:number,l:number)=>'hsl('+h+', '+s+'%, '+Math.max(8,Math.min(92,l))+'%)'
export function specimen(c:C,family:Family,x:number,y:number,a:number,size:number,light:number,seed:number){
  c.save();c.translate(x,y);c.rotate(a);c.scale(size,size)
  c.lineJoin='round';c.lineCap='round'
  const shift=Math.sin(seed*42.11),left=shift>0
  const vein=(x1:number,y1:number,x2:number,y2:number,w:number,pigment:string)=>{
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=pigment;c.lineWidth=w;c.stroke()
  }
  const top=light,low=light-11
  if(family==='ginkgo'){
    // Narrow petiole, undulating fan, a variable central notch and forking veins.
    const neck=-.407,half=.91+.194*shift,notch=.042+.147*Math.sin(seed*2.41)**2
    const xy=(t:number,u=1)=>{
      const r=(.576+.019*Math.sin(t*35+seed)+.014*Math.cos(23*t)-notch*Math.exp(-Math.abs(t)*18))*u
      return [Math.sin(t*half)*r,neck-Math.cos(t*half)*r] as const
    }
    vein(0,0,0,neck,.025,ink(60,46,low))
    const g=c.createLinearGradient(-.41,-.83,.36,-.62)
    g.addColorStop(0,ink(70,53,top+14));g.addColorStop(.36,ink(79,47,top));g.addColorStop(.88,ink(84,48,low));g.addColorStop(1,ink(77,48,top))
    c.beginPath();c.moveTo(0,neck)
    for(let j=0;j<=38;j++)c.lineTo(...xy(j/19-1))
    c.closePath();c.fillStyle=g;c.fill()
    for(let j=0;j<7;j++){
      const k=(j-3)/3.5
      const b=xy(k,.43)
      vein(0,neck,...b,.011,'rgba(221,236,143,.43)')
      for(const s of [-1,1])vein(...b,...xy(k+.065*s,.977),.008,'rgba(227,239,149,.46)')
    }
  }else if(family==='cedar'){
    // One hanging short shoot, not the outline of one giant needle.
    // Spiral awls taper along the axis and curve back toward the twig.
    vein(0,0,0,-.947,.029,ink(61,25,low))
    for(let i=0;i<36;i++){
      const t=(i+.37)/36,f=.832*t,u=Math.sin(i*2.399963+seed)
      const w=(.044+.071*Math.sin(Math.PI*t))*u
      const len=.109+.079*Math.sin(t*2.3)
      c.fillStyle=ink(95+9*shift,26,low+6+21*t+Math.cos(i*2.399963+seed)*12)
      c.beginPath();c.moveTo(-.015,-f);c.quadraticCurveTo(w,-f-len*.48,w*.69,-f-len)
      c.quadraticCurveTo(w*.61,-f-len*.37,.015,-f-.006);c.fill()
    }
  }else{
    const bamboo=family==='bamboo',neck=bamboo?.051:.128,h=bamboo?84:107
    const width=bamboo?.064+.011*shift:.173+.022*shift,tilt=shift*.091
    const xy=(t:number,s:number,q=1)=>{
      const b=Math.sin(t*Math.PI)
      const half=width*b**(bamboo?.80:.759)*(1.08-.265*t)
      return [s*q*half+tilt*t*t,-neck-(1-neck)*t] as const
    }
    vein(0,0,0,-neck,.024,ink(55,29,low))
    for(const s of [-1,1]){
      const l=top+(left?s:-s)*7
      const g=c.createLinearGradient(0,0,tilt,-1)
      g.addColorStop(0,ink(h+6,26,l-13));g.addColorStop(.55,ink(h-14,29,l));g.addColorStop(1,ink(h-21,36,l+11))
      c.fillStyle=g;c.beginPath();c.moveTo(0,-neck)
      for(let k=1;k<=24;k++){
        const t=k/24
        if(!bamboo&&k>9&&k%2===0&&k<23)c.lineTo(...xy(t+.042,s,1.11))
        c.lineTo(...xy(t,s))
      }
      c.quadraticCurveTo(0,-.51,0,-neck);c.fill()
      if(!bamboo)for(let j=0;j<9;j++){
        const t=.09+j*.083
        vein(...xy(t,0),...xy(t+.138,s,.93),.008,'rgba(236,240,164,.32)')
      }
    }
    c.strokeStyle='rgba(228,234,160,.63)';c.lineWidth=.012;c.beginPath();c.moveTo(0,-neck)
    c.quadraticCurveTo(0,-.51,tilt,-1);c.stroke()
  }
  c.restore()
}
export function drawCloseup(c:C,family:Family){
  c.save();c.scale(c.canvas.width/340,c.canvas.height/214)
  const stalk=(x:number,y:number,h:number,k:number,w:number)=>{
    c.strokeStyle=family==='bamboo'?'#7d8849':'#745338'
    c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(h,k);c.stroke()
  }
  if(family==='ginkgo'){
    stalk(12,210,282,144,7);stalk(122,183,125,161,9)
    for(let i=0;i<4;i++)specimen(c,family,125,161,-1.31+i*.763,[88,122,138,98][i]!,44+i*2,i+.6)
    stalk(248,151,249,142,7)
    specimen(c,family,248,142,.42,95,51,.52)
  }else if(family==='cedar'){
    stalk(9,205,237,62,5)
    for(let i=0;i<7;i++){
      const t=i/6
      const x=46+170*t,y=182-106*t
      const a=i%2?2.05:-.16
      specimen(c,family,x,y,a,i===6?67:88+28*Math.cos(t*3.2),40+12*t,i+1)
    }
    specimen(c,family,203,84,1.04,115,49,2)
  }else if(family==='oak'){
    stalk(28,216,219,90,4)
    for(let i=0;i<6;i++){
      const t=i/6,x=69+171*t,y=189-113*t
      specimen(c,family,x,y,[.03,1.93,.36,1.77,-.045,1.38][i]!,[145,113,140,123,87,120][i]!,35+(i%3)*5,i+.51)
    }
  }else{
    stalk(40,210,139,121,4);stalk(139,121,220,77,2)
    for(let i=0;i<4;i++)specimen(c,family,89+i*37,165-i*27,[.01,.52,1.11,1.92][i]!,[141,144,130,123][i]!,42+i*2,i+.51)
  }
  c.restore()
}
