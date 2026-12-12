// Served by Vite to the desktop test only. This scene deliberately imports
// no model, course, UI, environment image or texture library.
import * as T from 'three'
import { createOutdoorStage, looks } from '../src/rendering/outdoor'

export function exerciseStage() {
  const renderer=new T.WebGLRenderer({antialias:true})
  renderer.setSize(480,240,false)
  renderer.toneMapping=T.LinearToneMapping
  renderer.toneMappingExposure=.77
  const scene=new T.Scene()
  const oldFog=new T.Fog(0x514554,3,12),oldBackground=new T.Color(0x123456)
  scene.background=oldBackground
  scene.fog=oldFog
  const centre=new T.Vector3(-325,43,97)
  const root=new T.Group()
  root.position.copy(centre)
  scene.add(root)
  const camera=new T.PerspectiveCamera(41,2,.05,50)
  camera.position.copy(centre).add(new T.Vector3(0,5,0))
  camera.up.set(0,0,-1)
  camera.lookAt(centre)
  const bounds=new T.Box3().setFromCenterAndSize(centre,new T.Vector3(10,4,8))
  const ground=new T.MeshStandardMaterial({color:0xb88655})
  const before=ground.onBeforeCompile,key=ground.customProgramCacheKey
  const bed=new T.Mesh(new T.PlaneGeometry(12,12).rotateX(-Math.PI/2),ground)
  bed.receiveShadow=true
  bed.position.y=-.53
  root.add(bed)
  const stage=createOutdoorStage(renderer,scene,camera,{bounds,groundLevel:centre.y,pollen:false})
  stage.surfaces.apply(ground,'soil')
  stage.resize(true)
  const gl=renderer.getContext()
  function sample(x:number) {
    const result=new Uint8Array(4)
    gl.readPixels(x,120,1,1,gl.RGBA,gl.UNSIGNED_BYTE,result)
    return Array.from(result.slice(0,3))
  }
  stage.render(0)
  const original=[sample(152),sample(330)]
  const plane=new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0,1,0),centre)
  const mesh=stage.addWater(new T.PlaneGeometry(2.55,2.4).rotateX(-Math.PI/2),{plane})
  mesh.position.x=-1.42
  root.add(mesh)
  stage.render(0)
  const withWater=[sample(152),sample(330)]
  const data=stage.getLook()
  data.sun[0]=1
  const copied=stage.getLook().sun[0]===looks.dawn.sun[0]
  stage.resize(false)
  stage.setLook(looks.sunset,1)
  stage.render(.5)
  const half=stage.getLook()
  const active=stage.transitioning
  stage.setLook(looks.rain,.7)
  stage.render(.7)
  const end=stage.getLook()
  stage.ripple(mesh.getWorldPosition(new T.Vector3()))
  stage.render(.23)
  const splash=sample(170)
  stage.dispose()
  stage.dispose()
  const restored=renderer.toneMapping===T.LinearToneMapping && renderer.toneMappingExposure===.77 &&
    scene.fog===oldFog && scene.background===oldBackground && scene.children.length===1 &&
    ground.onBeforeCompile===before && ground.customProgramCacheKey===key &&
    !renderer.shadowMap.enabled && !mesh.parent
  mesh.geometry.dispose()
  bed.geometry.dispose()
  ground.dispose()
  const error=gl.getError()
  renderer.dispose()
  return {original,withWater,active,copied,half,end,restored,error,splash}
}
