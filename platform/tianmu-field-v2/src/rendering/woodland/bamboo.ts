import * as T from 'three'
import { Sculpture,random } from './sculpture'
import { bough } from './trees'
import type { Props } from './batches'

// Model units are metres. Lower internodes are short and the upper stem
// bends away from vertical. Share one material with the existing twig pass.
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const height=7.6
const axis=(t:number)=>v(.37*t*t*t,t*height,.13*t*t)
function culm(coarse:boolean) {
  const mesh=new Sculpture(),mass=new Sculpture(),rng=random(3146)
  const n=coarse?5:8
  const shade=new T.Color('#4a6738'),light=new T.Color('#9fa65e')
  let prior=-1
  function section(y:number,r:number,exposure:number){
    const stem=axis(y/height)
    let id=0
    for(let j=0;j<n;j++){
      const a=j*2*Math.PI/n
      const powder=.28*Math.max(0,Math.sin(.8*a+5*y)+.3)
      const c=shade.clone().lerp(light,.51+.36*Math.sin(2*a+y*.68))
        .lerp(new T.Color('#b4c8ab'),powder)
        .multiplyScalar(exposure*(.63+.43*T.MathUtils.smoothstep(y,0,2)))
      const index=mesh.vertex(stem.clone().add(v(Math.cos(a)*r,0,Math.sin(a)*r)),c,.5,0)
      if(j===0)id=index
      if(prior>=0){
        const next=(j+1)%n
        mesh.quad(prior+j,id+j,id+next,prior+next)
      }
    }
    prior=id
  }
  // Lower nodes crowd together, with a recessed seam and a pale sheath
  // scar. They are part of the same indexed surface, not cylinder copies.
  section(-.08,.058,.55)
  let node=0
  for(let y=.11;y<height-.04;y+=.14+.239*T.MathUtils.smoothstep(y,0,1.96)){
    const f=y/height,r=.052*(1-.14*f-.81*f**3)
    if(!coarse) {
      section(y-.025,r*.978,.73)
      section(y-.017,r,.54)
      section(y-.004,r*1.062,1.27)
      section(y+.014,r,.82)
      section(y+.028,r*.99,1.11)
    } else if(node%4===0) section(y,r,.90)
    node++
    if(y<2.13)continue
    // Paired sprays start at the nodes. The lowermost ones are shorter.
    for(const s of [-1,1]){
      const yaw=Math.PI*node+.36*node+s*.64+rng()*.31
      const d=v(Math.cos(yaw),0,Math.sin(yaw)),side=v(-d.z,0,d.x)
      const reach=(.54+.98*Math.sin(Math.PI*f))*(s>0?.77:1)*(.78+.29*rng())
      const base=axis(f)
      const m=base.clone().addScaledVector(d,.42*reach);m.y+=.29*reach
      const end=base.clone().addScaledVector(d,reach);end.y+=reach*(.24+.31*f)
      const tone=shade.clone().lerp(light,rng()*.51)
      // A spray represents many secondary side shoots; the mesh below
      // retains 2-4 physical leaves per terminal twig at arm's length.
      for(let k=0;k<3;k++){
        const root=m.clone().lerp(end,.16+.4*k)
        const tip=root.clone().addScaledVector(d,k===2?.62:.44).addScaledVector(side,(k-1)*.36)
        tip.y+=.138*Math.sin(node+k)-.18+.16*f
        bough(mass,root,tip,.226+.05*f,new T.Color('#9bbb7c').multiplyScalar(.71+.29*f+.13*Math.cos(node+k)),.62*(k-1)+s*.24,true)
      }
      if(coarse)mesh.twig(base,end,.012,.003,tone)
      else{
        mesh.twig(base,m,.012,.007,tone)
        mesh.twig(m,end,.007,.002,tone)
      }
      for(let j=0;j<4;j++){
        const p=coarse?base.clone().lerp(end,.37+j*.209):m.clone().lerp(end,j*.33)
        const q=p.clone().addScaledVector(d,.165).addScaledVector(side,j%2?.24:-.26)
        q.y+=.04-.21*rng()
        const c=new T.Color('#527939').lerp(new T.Color('#aac574'),.25*rng()+.42*f)
        if(coarse){
          // At distance a folded fan stands in for this spray, not a larger
          // botanical leaf. Its centre follows the same branch as the near one.
          q.y-=.084
          for(const k of [-1,0,1]){
            const tip=q.clone().addScaledVector(d,k*.146)
            tip.y-=k*.049
            const mid=p.clone().lerp(tip,.59),wing=side.clone().multiplyScalar(.028).addScaledVector(d,.029)
            mesh.surface(p,mid.clone().add(wing),tip,mid.clone().sub(wing),c)
          }
        }else{
          mesh.twig(p,q,.005,.001,tone)
          for(let k=0;k<4;k++){
            const start=p.clone().lerp(q,.34+.22*k)
            const tip=start.clone().addScaledVector(d,k%2?.064:-.042)
              .addScaledVector(side,j%2?.057:-.057)
            tip.y-=.025+.012*k
            mesh.blade(start,tip,.006,c,s*.48+.21*k)
          }
        }
      }
    }
  }
  section(height,.001,1)
  const g=mesh.bake()
  g.name='毛竹 · '+(coarse?'远景枝簇':'节间与披针叶')
  // The patches are away from the channel. Do not submit all slender
  // sprays to the shadow, mirror and shelter passes for every frame.
  g.userData.noShadow=true
  g.userData.omitFromMirror=true
  const veil=mass.bake()
  veil.name='毛竹 · 末级小枝簇'
  veil.userData.noShadow=true
  veil.userData.omitFromMirror=true
  return {g,veil}
}

export function bambooEdge(props:Props,material:T.Material,ground:(x:number,z:number)=>number,
  stems:readonly {x:number;z:number;height:number}[],canopy:T.Material){
  const near=culm(false),far=culm(true)
  const reed=props.detail(near.g,{radius:7.2,distant:far.g})
  far.veil.dispose()
  const rng=random(487)
  stems.forEach(({x,z,height:h})=>{
    const r=.83+.35*rng()
    const c=new T.Color('#92b49b').lerp(new T.Color('#fff9ba'),.22+.74*rng())
    const spin=new T.Euler(0,rng()*6.28,0)
    const origin=v(x,ground(x,z),z)
    props.add(reed,material,origin,[r,h/height,r],c,spin)
    props.add(near.veil,canopy,origin,[r,h/height,r],c,spin)
  })
}
