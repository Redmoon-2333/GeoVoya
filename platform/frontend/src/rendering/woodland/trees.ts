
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

export function woodlandTree(broad:boolean, seed:number, coarse=false){
  const rnd=random(seed),wood=new Sculpture(),crown=new Sculpture(),sprigs=new Sculpture()
  const height=broad?5.7:7.9, radius=broad?.253:.235
  const lean=rnd()*tau, sweep=rnd()*.51-.255
  const direct=lateral(lean)
  const stem=(t:number)=>v(
    t*(.32*Math.sin(4.31*t+lean)+direct.x*sweep),
    height*t,t*(.26*Math.cos(5.3*t+lean)+direct.z*sweep),
  )
  const bark=broad?'#c8bfa6':'#d4bca2'
  carveBole(wood,{centre:stem,radius,height,seed,bark,coarse,ivy:seed%3===1?sprigs:undefined})

  if(broad) {
    const blades=new T.Color('#6f9447')
    for(let j=0;j<13;j++){
      const t=j/13,dir=lateral(j*2.39996+rnd()*.56+lean)
      const side=v(-dir.z,0,dir.x)
      const reach=(2.10-.93*t)*(.68+.51*rnd())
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
      const r=.121-.068*t
      if(coarse)wood.tube([start,fork,top],[r,r*.56,.015],bark,6,.31)
      else wood.tube([start,elbow,fork,bend,top],[r*1.42,r*.86,r*.61,r*.42,.013],bark,10,.43)
      for(let k=0;k<6;k++){
        const a=k*2.39996+j
        const offset=k/5
        const base=offset<.45?fork.clone().lerp(bend,offset*2):bend.clone().lerp(top,(offset-.45)/.55)
        const tip=base.clone().addScaledVector(lateral(a),.32+.44*rnd())
        tip.y+=.143+.46*rnd()
        const node=base.clone().lerp(tip,.46).addScaledVector(dir,.11)
        if(coarse)wood.tube([base,tip],[.036,.009],bark,4)
        else wood.tube([base,node,tip],[.041,.028,.008],bark,5,.16)
        for(let n=0;n<3;n++){
          const angle=a+(n-1)*1.62+(rnd()-.5)*.63
          const root=n===0?node:node.clone().lerp(tip,n*.43)
          const end=root.clone().addScaledVector(lateral(angle),.59+rnd()*.58)
          end.y+=(n===2?-.52:-.12)+rnd()*.49
          const tone=new T.Color('#90b392').lerp(new T.Color('#fddb8d'),.039+rnd()*.29+t*.31)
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
    const pine=new T.Color(seed===23?'#79a18b':'#94b487')
    const gold=new T.Color('#ecda96')
    const needles=new T.Color('#719753')
    for(let j=0;j<40;j++){
      const t=j/40,dir=lateral(j*2.39996+rnd()*.32+lean)
      const side=v(-dir.z,0,dir.x)
      const radius=(2.01*(1-t)**.81+.13)*(.77+rnd()*.39)
      const start=stem(.307+t*.67)
      const mid=start.clone().addScaledVector(dir,radius*.45).addScaledVector(side,.13*rnd())
      mid.y-=.24*(1-t)-.07*t
      const end=start.clone().addScaledVector(dir,radius)
      end.y+=.28*t+.21*rnd()-.13
      const low=mid.clone().lerp(end,.47)
      low.y-=.113*(1-t)
      if(coarse)wood.tube([start,mid,end],[.06-.04*t,.025,.01],bark,4,.14)
      else wood.tube([start,mid,low,end],[.072-.04*t,.039-.02*t,.022,.006],bark,7,.28)
      for(let k=0;k<4;k++){
        const f=.12+.24*k
        const base=f<.5?start.clone().lerp(mid,f*2):mid.clone().lerp(end,f*2-1)
        for(const s of [-1,1]){
          const size=(.49+.81*(1-t))*(.68+.46*rnd())
          const tip=base.clone().addScaledVector(dir,size*(.45+.37*f))
            .addScaledVector(side,size*(.79-.43*f)*s)
          tip.y+=size*(.54*t-.54+.49*rnd())
          const tint=pine.clone().lerp(gold,.02+.11*rnd()+.15*f+.17*t)
          const light=.56+.27*rnd()+.34*f+.41*t
          bough(crown,base,tip,(.37+.126*rnd())*size,tint.multiplyScalar(light),s*(.17+rnd()*.87),coarse)
          if(!coarse&&j<22&&s===1&&k%2===1){
            const q=base.clone().lerp(tip,.7)
            q.y+=.077
            wood.tube([base,q,tip],[.014,.007,.003],bark,4)
            twigs(sprigs,q,tip,j*97+k,false,needles)
          }
        }
      }
    }
  }
  const trunk=wood.bake(),canopy=crown.bake()
  const name=broad?'阔叶木':'柳杉'
  trunk.name=name+' · 主干与分枝'
  canopy.name=name+' · 树冠'
  return {wood:trunk,leaves:canopy,sprigs:coarse?undefined:sprigs.bake(),height,radius,bark,seed}
}
