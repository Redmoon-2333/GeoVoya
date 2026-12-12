import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createOutdoorStage, type OutdoorLook } from '../rendering/outdoor'
import { buildValleyLandscape, valleyLightingArea } from '../course/valleyLandscape'
import { buildPond, offset, pondArea } from './pond'

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
export const maps={
  pond:{label:'松影潭',origin:offset,area:pondArea,build:buildPond,shots:[
    {title:'湖心亭',eye:v(1.32,1.74,8.47),focus:v(-.57,1.81,-4.36),lens:55},
    {title:'水面倒影',eye:v(-5.41,.57,5.28),focus:v(-1.19,1.42,-3.96),lens:57},
    {title:'檐下灯影',eye:v(2.52,2.13,-.73),focus:v(-.28,2.5,-3.91),lens:48},
  ]},
  valley:{label:'杉林溪谷',origin:v(0,0,0),area:valleyLightingArea,build:buildValleyLandscape,shots:[
    {title:'林荫道',eye:v(.5,2.75,18.15),focus:v(-1.42,2.33,5),lens:51},
    {title:'溪石水线',eye:v(-3.85,1.05,10.62),focus:v(-4.12,1.17,4),lens:55},
    {title:'山间茶舍',eye:v(5.21,2.59,12.73),focus:v(11.24,3.23,7.34),lens:50},
  ]},
}
export type MapName=keyof typeof maps

export function createStudio(canvas:HTMLCanvasElement, label:(enhanced:boolean)=>void) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  const supported=renderer.extensions.has('EXT_color_buffer_float')
  const camera=new T.PerspectiveCamera(46,1,.052,310)
  const orbit=new OrbitControls(camera,canvas)
  orbit.enableDamping=true
  orbit.dampingFactor=.085
  orbit.enablePan=false
  orbit.minPolarAngle=.086
  orbit.rotateSpeed=.53
  orbit.zoomSpeed=.68
  let school=false,previous=0,frame=0,closed=false
  let current:ReturnType<typeof open> | undefined

  function open(name:MapName,look:OutdoorLook) {
    const map=maps[name]
    const scene=new T.Scene()
    const stage=createOutdoorStage(renderer,scene,camera,{...map.area(),look})
    const land=map.build(scene,stage)
    return {name,stage,land,scene,dispose(){land.dispose();stage.dispose()}}
  }
  function size() {
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
    renderer.setPixelRatio(Math.min(devicePixelRatio,school?1:1.5,(school?1280:2560)/w,(school?720:1440)/h))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    current?.stage.resize(school)
    label(current?.stage.enhanced??false)
  }
  function shot(index:number) {
    if(!current)return
    const map=maps[current.name], pose=map.shots[index]!
    orbit.enableDamping=false
    orbit.update()
    orbit.enableDamping=true
    const distance=pose.eye.distanceTo(pose.focus)
    orbit.minDistance=Math.min(distance*.62,3.4)
    orbit.maxDistance=Math.max(7,distance*1.45)
    orbit.maxPolarAngle=Math.PI/2+Math.max(0,Math.atan((pose.focus.y-.21)/orbit.maxDistance))
    if(pose.eye.y<pose.focus.y)
      orbit.maxPolarAngle=Math.max(orbit.maxPolarAngle,Math.PI/2+Math.asin((pose.focus.y-pose.eye.y)/distance))
    orbit.target.copy(map.origin).add(pose.focus)
    camera.position.copy(map.origin).add(pose.eye)
    camera.fov=pose.lens
    camera.updateProjectionMatrix()
    orbit.update()
  }
  function draw(t:number) {
    if(closed)return
    frame=requestAnimationFrame(draw)
    if(!current || document.hidden){previous=0;return}
    if(school && previous && t-previous<32)return
    const dt=previous?Math.min(.08,(t-previous)*.001):1/60
    previous=t
    orbit.update()
    const waterline=maps[current.name].origin.y+.16
    if(camera.position.y<waterline){
      camera.position.y=waterline
      camera.lookAt(orbit.target)
    }
    current.stage.render(dt)
  }
  const press=new T.Vector2()
  function down(e:PointerEvent){ press.set(e.clientX,e.clientY) }
  function tap(e:PointerEvent) {
    if(!current||e.button!==0||press.distanceTo(new T.Vector2(e.clientX,e.clientY))>4)return
    const water=current.stage.waterMesh
    if(!water)return
    const r=canvas.getBoundingClientRect(),ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera)
    const hit=ray.intersectObject(water,false)[0]
    if(!hit)return
    ray.far=hit.distance-.015
    const solids:T.Mesh[]=[]
    current.scene.traverseVisible(m=>{
      if(m instanceof T.Mesh && m!==water && m.material.depthWrite && m.material.colorWrite &&
        !m.material.alphaTest && !m.geometry.userData.omitFromMirror)solids.push(m)
    })
    if(!ray.intersectObjects(solids,false).length)current.stage.ripple(hit.point,1.24)
  }
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointerup',tap)
  const observer=new ResizeObserver(size)
  observer.observe(canvas)
  frame=requestAnimationFrame(draw)
  return {
    async mount(name:MapName,look:OutdoorLook,index:number){
      current?.dispose()
      current=open(name,look)
      const loaded=current
      shot(index)
      size()
      await loaded.land.ready
      if(loaded!==current||closed)return false
      loaded.stage.invalidate()
      loaded.stage.render(0)
      return true
    },
    shot,
    apply(look:OutdoorLook){current?.stage.setLook(look)},
    economy(value:boolean){school=value||!supported;size()},
    capture(callback:BlobCallback){
      current?.stage.render(0)
      canvas.toBlob(callback,'image/png')
    },
    dispose(){
      closed=true
      cancelAnimationFrame(frame)
      observer.disconnect()
      canvas.removeEventListener('pointerdown',down)
      canvas.removeEventListener('pointerup',tap)
      orbit.dispose()
      current?.dispose()
      current=undefined
      renderer.dispose()
    },
  }
}
