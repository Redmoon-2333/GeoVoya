import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Props } from './batches'
import { seeded } from '../outdoor/noise'

type Point=readonly [number,number]
type Surface=(x:number,z:number)=>number
export interface BridgePlan {
  from:Point
  to:Point
  width:number
  /** Finished floor and local riverbed, in the parent group's coordinates. */
  deck:Surface
  bed:Surface
  bays:number
  boards:number
  style:'ravine'|'pavilion'
  seed?:number
}

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const up=v(0,1,0)

/** A real perimeter bevel with a narrow wear strip at either end. The long
 * local X carries the grain. Profile coordinates are (width, height). */
function profiledRail() {
  const profile=[
    [-.41,-.50],[-.50,-.42],[-.50,-.25],[-.39,-.21],[-.39,-.08],
    [-.50,-.04],[-.48,.29],[-.38,.44],[-.20,.49],[0,.50],[.20,.49],
    [.38,.44],[.48,.29],[.50,-.04],[.39,-.08],[.39,-.21],[.50,-.25],[.50,-.42],[.41,-.50],
  ] as const
  const pos:number[]=[],uv:number[]=[],idx:number[]=[]
  const ends=[[-.50,.89],[-.496,1],[.496,1],[.50,.89]] as const
  const n=profile.length
  for(const [i,[x,r]] of ends.entries())for(const [j,[z,y]] of profile.entries()){
    const a=i*n+j,b=i*n+(j+1)%n
    pos.push(x,y*r,z*r)
    uv.push(j/n,x+.5)
    if(i)idx.push(a-n,b-n,a,b-n,b,a)
  }
  for(let j=1;j<n-1;j++)idx.push(0,j+1,j,n*3,n*3+j,n*3+j+1)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.name='木作 · 起线扶手'
  return g
}

/** Unit members use representative aspect ratios before instancing so a
 * chamfer on a 3 m board doesn't turn into a 20 cm bevel along the grain. */
export function dressedBlock(length=1,height=1,width=1,bevel=.07) {
  const g=new RoundedBoxGeometry(length,height,width,1,bevel)
  g.scale(1/length,1/height,1/width)
  g.name='木作 · 倒角构件'
  return g
}

