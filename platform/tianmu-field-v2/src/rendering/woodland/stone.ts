import * as T from 'three'
import { Sculpture, random } from './sculpture'
import type { Props } from './batches'

type Field=(x:number,z:number)=>number
const up=new T.Vector3(0,1,0)

/** Estimate the bed across the support area, not just one vertex. Pebbles
 * follow the bed, a large block retains more of its own bedding angle. */
export function bedRotation(soil:Field,x:number,z:number,span:number,pose:T.Euler) {
  const r=T.MathUtils.clamp(.29*span,.09,.58)
  const lift=1+.93*T.MathUtils.smoothstep(span,.20,1.41)
  const normal=new T.Vector3(soil(x-r,z)-soil(x+r,z),2*r*lift,soil(x,z-r)-soil(x,z+r)).normalize()
  return new T.Quaternion().setFromUnitVectors(up,normal).multiply(new T.Quaternion().setFromEuler(pose))
}

type Transect=(t:number)=>readonly [number,number,number,number]|undefined
/** Use short transects from water to dry land. A sinusoidal shoreline and
 * a circular pond can share the same gravel beds and overlapping shale. */
export function washGravel(props:Pick<Props,'add'|'detail'>,material:T.Material,soil:Field,water:Field,
  section:Transect,clusters:number,seed:number){
  const rng=random(seed)
  const pebbles=[206,57,804].map(k=>{
    const g=riverRock(k)
    g.name='浅滩 · 片砾'
    g.userData.omitFromMirror=true
    return props.detail(g,{radius:0,limit:15})
  })
  const hues=['#b3afa0','#dfd5c0','#879394','#e3dbce','#cda587','#8d9882'].map(hex=>new T.Color(hex))
  for(let i=0;i<clusters;i++){
    const ray=section((i+rng())/clusters)
    if(!ray)continue
    const [ax,az,bx,bz]=ray
    if(soil(ax,az)>water(ax,az)||soil(bx,bz)<water(bx,bz))continue
    let lo=0,hi=1
    for(let j=0;j<7;j++){
      const p=(lo+hi)*.5,x=ax+(bx-ax)*p,z=az+(bz-az)*p
      if(soil(x,z)<water(x,z))lo=p
      else hi=p
    }
    const t=lo+(rng()-.24)*.27
    const count=5+Math.floor(8*rng()),width=.14+.39*rng()
    for(let j=0;j<count;j++){
      const x=ax+(bx-ax)*t+(rng()-.5)*width
      const z=az+(bz-az)*t+(rng()-.5)*width
      const y=soil(x,z),size=.038+.20*Math.pow(rng(),2.72)*(j?1:1.48)
      if(y<water(x,z)-size*.56)continue
      const h=size*(.38+.35*rng()),pose=new T.Euler(.16*rng(),rng()*Math.PI*2,.19*rng())
      props.add(pebbles[j%3]!,material,new T.Vector3(x,y-.035*h,z),
        [1.24*size,h,size*(.71+.31*rng())],hues[Math.floor(rng()*hues.length)]!,bedRotation(soil,x,z,size,pose))
    }
  }
}

/**
 * Ring sections follow the same fracture directions from foot to cap. A
 * small lip just below the top catches light even on flat stepping stones.
 * The cap stays within ~0.5 m of the origin, so placement remains predictable.
 */
export function riverRock(seed:number,moss=false,detail=false) {
  const rng=random(seed), rock=new Sculpture()
  const sides=detail?16:9, phi=rng()*Math.PI*2, shift=rng()-.5
  const tilt = .03 + rng()*.11, layers=detail?
    [[-.81,.74],[-.35,.97],[-.065,1.04],[.108,.98],[.235,1.01],[.36,.91],[.455,.68],[.492,.32]]:
    [[-.78,.78],[-.09,1.04],[.23,1],[.412,.77],[.481,.37]]
  const base=new T.Color('#626866'), top=new T.Color(moss?'#9caa7c':'#d5cbbb')
  const shape=Array.from({length:sides},(_,i)=>{
    const a=Math.PI*2*(i+(rng()-.5)*.39)/sides
    const r=.48+.054*Math.cos(3*a+phi)+.032*Math.sin(5*a+shift)+rng()*.054
    const rough=(x:number)=>Math.sign(x)*Math.pow(Math.abs(x),.81)*r
    return {x:rough(Math.cos(a)),z:rough(Math.sin(a)),height:Math.cos(a+phi)*tilt,shade:.88+rng()*.2}
  })
  for(const [j,[rise,ratio]] of layers.entries()) {
    for(const [i,p] of shape.entries()) {
      const bulge=ratio*(.976+.047*rng())
      const shear=shift*rise*.28
      const x=p.x*bulge+shear, z=p.z*bulge+shear*.39
      const y=rise+p.height*ratio*(rise>.38?.38:1)+(.5-rng())*(rise>.37?.021:.067)
      const vertex=new T.Vector3(x,y,z)
      const tint=base.clone().lerp(top,T.MathUtils.smoothstep(y,-.38,.49)).multiplyScalar(p.shade*(.91+.12*rng()))
      if(detail && j===3)tint.multiplyScalar(.82)
      const n=rock.vertex(vertex,tint,x+.5+y*.19,z+.5+y*.12)
      const next=i===sides-1?n-sides+1:n+1
      if(j)rock.quad(n-sides,n,next,next-sides)
    }
  }
  const cap=rock.vertex(new T.Vector3(shift*.14,.50,0),top,.5,.5)
  const last=cap-sides
  for(let i=0;i<sides;i++)rock.face(cap,last+(i+1)%sides,last+i)
  const geo=rock.bake()
  geo.userData.noShadow=!detail
  geo.userData.sector=detail?32:0
  return geo
}
