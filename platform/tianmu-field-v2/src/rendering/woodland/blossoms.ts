
import * as T from 'three'
import { Sculpture, random } from './sculpture'
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const tau=2*Math.PI

/** One fluted corolla. The lips join at a curved throat instead of five
 * overlapping planes. Stamens terminate in individual, tilted anthers. */
function azalea(shrub:Sculpture,root:T.Vector3,axis:T.Vector3,turn:number,r:number,tint:T.Color,coarse:boolean){
  const x=v(-axis.z,0,axis.x).normalize()
  const y=axis.clone().cross(x)
  const heart=new T.Color('#801b42')
  const center=shrub.vertex(root,heart,.5,-1.5)
  const rings=coarse?2:7,sides=coarse?15:55
  const local=(a:number,b:number,h:number)=>root.clone().addScaledVector(x,a*r).addScaledVector(y,b*r).addScaledVector(axis,h*r)
  for(let j=1;j<=rings;j++){
    const f=j/rings,spread=.043*f+.96*Math.pow(f,1.49)
    for(let i=0;i<sides;i++){
      const theta=i*tau/sides, a=theta+turn
      const flute=.5-.5*Math.cos(theta*5)
      const lip=(1-flute)**3
      const radius=spread*(1-.27*f*lip+.073*Math.cos(a*2+turn)+.026*f*Math.sin(13*a))
      const height=.89*(1-(1-f)**2.1)+spread*(.139*Math.cos(5*theta)+.126*Math.sin(3*a)+.059*Math.sin(10*theta)+.039*f*f*Math.cos(a*21)-.255*f)
      const c=heart.clone().lerp(tint,.11+.9*f).multiplyScalar(.79+.29*flute)
      if(f<.78)c.multiplyScalar(.76+.24*flute)
      if(f>.81)c.lerp(new T.Color('#fff0d8'),.13)
      const k=shrub.vertex(local(Math.cos(a)*radius,Math.sin(a)*radius,height),c,
        .5+Math.cos(theta)*.5*f,-1.5+Math.sin(theta)*.5*f)
      const next=i===sides-1?k-sides+1:k+1
      if(j===1)shrub.face(center,k,next)
      else shrub.quad(k-sides,k,next,next-sides)
    }
  }
  if(coarse)return
  for(let j=0;j<5;j++){
    const a=j*tau/5+turn
    const end=local(.32*Math.cos(a),.32*Math.sin(a),.46)
    shrub.blade(root,end,r*.093,new T.Color('#79934a'),a)
  }
  const stem=new T.Color('#f6ca99'), gold=new T.Color('#e9923f')
  for(let j=0;j<6;j++){
    const a=j*2.399+turn
    const mid=local(.09*Math.cos(a),.094*Math.sin(a),.74)
    const top=local(.22*Math.cos(a),.24*Math.sin(a)+.083,1.02+.157*Math.cos(j))
    shrub.tube([root,mid,top],[.00084,.00071,.00058],stem,3)
    shrub.tube([top,top.clone().addScaledVector(x,.0041)],[.00152,.00137],gold,4)
  }
}

/** Alternating leathery leaves, terminal clusters, buds and climbing
 * side branches. Both levels consume the same seed for identical poses. */
export function floweringShoot(seed=5208,coarse=false) {
  const shrub=new Sculpture(),rand=random(seed)
  const dark=new T.Color('#284b35'),dawn=new T.Color('#81a451')
  const range=['#eb596a','#ff8980','#ec4d5c','#ffb7a2']
  for(let i=0;i<9;i++){
    const a=i*2.399,radius=.086+rand()*.383
    const dir=v(Math.cos(a),0,Math.sin(a)),side=v(-dir.z,0,dir.x)
    const base=dir.clone().multiplyScalar(radius*.19)
    base.y=-.048
    const tip=dir.clone().multiplyScalar(radius)
    tip.y=.676-.68*radius+rand()*.23
    const mid=base.clone().lerp(tip,.49).addScaledVector(side,(rand()-.5)*.125)
    const fork=mid.clone().lerp(tip,.58).addScaledVector(dir,.046)
    if(coarse)shrub.tube([base,mid,tip],[.012,.0073,.0028],'#63482f',3)
    else shrub.tube([base,mid,fork,tip],[.012,.0073,.005,.0028],'#63482f',6)
    const node=(t:number)=>t<.49?base.clone().lerp(mid,t/.49):
      t<.786?mid.clone().lerp(fork,(t-.49)/.296):fork.clone().lerp(tip,(t-.786)/.214)
    for(let j=0;j<18;j++) {
      const f=.20+.786*(j/17)**.75,angle=j*2.4+i+.4*rand()
      const root=node(f)
      const d=v(Math.cos(angle),0,Math.sin(angle))
      const grow=.106+.076*rand()-.031*f
      const end=root.clone().addScaledVector(d,grow)
      end.y+=grow*(-.25+.82*rand()+.22*f)
      const color=dark.clone().lerp(dawn,.041+.39*f+.25*rand()).multiplyScalar(.72+rand()*.39)
      const roll=(rand()-.5)*1.53
      if(coarse){
        if(j%3!==0)shrub.blade(root,end,grow*.27,color,roll)
      }
      else shrub.leaf(root,end,grow*.222,color,roll,7)
    }
    const flowerCount=i%3===1?2:3
    for(let k=0;k<flowerCount;k++){
      const angle=k*tau/flowerCount+i
      const stalk=tip.clone().add(v(Math.cos(angle)*.051,.025*k+.008,Math.sin(angle)*.051))
      const face=v(.67*Math.cos(angle),.42+.54*rand(),.67*Math.sin(angle)).normalize()
      const tint=new T.Color(range[(seed+i+k)%range.length]!)
      if(coarse)shrub.tube([tip,stalk],[.005,.003],'#617638',3)
      else shrub.tube([node(.92),tip,stalk],[.0046,.0042,.0031],'#617638',4)
      const size=.051+.014*rand()
      if(i%3===0&&k===2){
        const bud=(h:number)=>stalk.clone().addScaledVector(face,h)
        if(coarse){shrub.blade(tip,bud(.047),.015,tint);continue}
        shrub.tube([stalk,bud(.011),bud(.023),bud(.036),bud(.043),bud(.047)],
          [.004,.014,.016,.013,.006,.0015],tint,8,.20)
        for(let n=0;n<5;n++){
          const a=n*tau/5,tip=bud(.025).add(v(.015*Math.cos(a),-.004,.015*Math.sin(a)))
          shrub.blade(stalk,tip,.0079,new T.Color('#65833e'),a)
        }
      }else azalea(shrub,stalk,face,angle,size,tint,coarse)
    }
  }
  const g=shrub.bake()
  g.name='杜鹃 · 枝叶和簇生花冠'
  g.userData.noShadow=false
  return g
}