export function footbridge(props:Pick<Props,'add'|'ball'>, plan:BridgePlan,wood:T.Material,metal:T.Material,stone:T.Material) {
  const {from,to,bays,boards,width,deck,bed}=plan
  if(bays<1||boards<1||!Number.isInteger(boards)||!Number.isInteger(bays)||width<=0)
    throw new Error('A bridge needs a positive width and whole bays and boards.')
  const rng=seeded(plan.seed??8211), open=plan.style==='pavilion'
  const axis=v(to[0]-from[0],0,to[1]-from[1])
  const length=axis.length()
  if(length<.5)throw new Error('The two bridge ends are too close.')
  axis.normalize()
  const cross=v(-axis.z,0,axis.x)
  const yaw=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(axis,up,cross))
  const path=(s:number,h=0,t=0)=>{
    const p=v(from[0],0,from[1]).addScaledVector(axis,s)
    p.y=deck(p.x,p.z)+h
    return p.addScaledVector(cross,t)
  }
  const leg=open?.117:.153, high=open?.62:.828, span=(length-.21)/bays
  const band=width*.5-(open?.106:.015)
  const main=dressedBlock(10,1,1,.075), block=dressedBlock(1,1,1,.086)
  const board=dressedBlock(width,open?.12:.143,length/boards,.0092)
  board.name='木作 · 过桥铺板'
  const rail=profiledRail()
  const post=dressedBlock(1,7.6,1,.105), stonework=dressedBlock(1.24,.63,1,.055)
  main.name='木作 · 梁架与斜撑'
  block.name='木作 · 柱脚与压顶'
  post.name='木作 · 栏柱与格栅'
  stonework.name='桥底 · 砌石桥墩'
  // Recess one chipped arris in model space. Equal positions in adjoining
  // rounded faces get the same displacement, so the bevel stays watertight.
  const corners=stonework.getAttribute('position')
  for(let i=0;i<corners.count;i++){
    const x=corners.getX(i),y=corners.getY(i),z=corners.getZ(i)
    const chip=T.MathUtils.smoothstep(x+y+Math.abs(z),1.22,1.48)
    corners.setXYZ(i,x-.054*chip,y-.043*chip,z*(1-.093*chip))
  }
  const head=new T.LatheGeometry([
    [0,0],[.074,0],[.089,.011],[.091,.03],[.069,.037],[.059,.05],
    [.064,.065],[.050,.083],[.027,.103],[.017,.123],[0,.132],
  ].map(([x,y])=>new T.Vector2(x,y)),12)
  head.name='木作 · 铜包柱顶'
  const pin=new T.CylinderGeometry(.5,.5,1,8)
  pin.name='木作 · 钉头与穿销'
  pin.userData.noShadow=true
  head.userData.noShadow=true
  const umber=open?'#83503c':'#84563a', trim=open?'#b77954':'#b28860'
  const bronze=open?'#978774':'#57554b', gold=open?'#fece92':'#c29b61'
  const fasten=(a:T.Vector3,b:T.Vector3,h:number,w:number,color:string,shape:T.BufferGeometry=main)=>{
    const along=b.clone().sub(a),distance=along.length()
    along.normalize()
    const lateral=along.clone().cross(up)
    if(lateral.lengthSq()<.000001)lateral.copy(cross)
    lateral.normalize()
    const rise=lateral.clone().cross(along)
    const rotation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(along,rise,lateral))
    props.add(shape,wood,a.clone().lerp(b,.5),[distance,h,w],color,rotation)
  }
  const pitch=length/boards, thickness=open?.118:.143
  for(let i=0;i<boards;i++){
    const s=(i+.5)*pitch
    const a=path(i*pitch),b=path((i+1)*pitch)
    const boardY=(rng()-.5)*.005
    const drift=(rng()-.5)*.018
    const mid=path(s,-thickness*.5+boardY,drift)
    const color=new T.Color(open?'#995d40':'#ac865d').lerp(new T.Color('#777365'),.32*rng())
    color.multiplyScalar(.84+.31*rng())
    const along=b.clone().sub(a).normalize(), n=cross.clone().cross(along)
    const rot=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(cross,n,along.negate()))
    props.add(board,wood,mid,[width+rng()*.021,thickness,a.distanceTo(b)-.006-rng()*.004],color,rot)
    for(const side of [-1,1]){
      const q=path(s+(rng()-.5)*.018,.002+boardY,side*(band-.173))
      props.add(pin,metal,q,[.027,.008,.027],bronze)
      if(!open){
        q.addScaledVector(axis,.053)
        props.add(pin,metal,q,[.019,.007,.019],bronze)
      }
    }
  }
  // Pose the posts vertically even on a steep ramp. The girders use the
  // local deck slope. A pair of knee braces carries each short cross beam.
  for(let i=0;i<=bays;i++){
    const s=.105+span*i, pier=open || (i%2===1)
    const mid=path(s,-thickness-.13)
    fasten(mid.clone().addScaledVector(cross,-band-.16),mid.clone().addScaledVector(cross,band+.16),.169,.176,umber)
    for(const side of [-1,1]){
      const edge=side*band
      const base=path(s,0,edge)
      const place=(h:number,dx=0,lateral=0)=>path(s+dx,h,edge+lateral*side)
      const mount=(h:number,x:number,y:number,z:number,material:T.Material,col:string)=>
        props.add(block,material,place(h),[x,y,z],col,yaw)
      const under=bed(base.x,base.z)-base.y-.19
      const bottom=pier&&open?Math.min(-.25,under):-.361
      props.add(post,wood,place((bottom+high)*.5),[leg,high-bottom,leg],umber,yaw)
      mount(.025,leg*1.22,.092,leg*1.22,wood,trim)
      mount(.082,leg*1.14,.027,leg*1.14,metal,bronze)
      mount(high-.027,leg*1.08,.069,leg*1.08,metal,bronze)
      mount(high-.058,leg*1.10,.011,leg*1.10,metal,gold)
      mount(high+.021,leg*1.40,.046,leg*1.40,wood,trim)
      mount(high+.05,leg*1.43,.017,leg*1.43,metal,bronze)
      const scale=open?.73:.9
      props.add(head,metal,place(high+.056),[scale,scale,scale],gold,yaw)
      // Small through pins sit proud of the metal sleeve on both faces.
      for(const sign of [-1,1]){
        const p=place(high-.026,0,sign*leg*.55)
        props.add(props.ball,metal,p,[.024,.024,.024],gold)
      }
      if(pier&&!open) {
        const top=-.288
        const count=Math.max(1,Math.ceil((top-under)/.33))
        const lift=(top-under)/count
        for(let j=0;j<count;j++){
          const width=.42+.15*(1-j/count)
          const p=place(under+lift*(j+.5),.012*(rng()-.5),-.02)
          const angle=(rng()-.5)*.069+Math.PI*((j+i)%2)
          const skew=yaw.clone().multiply(new T.Quaternion().setFromAxisAngle(up,angle))
          const patina=new T.Color(j%2?'#939782':'#828b7e').lerp(new T.Color('#425039'),.68*(1-j/count)**1.8)
          props.add(stonework,stone,p,[width,lift,.91*width],patina,skew)
        }
        props.add(stonework,stone,place(top+.012),[.64,.148,.56],'#959986',yaw)
        for(const sign of [-1,1])fasten(place(-.588,.19*sign),place(-.256,.90*sign),.124,.132,umber)
      }
      if(i===bays)continue
      const edgeAt=(f:number,h:number)=>place(h,span*f)
      const end=(h:number)=>edgeAt(1,h)
      fasten(place(-thickness-.087),end(-thickness-.087),.23,.198,umber)
      fasten(place(.13),end(.13),.102,.099,umber)
      fasten(place(high-.133),end(high-.133),.104,.128,trim,rail)
      if(open)continue
      const lower=.176,upper=high-.177
      // Open lattice with a lozenge and a locking pin in the centre.
      for(const sign of [-1,1]) {
        for(const w of [.094,.16,.31]){
          const p=edgeAt(.5+w*sign,lower)
          const q=edgeAt(.5+w*sign,upper)
          const thick=w===.16?.056:.039
          props.add(post,wood,p.lerp(q,.5),[thick,upper-lower+.013,.054],w===.16?umber:trim,yaw)
        }
        const corner=(f:number,h:number)=>edgeAt(.5+f*sign,lower+(upper-lower)*h)
        fasten(corner(.16,.53),corner(.31,.53),.039,.048,umber)
        fasten(corner(.31,.53),corner(.48,.53),.039,.048,umber)
        fasten(corner(0,0),corner(.092,.50),.035,.046,trim)
        fasten(corner(.092,.50),corner(0,1),.035,.046,trim)
        fasten(corner(.31,.03),corner(.17,.51),.029,.043,trim)
      }
      for(const sign of [-1,1])
        props.add(pin,metal,place(-.224,span*.50,.103*sign),[.048,.018,.048],bronze,
          new T.Quaternion().setFromUnitVectors(up,cross))
    }
    if(i===bays)continue
    for(const r of [-.53,0,.53]){
      const depth=-thickness-.102
      fasten(path(s,depth,r*band),path(s+span,depth,r*band),.196,.15,umber)
    }
  }
}
