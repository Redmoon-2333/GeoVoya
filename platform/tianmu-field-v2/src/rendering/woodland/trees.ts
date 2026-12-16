
import * as T from 'three'
import { Sculpture, random } from './sculpture'
import { carveBole } from './trunks'

export { Sculpture, random, type Pt } from './sculpture'
const tau=Math.PI*2
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const lateral=(a:number)=>v(Math.cos(a),0,Math.sin(a))

/** Curved, asymmetric sprays. Each one chooses a different quadrant of the
 * species atlas and twists from the petiole out to the growing tip. */
export function bough(crown:Sculpture,root:T.Vector3,end:T.Vector3,width:number,tint:T.Color,turn:number,coarse=false){
  const axis=end.clone().sub(root).normalize()
  const side=v(-axis.z,0,axis.x)
  if(side.lengthSq()<1e-7)side.set(1,0,0)
  side.normalize()
  const cell=Math.abs(Math.round(root.x*14+end.y*53.7+root.z*31.3))%4
  const curl=width*(.095+.041*cell)
  const rows=coarse?2:3
  for(let i=0;i<=rows;i++){
    const f=i/rows
    const hub=root.clone().lerp(end,f)
    const bend=Math.sin(f*Math.PI)
    hub.y+=curl*bend
    hub.addScaledVector(side,bend*(cell-1.5)*width*.061)
    const span=side.clone().applyAxisAngle(axis,turn*(.64+f*.61)+.18*bend)
    for(let j=-1;j<=1;j+=coarse?2:1){
      const point=hub.clone().addScaledVector(span,width*j*(.89+.14*bend))
      point.y-=Math.abs(j)*width*(.096+(.16+.04*cell)*f)
      const light=.57+f*.61+.13*bend-.061*Math.abs(j)
      const index=crown.vertex(point,tint.clone().multiplyScalar(light),
        ((cell%2)+.503+j*.49)*.5,(Math.floor(cell/2)+.008+.984*f)*.5)
      if(i&&j>-1){
        if(coarse)crown.quad(index-3,index-2,index,index-1)
        else crown.quad(index-4,index-3,index,index-1)
      }
    }
  }
}

export function understorey() {
  const leaves=new Sculpture(),rnd=random(813)
  for(let i=0;i<19;i++){
    const dir=lateral(i*2.39996)
    const base=dir.clone().multiplyScalar(.06)
    base.y=-.09
    const end=dir.clone().multiplyScalar(.88-i*.029+.18*rnd())
    end.y=.14+i*.023+rnd()*.36
    const shade=new T.Color('#6f9a72').lerp(new T.Color('#c5cc7f'),i/22)
    bough(leaves,base,end,.30+rnd()*.19,shade,(rnd()-.5)*1.67)
  }
  const g=leaves.bake()
  g.name='林缘 · 常绿灌丛'
  return g
}

function twigs(plant:Sculpture,start:T.Vector3,end:T.Vector3,seed:number,broad:boolean,hue:T.Color) {
  const a=end.clone().sub(start).normalize()
  const side=v(-a.z,0,a.x).normalize()
  const rnd=random(seed),n=broad?7:11
  for(let i=0;i<n;i++){
    const k=.12+.84*i/n
    const s=i%2?-1:1
    const p=start.clone().lerp(end,k)
    const size=(broad?.091:.052)*(.66+rnd()*.68)
    const q=p.clone().addScaledVector(side,s*size*(1.06-k*.52)).addScaledVector(a,(.31+.51*k)*size)
    q.y+=size*(rnd()*.56-.11)
    const c=hue.clone().multiplyScalar(.54+.22*k+.31*rnd())
    if(broad)plant.leaf(p,q,.253*size,c,(rnd()-.5)*1.865,3)
    else plant.blade(p,q,size*.067,c,(rnd()-.5)*1.1)
  }
}

