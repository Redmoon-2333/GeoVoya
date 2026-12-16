import * as T from 'three'
import type { OutdoorStage } from '../outdoor'

export type Instance = {matrix:T.Matrix4; tint:T.Color}
export interface Detail {
  distant?: T.BufferGeometry
  /** Switch distance for a metre-wide specimen, in metres. */
  radius:number
  /** Only small ground cover may disappear at a distance. */
  limit?:number
}

export function instances(group:T.Group, geo:T.BufferGeometry, mat:T.Material, capacity:number) {
  const mesh=new T.InstancedMesh(geo,mat,capacity)
  mesh.name=geo.name || mat.name
  mesh.castShadow=!geo.userData.noShadow && capacity<280
  mesh.receiveShadow=true
  group.add(mesh)
  return mesh
}

type Update=(eye:T.Vector3, gain:number, view:T.Frustum)=>void

/** Bucket each individual specimen, not its whole tile. Both buffers have a
 * fixed capacity. No new geometries, instances or arrays during a walk. */
export function levels(group:T.Group, items:Instance[], geo:T.BufferGeometry, mat:T.Material, detail:Detail):Update {
  const near=instances(group,geo,mat,items.length)
  const far=detail.distant?instances(group,detail.distant,mat,items.length):undefined
  const bins=[near,far]
  const prev=new Int8Array(items.length).fill(-1)
  // Camera culling is only safe for tiny items ignored by the reflection,
  // shelter atlas AND light camera. Keep every off-screen blocker intact.
  const decoration=(g:T.BufferGeometry)=>!!g.userData.noShadow && !!g.userData.omitFromMirror
  const clip=decoration(geo)&&(!far||decoration(far.geometry))
  const bounds=new T.Sphere(),origin=new T.Vector3()
  const spans=items.map(({matrix})=>T.MathUtils.clamp(matrix.getMaxScaleOnAxis(),.60,1.78))
  for(const bin of bins){
    if(!bin)continue
    bin.count=0
    bin.visible=false
    bin.instanceMatrix.setUsage(T.DynamicDrawUsage)
    bin.setColorAt(0,items[0]!.tint)
    bin.instanceColor!.setUsage(T.DynamicDrawUsage)
  }
  return (eye,gain,view)=>{
    let changed=false
    for(let i=0;i<items.length;i++){
      const d2=origin.setFromMatrixPosition(items[i]!.matrix).distanceToSquared(eye)
      const old=prev[i]!
      const edge=detail.radius*spans[i]!*gain*(old===0?1.10:1)
      // The first view is an approach, just like returning from a far shot.
      const end=(detail.limit??Infinity)*gain*(old===0||old===1?1.08:1)
      let next=d2>end*end?2:far && d2>edge*edge?1:0
      if(clip && next!==2){
        const shape=bins[next]!.geometry
        if(!shape.boundingSphere)shape.computeBoundingSphere()
        bounds.copy(shape.boundingSphere!).applyMatrix4(items[i]!.matrix)
        // Pad for the distance and angle thresholds below and wind sway.
        bounds.radius+=.38+.037*Math.sqrt(d2)
        if(!view.intersectsSphere(bounds))next=2
      }
      if(old!==next){changed=true;prev[i]=next}
    }
    if(!changed)return
    near.count=0
    if(far)far.count=0
    for(let i=0;i<items.length;i++) {
      const mesh=bins[prev[i]!]
      if(!mesh)continue
      mesh.setMatrixAt(mesh.count,items[i]!.matrix)
      mesh.setColorAt(mesh.count++,items[i]!.tint)
    }
    for(const bin of bins){
      if(!bin)continue
      bin.visible=bin.count>0
      bin.instanceMatrix.needsUpdate=true
      bin.instanceColor!.needsUpdate=true
      bin.boundingSphere=null
      bin.boundingBox=null
    }
  }
}

/** The terrain may live under a translated, rotated or scaled map root. */
export function watchLevels(group:T.Group,stage:OutdoorStage,updates:Update[]){
  if(!updates.length)return
  const local=new T.Vector3(), last=new T.Vector3(Infinity,0,0)
  const direction=new T.Vector3(),priorDirection=new T.Vector3()
  const up=new T.Vector3(),priorUp=new T.Vector3()
  const view=new T.Frustum(),projection=new T.Matrix4()
  let prior=0,aspect=0,fov=0
  const detach=stage.onDetailUpdate((camera,school)=>{
    group.worldToLocal(camera.getWorldPosition(local))
    const gain=(school?.59:1)*T.MathUtils.clamp( .50/Math.tan(camera.fov*Math.PI/360),.8,1.7)
    // The same camera may be parented to a rotating rig or the map itself
    // may move. Compute the clip planes and gaze in the map's own space.
    projection.multiplyMatrices(camera.matrixWorldInverse,group.matrixWorld)
    const m=projection.elements
    direction.set(m[2],m[6],m[10]).normalize()
    up.set(m[1],m[5],m[9]).normalize()
    if(local.distanceToSquared(last)<.0625 && Math.abs(prior-gain)<.01 &&
      aspect===camera.aspect && fov===camera.fov && direction.dot(priorDirection)>.99977 && up.dot(priorUp)>.99977)return
    view.setFromProjectionMatrix(projection.premultiply(camera.projectionMatrix))
    priorDirection.copy(direction)
    priorUp.copy(up)
    aspect=camera.aspect
    fov=camera.fov
    last.copy(local)
    prior=gain
    for(const update of updates)update(local,gain,view)
  })
  group.addEventListener('removed',detach)
}
