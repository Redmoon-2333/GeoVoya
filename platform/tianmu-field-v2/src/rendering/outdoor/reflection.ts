import * as T from 'three'

/**
 * A single reflection probe for one continuous water plane. The oblique
 * near plane clips the riverbed from the reflected view. Reproject from
 * the last reflected camera on skipped frames, never from the current camera.
 */
export function planarReflection(renderer:T.WebGLRenderer, scene:T.Scene,
  camera:T.PerspectiveCamera, water:T.Mesh, plane:T.Plane) {
  const reflected = new T.PerspectiveCamera()
  const target = new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
  target.texture.name='Outdoor • water reflection'
  const eye = new T.Vector3(), direction=new T.Vector3(), look=new T.Vector3(), up=new T.Vector3()
  const tmp = new T.Matrix4(), projected = new T.Matrix4()
  const clip = new T.Vector4(), corner = new T.Vector4()
  const localPlane = new T.Plane(), frustum = new T.Frustum()
  const size = new T.Vector2()
  const reflectedScene = {value:false}
  const lastProjection = new T.Matrix4()
  const lastEye = new T.Vector3(), lastDirection = new T.Vector3()
  // Omit sub-pixel set dressing and guide graphics only for the mirror pass.
  const omit: T.Object3D[] = []
  const hidden: T.Object3D[] = []
  let scan=true
  const projector = {value:projected}
  const mirror = {value:target.texture}
  let elapsed=0, valid=false, enabled=false
  // A long, meandering river easily intersects a frustum, even when its
  // visible stretch lies completely behind the camera. Test short strips.
  const tiles:T.Box3[] = []
  const point=new T.Vector3(),box=new T.Box3()
  function updateTiles() {
    tiles.length=0
    const positions=water.geometry.getAttribute('position')
    const indices=water.geometry.index
    const count=indices?.count??positions.count
    // Keep whole triangles together, including irregular indexed banks.
    for(let start=0;start<count;start+=2304){
      const tile=new T.Box3()
      for(let i=start;i<Math.min(count,start+2304);i++)
        tile.expandByPoint(point.fromBufferAttribute(positions,indices?indices.getX(i):i))
      tiles.push(tile.expandByScalar(.42))
    }
    water.geometry.computeBoundingSphere()
  }
  updateTiles()
  function resize(active:boolean) {
    renderer.getDrawingBufferSize(size)
    enabled=active
    const scale=Math.min(.43,720/size.x,440/size.y)
    const dim=(px:number)=>active?Math.max(1,Math.round(px*scale)):1
    target.setSize(dim(size.x),dim(size.y))
    valid=false
    reflectedScene.value=false
  }
  function render(dt:number) {
    reflectedScene.value=false
    if(!enabled || !water.visible)return
    elapsed+=dt
    camera.updateWorldMatrix(true,false)
    eye.setFromMatrixPosition(camera.matrixWorld)
    const height=plane.distanceToPoint(eye)
    if(height<=.025)return
    tmp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(tmp)
    water.updateWorldMatrix(true,false)
    if(!tiles.some(tile=>frustum.intersectsBox(box.copy(tile).applyMatrix4(water.matrixWorld))))return
    const moved=!tmp.equals(lastProjection)
    camera.getWorldDirection(direction)
    const cut=lastEye.distanceToSquared(eye)>.32 || direction.dot(lastDirection)<.996
    // Static views only need an occasional refresh for the moving canopy.
    // During motion, the ripples still animate every frame.
    if(valid && dt>0 && !cut && elapsed < (moved?1/30:.15)) { reflectedScene.value=true; return }
    lastProjection.copy(tmp)
    lastEye.copy(eye)
    lastDirection.copy(direction)
    eye.addScaledVector(plane.normal,-2*height)
    direction.reflect(plane.normal)
    up.setFromMatrixColumn(camera.matrixWorld,1).reflect(plane.normal)
    reflected.position.copy(eye)
    reflected.up.copy(up)
    reflected.lookAt(look.copy(eye).add(direction))
    reflected.updateMatrixWorld()
    reflected.layers.mask=camera.layers.mask
    reflected.near=camera.near
    reflected.far=camera.far
    reflected.projectionMatrix.copy(camera.projectionMatrix)
    projected.multiplyMatrices(camera.projectionMatrix,reflected.matrixWorldInverse)
    localPlane.copy(plane).applyMatrix4(reflected.matrixWorldInverse)
    clip.set(localPlane.normal.x,localPlane.normal.y,localPlane.normal.z,localPlane.constant+.018)
    corner.set(Math.sign(clip.x)||1,Math.sign(clip.y)||1,1,1).applyMatrix4(camera.projectionMatrixInverse)
    const span=clip.dot(corner)
    if(span<.0001){valid=false;return}
    clip.multiplyScalar(2/span)
    const proj=reflected.projectionMatrix.elements
    proj[2]=clip.x;proj[6]=clip.y;proj[10]=clip.z+1;proj[14]=clip.w
    reflected.projectionMatrixInverse.copy(reflected.projectionMatrix).invert()
    if(scan) {
      omit.length=0
      scene.traverse(obj=>{
        if (obj instanceof T.Points || obj.userData.omitFromMirror ||
          (obj instanceof T.Mesh && obj.geometry.userData.omitFromMirror)) omit.push(obj)
      })
      scan=false
    }
    const saved=renderer.getRenderTarget()
    for(const obj of omit) if(obj.visible) {obj.visible=false;hidden.push(obj)}
    water.visible=false
    try {
      renderer.setRenderTarget(target)
      renderer.render(scene,reflected)
    } finally {
      for(const obj of hidden)obj.visible=true
      hidden.length=0
      water.visible=true
      renderer.setRenderTarget(saved)
    }
    elapsed=0
    valid=reflectedScene.value=true
  }
  return { uniforms:{projector,mirror,reflectedScene},resize,render,
    invalidate(rescan=true){valid=false;if(rescan){scan=true;updateTiles()}},dispose(){target.dispose()} }
}
