import * as T from 'three'
import { random } from '../rendering/woodland/trees'
import { terrainY, riverX, waterY } from './valleyLayout'

type Surface = (x: number, z: number) => number
type Shade = (position: T.Vector3, radius: number, density: number) => void

// Illustrative dry-laid paving for the teaching trail, not G05 or a survey.
// One indexed mesh; reuse the creek slate, lighting model and baked contact field.
// The three rings are the buried skirt, the chipped edge and the worn bevel.
// Heights are offsets above the SAME continuous ground used by the boots.
export function gatePavers(slate: T.Material, shade: Shade, height: Surface = terrainY) {
  const pos: number[] = [], uv: number[] = [], rgb: number[] = [], faces: number[] = []
  const rand = random(612147), warm = new T.Color('#ab987b'), cold = new T.Color('#86897e')
  const moss = new T.Color('#68774c')
  const center = (z: number) => z >= 25 ? .32 * Math.min(z - 25, 1.8)
    : z > 22 ? 0 : z >= 18 ? (22 - z) * .3 : 1.2 + (18 - z) * .36
  let slabs=0, chips=0
  function slab(x0:number,z0:number,halfW:number,halfD:number,chip=false) {
    const theta = rand() * 6.28318, u=rand(), v=rand()
    const base = cold.clone().lerp(warm,rand()).multiplyScalar(chip ? .61+rand()*.43 : .64+rand()*.28)
    const crown = chip ? .005 + rand()*.009 : .012+rand()*.009
    const index = pos.length/3
    function vertex(dx:number,dz:number,dy:number,bright:number,green:number) {
      const x=x0+dx+center(z0+dz)-center(z0), z=z0+dz, y=height(x,z)+dy
      const c=base.clone().lerp(moss,green).multiplyScalar(bright)
      pos.push(x,y,z)
      uv.push(u+(Math.cos(theta)*dx-Math.sin(theta)*dz)*.79,v+(Math.sin(theta)*dx+Math.cos(theta)*dz)*.79)
      rgb.push(c.r,c.g,c.b)
    }
    // Convex footprint. Use a common outline for all rings, so chipped corners
    // cannot turn into holes or inverted faces when a flag gets very narrow.
    const outline:Array<[number,number]>=[]
    const n=chip ? 6 : 16, power=chip ? .83 : .35
    for(let i=0;i<n;i++){
      const a=(i+(rand()-.5)*.26)*2*Math.PI/n
      const s=Math.sin(a), c=Math.cos(a)
      outline.push([Math.sign(s)*Math.abs(s)**power*halfW*(.97+.03*rand()),
        Math.sign(c)*Math.abs(c)**power*halfD*(.97+.03*rand())])
    }
    const weather=rand()**2*.52
    for(let ring=0;ring<3;ring++){
      for(let i=0;i<n;i++){
        const [dx,dz]=outline[i]!, f=ring===2 ? (chip ? .69 : .957) : 1
        const rise=ring===0 ? -.045 : ring===1 ? crown*.37 : crown*(.75+.2*rand())
        vertex(dx*f,dz*f,rise,ring===0?.25:ring===1?.62:.85+.14*rand(),weather*rand()*(ring===2?.4:1))
        if(!ring)continue
        const a=index+(ring-1)*n+i,b=index+(ring-1)*n+(i+1)%n
        faces.push(a,b,b+n,a,b+n,a+n)
      }
    }
    vertex(0,0,crown,1.05,0)
    for(let i=0;i<n;i++)faces.push(index+2*n+i,index+2*n+(i+1)%n,index+3*n)
    if(chip)chips++;else slabs++
    // Touching the ground is especially legible without dynamic shadows.
    const segments=Math.max(1,Math.ceil(2*halfW/halfD))
    for(let i=0;i<segments;i++)shade(new T.Vector3(x0+halfW*(2*(i+.5)/segments-1),0,z0),halfD*1.68,chip?.38:.64)
  }
  for(let z=27.5;z>14;) {
    const depth=.36+.25*rand(), midZ=z-depth*.5
    const half=.63+rand()*.09, seam=(rand()-.5)*.55
    const split=rand()>.49, sections=split ? [-half,seam,half] : [-half,half]
    for(let k=0;k<sections.length-1;k++){
      const a=sections[k]!, b=sections[k+1]!
      slab(center(midZ)+(a+b)*.5,midZ,(b-a)*.5-.007,depth*.5-.006)
    }
    for(let i=0;i<7;i++) {
      const zz=z-rand()*depth, side=rand()<.5?-1:1
      const x=center(zz)+side*(half+.025+rand()**1.6*.56)
      if(x-riverX(zz)<2.3||height(x,zz)-waterY(zz)<.21||Math.hypot(x-1.2,zz-24.7)<.35)continue
      const size=.018+rand()**2*.055
      slab(x,zz,size,size*(.52+rand()*.44),true)
    }
    z-=depth
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(faces);g.computeVertexNormals();g.computeBoundingSphere()
  const paving=new T.Mesh(g,slate)
  paving.name='山口 · 顺坡干砌石径（教学重建）'
  paving.userData={slabs,chips}
  paving.receiveShadow=true
  return paving
}
