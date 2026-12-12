import * as T from 'three'
import { Sculpture, random } from './trees'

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
