import * as T from 'three'

export type Pt = readonly [number, number, number]
import { seeded as random } from '../outdoor/noise'
export { random }
const tau=Math.PI*2
const up=new T.Vector3(0,1,0)

/** Bake bark, ridge tiles, leaf folds and branches into indexed surfaces.
 * Tint is stored per vertex, allowing a whole grove to use two draw calls. */
export class Sculpture{
  private positions:number[]=[]
  private colors:number[]=[]
  private texcoords:number[]=[]
  private indices:number[]=[]
  private seams:number[]=[]
  seam(a:number,b:number){ this.seams.push(a,b) }
  vertex(point:T.Vector3,tint:T.Color,u=0,v=0){
    const id=this.positions.length/3
    this.positions.push(point.x,point.y,point.z);this.colors.push(tint.r,tint.g,tint.b)
    this.texcoords.push(u,v);return id
  }
  face(a:number,b:number,c:number){this.indices.push(a,b,c)}
  quad(a:number,b:number,c:number,d:number){this.indices.push(a,b,c,a,c,d)}
  surface(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,tint:T.Color,span=1) {
    const i=this.vertex(a,tint,0,0),j=this.vertex(b,tint,span,0)
    const k=this.vertex(c,tint,span,1),l=this.vertex(d,tint,0,1);this.quad(i,j,k,l)
  }
  tube(path:readonly T.Vector3[],radii:readonly number[],color:string|T.Color,sides=8,bark=0){
    // Centripetal spans round the shoulder of a large limb. Preserve the
    // control rings themselves, so smaller shoots still join at the nodes.
    if(sides>=10 && bark>0 && path.length>2) {
      const spline=new T.CatmullRomCurve3([...path])
      const width:number[]=[]
      for(let i=0;i<radii.length;i++) {
        if(i)width.push((radii[i-1]!+radii[i]!)*.5)
        width.push(radii[i]!)
      }
      path=spline.getPoints((path.length-1)*2)
      radii=width
    }
    const tint=new T.Color(color),shade=new T.Color()
    let start=0,arc=0
    const side=new T.Vector3(),facing=new T.Vector3()
    const wrap=radii[0]!<.1?.33:Math.max(1,Math.round(radii[0]!*5.2))
    for(let i=0;i<path.length;i++){
      const centre=path[i]!,r=radii[i]!
      const d=path[Math.min(i+1,path.length-1)]!.clone().sub(path[Math.max(0,i-1)]!).normalize()
      // Parallel transport keeps the UV seam stable as a root turns from
      // upright to horizontal. Choosing a new perpendicular at each ring
      // would abruptly twist the branch by a quarter turn.
      if(i)side.addScaledVector(d,-side.dot(d))
      if(side.lengthSq()<1e-7)side.crossVectors(d,Math.abs(d.y)>.88?new T.Vector3(0,0,1):up)
      side.normalize()
      facing.crossVectors(d,side)
      if(i)arc+=path[i]!.distanceTo(path[i-1]!)
      for(let j=0;j<=sides;j++){
        const a=j/sides*tau
        const grain=.5+.5*Math.sin(7*a+.14*i+1.4*Math.sin(3*a+i*.08))
        const radius=r*(1+bark*(grain-.3)*.36+bark*Math.cos(a*5)*.15/(i+1))
        const v=centre.clone().addScaledVector(side,Math.cos(a)*radius).addScaledVector(facing,Math.sin(a)*radius)
        shade.copy(tint).multiplyScalar(1-bark*.28+grain*bark*.40)
        const n=this.vertex(v,shade,j/sides*wrap,arc*.48)
        if(!i&&!j)start=n
        if(j===sides)this.seam(n-sides,n)
        if(i&&j)this.quad(n-sides-2,n-sides-1,n,n-1)
      }
    }
    const end=start+(path.length-1)*(sides+1)
    const cap=this.vertex(path[path.length-1]!,tint.clone().multiplyScalar(1.12),.5,.5)
    for(let j=0;j<sides;j++)this.face(cap,end+j,end+j+1)
  }
  /** Tapered crossed strips for subpixel stems. Both woodland materials
   * are double sided. A second strip preserves an edge-on silhouette. */
  twig(a:T.Vector3,b:T.Vector3,base:number,end:number,tint:T.Color){
    const axis=b.clone().sub(a).normalize()
    const side=axis.clone().cross(Math.abs(axis.y)<.96?up:new T.Vector3(1,0,0)).normalize()
    for(const d of [side,side.clone().cross(axis)]){
      this.surface(a.clone().addScaledVector(d,-base),a.clone().addScaledVector(d,base),
        b.clone().addScaledVector(d,end),b.clone().addScaledVector(d,-end),tint,.17)
    }
  }
  blade(root:T.Vector3,tip:T.Vector3,width:number,tint:T.Color,turn=0){
    const dir=tip.clone().sub(root),side=new T.Vector3(-dir.z,0,dir.x)
    if(side.lengthSq()<.000001)side.set(1,0,0)
    side.normalize().applyAxisAngle(dir.clone().normalize(),turn).multiplyScalar(width)
    const mid=root.clone().lerp(tip,.56),spine=mid.clone();spine.y+=width*.29
    const i=this.vertex(root,tint.clone().multiplyScalar(.80),.5,0)
    const l=this.vertex(mid.clone().sub(side),tint,.02,.53),m=this.vertex(spine,tint.clone().multiplyScalar(1.09),.5,.55)
    const r=this.vertex(mid.clone().add(side),tint.clone().multiplyScalar(.91),.98,.53)
    const e=this.vertex(tip,tint.clone().multiplyScalar(1.12),.5,1)
    this.face(i,l,m);this.face(i,m,r);this.face(m,l,e);this.face(m,e,r)
  }
  /** A folded lamina. V=[2,3] identifies vascular tissue to the leaf
   * shader. Pinnae, petals and woody stems keep their own UV ranges. */
  leaf(start:T.Vector3,tip:T.Vector3,width:number,tint:T.Color,roll:number,steps=5) {
    const axis=tip.clone().sub(start).normalize()
    const side=new T.Vector3(-axis.z,0,axis.x)
    if(side.lengthSq()<1e-7)side.set(1,0,0)
    side.normalize().applyAxisAngle(axis,roll)
    const spine=side.clone().cross(axis)
    const shade=new T.Color()
    let old=-1
    for(let i=0;i<=steps;i++){
      const t=i/steps
      const arch=Math.sin(t*Math.PI)
      const w=width*(.008+arch**.79*(.82+.29*t))
      const mid=start.clone().lerp(tip,t).addScaledVector(spine,width*.43*arch)
        .addScaledVector(side,.14*width*Math.sin(t*4.1))
      const rim=mid.clone().addScaledVector(spine,-.29*w)
      shade.copy(tint).multiplyScalar(.53+.54*t)
      const n=this.vertex(rim.clone().addScaledVector(side,-w),shade,0,2+t)
      this.vertex(mid,shade.clone().multiplyScalar(1.16),.5,2+t)
      this.vertex(rim.clone().addScaledVector(side,w*(.93+.12*t)),shade.multiplyScalar(.91),1,2+t)
      if(i){this.quad(old,n,n+1,old+1);this.quad(old+1,n+1,n+2,old+2)}
      old=n
    }
  }
  bake(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.texcoords,2))
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    const normals=geo.getAttribute('normal')
    const n=new T.Vector3(), other=new T.Vector3()
    for(let i=0;i<this.seams.length;i+=2){
      const a=this.seams[i]!,b=this.seams[i+1]!
      n.fromBufferAttribute(normals,a).add(other.fromBufferAttribute(normals,b)).normalize()
      normals.setXYZ(a,n.x,n.y,n.z)
      normals.setXYZ(b,n.x,n.y,n.z)
    }
    geo.computeBoundingSphere()
    return geo
  }
}