// Ginkgo short shoots form discrete fans, while a long shoot carries
// solitary leaves. A few side leaders share the collar like coppice
// sprouts; neither their count nor absolute height is a field measurement.
function forkedFan(leaves:Sculpture,p:T.Vector3,d:T.Vector3,size:number,c:T.Color,turn:number){
  const axis=d.clone().normalize(),side=v(-axis.z,0,axis.x).normalize().applyAxisAngle(axis,turn)
  const up=axis.clone().cross(side)
  const neck=p.clone().addScaledVector(axis,size*.43)
  leaves.twig(p,neck,.0017,.001,c)
  const root=leaves.vertex(neck,c.clone().multiplyScalar(.76))
  for(let i=0;i<=8;i++){
    const a=(i-4)*.256
    const l=size*(i===4?.415:i===0||i===8?.47:.57)
    const rim=neck.clone().addScaledVector(axis,Math.cos(a)*l).addScaledVector(side,Math.sin(a)*l)
      .addScaledVector(up,(i%2?.019:-.019)*size)
    const j=leaves.vertex(rim,c.clone().multiplyScalar(i%2?.89:1.12))
    if(i)leaves.face(root,j-1,j)
  }
}
function ginkgoTree(seed:number,coarse:boolean) {
  const wood=new Sculpture(),crown=new Sculpture(),sprigs=new Sculpture(),rnd=random(seed)
  const height=7.85,radius=.228,bark='#b4ad99',phase=seed*1.742
  const stem=(t:number)=>v(.24*Math.sin(phase+2.9*t)*t,height*t,.3*t*t-.122*t)
  carveBole(wood,{centre:stem,radius,height,seed,bark,cortex:'ginkgo',coarse})
  function branch(start:T.Vector3,az:number,reach:number,rise:number,r:number,t:number,low=false){
    const dir=lateral(az),side=v(-dir.z,0,dir.x)
    const mid=start.clone().addScaledVector(dir,.48*reach).addScaledVector(side,.19*reach*(rnd()-.5))
    mid.y+=rise*.51
    const elbow=mid.clone().lerp(start,.49).addScaledVector(side,.06)
    const top=start.clone().addScaledVector(dir,reach)
    top.y+=rise
    const fork=mid.clone().lerp(top,.62).addScaledVector(side,-.07)
    if(coarse)wood.tube([start,mid,top],[r,.47*r,.012],bark,5,.16)
    else wood.tube([start,elbow,mid,fork,top],[r,.76*r,.58*r,.29*r,.01],bark,8,.25)
    for(let k=0;k<4;k++){
      const root=mid.clone().lerp(top,k/3)
      const s=k%2?1:-1
      const end=root.clone().addScaledVector(side,s*(.21+rnd()*.35)).addScaledVector(dir,.17+rnd()*.36)
      end.y+=.23+rnd()*.53
      if(!coarse)wood.tube([root,end],[.031,.007],bark,4)
      else wood.twig(root,end,.029,.008,new T.Color(bark))
      for(let i=0;i<3;i++){
        const base=root.clone().lerp(end,.44+.27*i)
        const a=az+s*.85+(i-1)*1.07
        const length=(.62+.33*rnd())*(low?.66:1)
        const tip=base.clone().addScaledVector(lateral(a),length)
        tip.y+=(i===1?.41:-.22)+.45*rnd()
        const tint=new T.Color('#b4d67a').lerp(new T.Color('#f7ed93'),.08+t*.28).multiplyScalar(.68+t*.32+.36*rnd())
        bough(crown,base,tip,.398*length,tint,(rnd()-.5)*1.78,coarse)
        if(!coarse&&i===2&&(low||k===2)){
          wood.twig(base,tip,.009,.002,new T.Color(bark))
          for(let j=1;j<5;j++){
            const spur=base.clone().lerp(tip,j*.2)
            for(let l=0;l<3;l++){
              const axis=lateral(a+1.21*(l-1)+.78*j)
              axis.y=.6-.57*l
              forkedFan(sprigs,spur,axis,.086+.022*Math.sin(a*l),tint,l*.38-.37)
            }
          }
        }
      }
    }
  }
  for(let i=0;i<20;i++){
    const t=i/20,az=i*2.39996+phase+rnd()*.48
    const root=stem(.285+.61*t)
    const reach=(1.75*Math.sin(.37+2.63*t)+.24)*(.82+.41*rnd())
    branch(root,az,reach,1.08+(1-t)*(.56+rnd()*.89),.112-.066*t,t)
  }
  for(let j=0;j<3;j++){
    const az=phase+2.34*j,d=lateral(az)
    const start=stem(.026),bend=d.clone().multiplyScalar(.182),mid=d.clone().multiplyScalar(.289),tip=d.clone().multiplyScalar(.47+.20*j)
    bend.y=.67;mid.y=1.79;tip.y=2.23+.5*j
    wood.tube([start,bend,mid,tip],[.105,.081,.057,.024],bark,coarse?5:9,.34)
    branch(tip,az,.49,.56,.033,.26,true)
    if(j===0)branch(bend.clone().lerp(mid,.71),az+.71,.37,.21,.024,.18,true)
  }
  const trunk=wood.bake(),canopy=crown.bake()
  trunk.name='银杏 · 斜升主枝与基部萌条';canopy.name='银杏 · 长柄扇叶'
  return {wood:trunk,leaves:canopy,sprigs:coarse?undefined:sprigs.bake(),height,radius,bark,seed}
}

