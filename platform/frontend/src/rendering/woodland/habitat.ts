import * as T from 'three'
import type { Props } from './batches'
import { Sculpture, random } from './sculpture'
import { bedRotation } from './stone'

type Field=(x:number,z:number)=>number
type Bed=Pick<Props,'add'|'detail'>
type Area={west:number;east:number;north:number;south:number}
const tau=Math.PI*2
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

/** Low woodland perennials. All random choices are made before deciding
 * how many cross sections to keep, so the silhouette survives the LOD. */
export function perennial(seed:number,upright:boolean,coarse=false){
  const plant=new Sculpture(),rnd=random(seed)
  const shade=new T.Color('#153b2b'),light=new T.Color(upright?'#719840':'#91ae54')
  const n=upright?4:10
  for(let i=0;i<n;i++){
    const a=i*2.39996+.36*rnd()
    const d=v(Math.cos(a),0,Math.sin(a)),side=v(-d.z,0,d.x)
    const start=d.clone().multiplyScalar(.018+.046*rnd())
    start.y=-.026
    const size=.65+.41*rnd()
    const tip=d.clone().multiplyScalar(size*(upright?.16:.245))
    tip.y=size*(upright?.30+rnd()*.17:.047+rnd()*.17)
    if(upright){
      const mid=start.clone().lerp(tip,.46).addScaledVector(side,.037)
      plant.tube([start,mid,tip],[.0052,.0032,.0014],'#597133',3)
      for(let j=0;j<5;j++){
        const t=.25+j*.18
        const root=t<.46?start.clone().lerp(mid,t/.46):mid.clone().lerp(tip,(t-.46)/.54)
        const s=j%2?1:-1
        const length=size*(.159-.011*j)
        const end=root.clone().addScaledVector(d,length*(.53+.091*j)).addScaledVector(side,length*s)
        end.y+=length*(-.36+.57*rnd()+.10*j)
        const c=shade.clone().lerp(light,.19+t*.51+.13*rnd())
        if(coarse)plant.blade(root,end,length*.26,c,s*.23)
        else plant.leaf(root,end,length*.26,c,s*.23,4)
      }
    }else{
      const c=shade.clone().lerp(light,.08+.44*rnd()+.17*i/n)
      const roll=rnd()-.5
      if(coarse)plant.blade(start,tip,.063*size,c,roll)
      else plant.leaf(start,tip,.063*size,c,roll)
    }
  }
  const g=plant.bake()
  g.name=upright?'林下 · 密生小灌木':'林下 · 阴生阔叶草'
  g.userData.noShadow=true
  g.userData.omitFromMirror=true
  return g
}

/** Spread shoots from a few irregular centres, with a low fringe.
 * The map supplies a density field, not individual prop placements. */
export function herbBeds(props:Bed,material:T.Material,ground:Field,density:Field,area:Area,seed:number){
  const small=[false,true].map((tall,i)=>props.detail(perennial(seed+i,tall),{
    radius:tall?6:4.3,limit:tall?18:12,distant:perennial(seed+i,tall,true),
  }))
  const rng=random(seed),width=area.east-area.west,depth=area.south-area.north
  const samples=Math.ceil(width*depth*.73)
  const shade=new T.Color(),vertical=new T.Quaternion(),up=v(0,1,0)
  for(let i=0;i<samples;i++){
    const cx=area.west+rng()*width,cz=area.north+rng()*depth
    if(rng()>density(cx,cz))continue
    const scale=.69+.76*rng(),rotation=rng()*tau,wide=rng()<.31
    const n=6+Math.floor(rng()*10)
    for(let j=0;j<n;j++){
      const rad=Math.sqrt(j/n),a=rotation+j*2.39996
      const x=cx+Math.cos(a)*rad*scale*.93,z=cz+Math.sin(a)*rad*scale*.64
      if(density(x,z)<.052)continue
      const y=ground(x,z)
      const tall=wide && rad<.79 || rng()<.087
      const size=scale*(.72+.55*rng())*(1-.44*rad)
      const pose=bedRotation(ground,x,z,.39,new T.Euler(0,a,0))
      pose.slerp(vertical.setFromAxisAngle(up,a),tall?.82:.48)
      shade.setHSL(.19+rng()*.17,.132+rng()*.17,.69+rng()*.26)
      props.add(small[tall?1:0]!,material,v(x,y-.008,z),[size*1.18,size,size*1.18],shade,pose)
    }
  }
}
