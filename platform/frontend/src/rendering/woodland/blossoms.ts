import * as T from 'three'
import { Sculpture, random } from './trees'

const point=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

/** Five folded lobes around a single, joined flower throat. Using the same
 * vertex shading as the understorey keeps a clump to one instanced draw. */
function azalea(shrub:Sculpture,root:T.Vector3,axis:T.Vector3,turn:number,r:number,tint:T.Color) {
  const x=point(-axis.z,0,axis.x).normalize()
  const y=axis.clone().cross(x)
  const heart=new T.Color('#89263f')
  const pollen=new T.Color('#ffe4a2')
  const centre=shrub.vertex(root,heart)
  const sides=20
  for(let j=0;j<3;j++) {
    const radial=[.22,.64,1][j]!, high=[.39,.59,.72][j]!
    for(let i=0;i<sides;i++){
      const a=i*Math.PI*2/sides+turn
      const lip=Math.sin(i*Math.PI/4)**2
      const size=r*radial*(1-.26*radial*(1-lip))
      const pos=root.clone().addScaledVector(x,Math.cos(a)*size).addScaledVector(y,Math.sin(a)*size)
        .addScaledVector(axis,r*(high+radial*(.19*lip+.13*Math.sin(a*3)-.29)))
      const c=heart.clone().lerp(tint,.42+radial*.56).multiplyScalar(.83+.26*lip)
      const k=shrub.vertex(pos,c)
      const next=i===sides-1?k-sides+1:k+1
      if(j===0)shrub.face(centre,k,next)
      else shrub.quad(k-sides,k,next,next-sides)
    }
  }
  for(let i=0;i<4;i++) {
    const p=root.clone().addScaledVector(axis,r*.48)
    const top=p.clone().addScaledVector(x,r*.24*Math.sin(i*2.4)).addScaledVector(y,r*.28*Math.cos(i*2.4))
      .addScaledVector(axis,r*(.49+.08*Math.cos(i)))
    shrub.blade(p,top,.0035,pollen,i*.21)
  }
}

// Small azalea clusters on the banks break up the broad dark masses of the cedars.
export function floweringShoot() {
  const shrub = new Sculpture(), rand = random(5208)
  for (let i = 0; i < 11; i++) {
    const a = i * 2.399, radius = .08 + rand() * .38
    const base = point(Math.cos(a)*radius*.32, -.025, Math.sin(a)*radius*.32)
    const tip = point(Math.cos(a)*radius, .72-.52*radius+rand()*.15, Math.sin(a)*radius)
    shrub.tube([base, tip], [.012,.004], '#755039', 4)
    for (let j = 0; j < 12; j++) {
      const root = base.clone().lerp(tip,.22+j*.061)
      const angle = j*2.4+i
      const end = root.clone().add(point(Math.cos(angle)*.185,.08,Math.sin(angle)*.185))
      shrub.blade(root,end,.048,new T.Color(j<5?'#264e39':'#6b903e'),rand()-.55)
    }
    for (let k = 0; k < 3; k++) {
      const angle = k * 2.094 + i
      const corolla = tip.clone().add(point(Math.cos(angle)*.048,.008*k,Math.sin(angle)*.048))
      const tint = new T.Color(['#ff998d','#ffd3b0','#f36d72'][k]!)
      const facing=point(.64*Math.cos(angle),.72+rand()*.29,.64*Math.sin(angle)).normalize()
      azalea(shrub,corolla,facing,angle,.057+.013*rand(),tint)
    }
  }
  const sprig = shrub.bake()
  sprig.userData.noShadow = true
  sprig.userData.sector = 20
  return sprig
}