function awls(sprigs:Sculpture,base:T.Vector3,end:T.Vector3,c:T.Color){
  const a=end.clone().sub(base).normalize()
  const side=a.clone().cross(v(0,1,0)).normalize()
  const len=base.distanceTo(end)
  // Sample the terminal 9 cm of one drooping shoot. The remaining
  // needle masses use the matching high-coverage spiral atlas.
  for(let i=0;i<23;i++){
    const t=i/23
    const p=end.clone().addScaledVector(a,-Math.min(.09,len)*(1-t))
    const l=.010+.005*Math.sin(Math.PI*t),ray=side.clone().applyAxisAngle(a,i*2.39996)
    const q=p.clone().addScaledVector(a,l).addScaledVector(ray,l*.29)
    const middle=p.clone().lerp(q,.47).addScaledVector(ray,l*.23)
    sprigs.blade(p,middle,.0013,c,i)
    sprigs.blade(middle,q,.00082,c,i)
  }
}

export function woodlandTree(broad:boolean, seed:number, coarse=false,form?:'oak'|'cedar'|'ginkgo'){
  if(form==='ginkgo')return ginkgoTree(seed,coarse)
  const rnd=random(seed),wood=new Sculpture(),crown=new Sculpture(),sprigs=new Sculpture()
  const height=broad?5.7:7.9, radius=form==='oak'?.154:form==='cedar'?.279:broad?.253:.235
  const lean=rnd()*tau, sweep=rnd()*.51-.255
  const direct=lateral(lean)
  const stem=(t:number)=>v(
    t*(.32*Math.sin(4.31*t+lean)+direct.x*sweep),
    height*t,t*(.26*Math.cos(5.3*t+lean)+direct.z*sweep),
  )
  const bark=form==='oak'?'#b1b0a2':form==='cedar'?'#e4b690':broad?'#c8bfa6':'#d4bca2'
  const twigTint=new T.Color(bark)
  carveBole(wood,{centre:stem,radius,height,seed,bark,coarse,cortex:form,ivy:seed%3===1&&!form?sprigs:undefined})

  if(broad) {
    const blades=new T.Color('#6f9447')
    for(let j=0;j<13;j++){
      const t=j/13,dir=lateral(j*2.39996+rnd()*.56+lean)
      const side=v(-dir.z,0,dir.x)
      const reach=(form==='oak'?1.17+.64*Math.sin(Math.PI*t)-.31*t:2.10-.93*t)*(.68+.51*rnd())
      const start=stem(.216+t*.617)
      const rise=.78+.88*rnd()-.28*t
      const fork=start.clone().addScaledVector(dir,reach*.46).addScaledVector(side,(rnd()-.5)*.43)
      fork.y+=rise*.61
      const elbow=start.clone().lerp(fork,.46).addScaledVector(side,.084)
      elbow.y+=.158
      const top=fork.clone().addScaledVector(dir,reach*.52).addScaledVector(side,(rnd()-.5)*.62)
      top.y+=rise*.42
      const bend=fork.clone().lerp(top,.47).addScaledVector(side,-.128)
      bend.y-=.056
      const r=(.121-.068*t)*(form==='oak'?.61:1)
      if(coarse)wood.tube([start,fork,top],[r,r*.56,.015],bark,6,.31)
      else wood.tube([start,elbow,fork,bend,top],[r*1.42,r*.86,r*.61,r*.42,.013],bark,10,.43)
      for(let k=0;k<6;k++){
        const a=k*2.39996+j
        const offset=k/5
        const base=offset<.45?fork.clone().lerp(bend,offset*2):bend.clone().lerp(top,(offset-.45)/.55)
        const tip=base.clone().addScaledVector(lateral(a),.32+.44*rnd())
        tip.y+=.143+.46*rnd()
        const node=base.clone().lerp(tip,.46).addScaledVector(dir,.11)
        if(coarse)wood.twig(base,tip,.036,.009,twigTint)
        else wood.tube([base,node,tip],[.041,.028,.008],bark,5,.16)
        for(let n=0;n<3;n++){
          const angle=a+(n-1)*1.62+(rnd()-.5)*.63
          const root=n===0?node:node.clone().lerp(tip,n*.43)
          const end=root.clone().addScaledVector(lateral(angle),.59+rnd()*.58)
          end.y+=(n===2?-.52:-.12)+rnd()*.49
          const tone=form==='oak'?new T.Color('#82b095').lerp(new T.Color('#cae389'),.09+rnd()*.31+t*.23):new T.Color('#90b392').lerp(new T.Color('#fddb8d'),.039+rnd()*.29+t*.31)
          const value=.51+.52*t+.31*rnd()
          bough(crown,root,end,.37+rnd()*.221,tone.multiplyScalar(value),(rnd()-.5)*2.21,coarse)
          if(!coarse&&n===2&&k%2===0){
            const tip=end.clone().addScaledVector(dir,.095)
            const middle=root.clone().lerp(tip,.54)
            middle.y+=.067
            wood.tube([root,middle,tip],[.013,.007,.002],bark,4)
            twigs(sprigs,middle,tip,3100+j*71+k,true,blades)
          }
        }
      }
    }
  }else{
    const pine=new T.Color(form?'#94a78e':seed===23?'#638877':'#729676')
    const gold=new T.Color('#bcd497')
    const needles=new T.Color('#719753')
    for(let j=0;j<40;j++){
      // Loose, staggered whorls. Lower limbs hang; the leader narrows.
      const tier=Math.floor(j/4),slot=j%4
      const t=(tier+.12*slot+.03*Math.sin(j*1.7))/9.63
      const dir=lateral(slot*Math.PI*.5+tier*2.39996+rnd()*.32+lean)
      const side=v(-dir.z,0,dir.x)
      const radius=(1.78*(1-t)**.85+.09)*(form?.96+.31*Math.sin(j*2.65)+rnd()*.17:.84+rnd()*.31)
      const start=stem(form?.387+t*.574+.026*Math.cos(j*2.44):.307+t*.67)
      const mid=start.clone().addScaledVector(dir,radius*.45).addScaledVector(side,.13*rnd())
      mid.y-=.24*(1-t)-.07*t
      const end=start.clone().addScaledVector(dir,radius)
      end.y+=.28*t+.21*rnd()-.13
      if(form)end.y+=.18*Math.cos(j*.71)
      const low=mid.clone().lerp(end,.47)
      low.y-=.113*(1-t)
      if(form && j<14 && (j%5===1||j%7===3)){
        wood.tube([start,start.clone().lerp(mid,.54)],[.086,.03],bark,coarse?4:7,.41)
        continue
      }
      if(coarse){
        wood.twig(start,mid,.06-.04*t,.025,twigTint)
        wood.twig(mid,end,.025,.01,twigTint)
      }
      else wood.tube([start,mid,low,end],[.072-.04*t,.039-.02*t,.022,.006],bark,7,.28)
      for(let k=0;k<4;k++){
        const f=.12+.24*k
        const base=f<.5?start.clone().lerp(mid,f*2):mid.clone().lerp(end,f*2-1)
        if(form&&k===0&&j<9)continue
        for(const s of [-1,1]){
          const size=(.32+.94*(1-t))*(.74+.41*rnd())
          const tip=base.clone().addScaledVector(dir,size*(.45+.37*f))
            .addScaledVector(side,size*(.79-.43*f)*s)
          tip.y+=size*(.66*t-.56+.43*rnd())
          if(form){
            const bend=base.clone().lerp(tip,.58)
            bend.y+=.052*size
            tip.y-=.267*size
            if(!coarse)wood.twig(base,bend,.012,.004,twigTint)
          }
          const tint=pine.clone().lerp(gold,.02+.11*rnd()+.15*f+.17*t)
          const light=.56+.27*rnd()+.34*f+.41*t
          bough(crown,base,tip,((form?.268:.37)+.126*rnd())*size,tint.multiplyScalar(light),s*(.17+rnd()*.87),coarse)
          if(!coarse&&j<22&&s===1&&k%2===1){
            const q=base.clone().lerp(tip,.7)
            q.y+=.077
            wood.tube([base,q,tip],[.014,.007,.003],bark,4)
            if(form)awls(sprigs,q,tip,needles)
            else twigs(sprigs,q,tip,j*97+k,false,needles)
          }
        }
      }
    }
  }
  const trunk=wood.bake(),canopy=crown.bake()
  const name=form==='oak'?'细叶青冈':broad?'阔叶木':'柳杉'
  trunk.name=name+' · 主干与分枝'
  canopy.name=name+' · 树冠'
  return {wood:trunk,leaves:canopy,sprigs:coarse?undefined:sprigs.bake(),height,radius,bark,seed}
}
