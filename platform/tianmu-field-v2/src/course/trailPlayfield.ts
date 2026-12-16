import * as T from 'three'
import { ground, surfaceHeight } from './atlasTerrain'
import { trailSites } from './atlasCoordinates'
import { createTrailStage } from './trailStage'
import { createTrailTerrainFX } from './trailTerrainFX'
import type { TrailBeat } from './trailTypes'

export type WorldPoint = { x:number; y:number; visible:boolean }
export interface TrailControls {
  use: (ids:string[])=>void
  aim: (id:string | null)=>void
  carry: (id:string | null)=>void
  shutter: (progress:number)=>void
  points: (points:Record<string,WorldPoint>)=>void
}

// These markers occupy different depths in the clearing. They follow the terrain
// at each station; the camera travels in the same world coordinate system.
const slots = [
  [-2.45,-.25], [0,-.85], [2.35,.25], [-1.48,1.75], [1.57,1.65],
  [.98,-2.35], [-3.35,1.10], [3.20,-1.45],
] as const

export function createTrailPlayfield(scene:T.Scene, camera:T.PerspectiveCamera, canvas:HTMLCanvasElement,
    controls:TrailControls, redraw:()=>void, blockedAt?:(x:number,y:number)=>boolean) {
  const stage=createTrailStage(scene,redraw)
  const environment=createTrailTerrainFX(scene,redraw)
  const origin=new T.Vector3(), ray=new T.Raycaster(), pointer=new T.Vector2()
  const surveyCamera=new T.PerspectiveCamera(), right=new T.Vector3(), positions=new Map<string,T.Vector3>()
  const plane=new T.Plane(), planePoint=new T.Vector3(), normal=new T.Vector3()
  let active:TrailBeat|undefined
  let index=0, carry:string|null=null, aimed:string|null=null, held:string|null=null
  let holdTime=0, pointerId:number|null=null, dragged=false, pointerStart={x:0,y:0}
  let keyCarry:string|null=null, lastPoints='', dragPointer=false, grabHeight=0
  let time=0
  let walk=0
  let placed:{from:T.Vector3;to:T.Vector3;id:string;t:number}|undefined
  function aim(id:string|null) {
    if(id===aimed)return
    aimed=id; stage.focus(id);controls.aim(id);redraw()
  }
  function cancel() {
    if(carry)stage.drag(carry,null)
    carry=null;held=null;holdTime=0;pointerId=null;dragged=false;dragPointer=false
    controls.shutter(0)
    canvas.style.cursor='grab'
  }
  function setBeat(station:number, beat:TrailBeat) {
    cancel();aim(null);setCarry(null);active=beat;index=station;lastPoints='';walk=0;placed=undefined;positions.clear()
    const [x,z]=index===11?[2.50,7.2]:trailSites[index]!
    const approach=station===12?2.2:3.1
    origin.set(x,ground(x,z+approach),z+approach)
    const only=beat.objects.length===1
    const targets=beat.objects.map(o=>{
      const slot=slots[o.slot]??slots[1]
      let px=origin.x + (only?0:slot[0]), pz=origin.z+(only?0:slot[1]), scale=1
      if(o.kind==='ridge'){
        px=origin.x+(station===1?4:-3.1);pz=origin.z-17;scale=6
      }else if(o.id==='king' || o.id==='trunk-base'){
        px=origin.x+.93;pz=origin.z-2.15;scale=1.55
      }else if(o.id==='whole-tree'){
        pz=origin.z-2.3;scale=1.72
      }
      if(o.id==='basal-union'){px=x-.9;pz=z+2.05;scale=1.4}
      // Clear the next station's foreground cedar and keep the cloud above
      // the slope rather than on the lower end of the drain.
      if(o.id==='cloud'){px=origin.x;pz=origin.z-.9}
      if(o.id==='envelope')pz=origin.z+.38
      if(o.id==='neighbour'){px=origin.x-2.31;pz=origin.z-.97}
      if(station===2 && (o.slot===2 || o.slot===4)){px-=.63;pz+=.28;scale=.88}
      if(station===12){pz=origin.z+1.18+(o.slot===3?.68:o.slot===1?.14:0);if(o.slot===3)px=origin.x-2.23}const lift=station===0?(o.id==='wedge'?-.12:.025):.09
      const bed=station===0 || station===8 ? surfaceHeight(px,pz) : ground(px,pz)
      const position:[number,number,number]=[px,bed+lift,pz]
      positions.set(o.id,new T.Vector3(...position))
      return {id:o.id,label:o.label,kind:o.kind,variant:o.variant,position,scale}
    })
    stage.setStage({key:beat.id,origin,targets,effect:beat.effect})
    environment.setBeat(station,beat,positions)
    redraw()
  }
  function shot(eye:T.Vector3,look:T.Vector3,orbit:number) {
    const range=active?.objects.length===1?5.75:7.15
    let r=range*Math.max(1,1.53/Math.max(1.16,camera.aspect))
    look.set(origin.x,origin.y+1,origin.z)
    surveyCamera.copy(camera,false)
    for(let j=0;j<14;j++){
      const z=origin.z+Math.cos(orbit)*r, x=origin.x+Math.sin(orbit)*r
      eye.set(x,Math.max(ground(x,z)+3.0,origin.y+(active?.verb==='drag'?4.15:3.25)),z)
      surveyCamera.position.copy(eye);surveyCamera.lookAt(look);surveyCamera.updateMatrixWorld(true)
      const pts=active?.objects.map(o=>stage.project(o.id,surveyCamera)).filter(p=>p!==null)??[]
      if(!pts.length)break
      const left=Math.min(...pts.map(p=>p.x)), top=Math.min(...pts.map(p=>p.y))
      const width=Math.max(...pts.map(p=>p.x))-left, height=Math.max(...pts.map(p=>p.y))-top
      if(left>.12 && left+width<.88 && top>.24 && top+height<.77)break
      if(width>.73 || height>.50)r*=1.085
      const span=2*Math.tan(camera.fov*Math.PI/360)*r
      right.setFromMatrixColumn(surveyCamera.matrixWorld,0)
      look.addScaledVector(right,(left+width/2-.5)*span*camera.aspect*.69)
      look.y+=(.49-top-height/2)*span*.8
    }
    if(walk){
      const push=new T.Vector3().subVectors(look,eye);push.y=0;push.normalize()
      eye.addScaledVector(push,walk);eye.y=Math.max(ground(eye.x,eye.z)+2.4,eye.y-walk*.18)
    }
  }
  function hit(e:PointerEvent,ignore?:string) {
    const rect=canvas.getBoundingClientRect()
    pointer.set((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height)
    if(blockedAt?.((1+pointer.x)/2,(1-pointer.y)/2))return null
    ray.setFromCamera(pointer,camera)
    return stage.hit(ray,ignore)??null
  }
  function down(e:PointerEvent) {
    const id=hit(e)
    aim(id)
    pointerStart={x:e.clientX,y:e.clientY}
    if(!id)return false
    pointerId=e.pointerId
    if(active?.verb==='frame') {
      held=id;holdTime=0;controls.shutter(.01);redraw()
    } else if(active?.verb==='drag') {
      carry=id;dragPointer=true
      const point=stage.project(id,camera)
      if(point) {
        const dist=camera.position.distanceTo(origin)
        const v=new T.Vector3(point.x*2-1,1-point.y*2,0.5).unproject(camera)
        v.sub(camera.position).normalize().multiplyScalar(dist).add(camera.position)
        plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(normal),v)
        grabHeight=v.y
      }
      canvas.style.cursor='grabbing'
    }
    return true
  }
  function move(e:PointerEvent) {
    if(pointerId!==null && pointerId!==e.pointerId)return
    const d=Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)
    if(pointerId!==null && d>5)dragged=true
    const id=hit(e,carry && dragged?carry:undefined)
    if(carry&&dragged) {
      if(ray.ray.intersectPlane(plane,planePoint)) {
        planePoint.y=Math.max(ground(planePoint.x,planePoint.z)+.25,Math.min(grabHeight+2,planePoint.y))
        stage.drag(carry,planePoint)
      }
      aim(id);redraw();return
    }
    if(held && id!==held){held=null;controls.shutter(0)}
    aim(id);canvas.style.cursor=id?(active?.verb==='drag'?'grab':'crosshair'):'grab'
  }
  function up(e:PointerEvent) {
    if(pointerId!==e.pointerId)return
    const id=hit(e,carry && dragged?carry:undefined),source=carry,wasDragged=dragged
    const wasFrame=active?.verb==='frame'
    if(source)stage.drag(source,null)
    cancel()
    if(wasFrame)return
    if(active?.verb==='drag') {
      if(!wasDragged && id && source===id) transfer(id)
      else {
        setCarry(null)
        if(source && id && wasDragged && source!==id) controls.use([source,id])
      }
    } else if(!wasDragged && id) controls.use([id])
  }
  function setCarry(id:string|null) {
    keyCarry=id
    controls.carry(id)
  }
  // Both a two-tap transfer and a keyboard transfer commit the same ordered
  // pair as a physical drag. Picking something up is not a correct answer.
  function transfer(id:string) {
    const from=keyCarry
    if(!from){setCarry(id);return}
    setCarry(null)
    if(from!==id)controls.use([from,id])
  }
  function key(id:string, down:boolean) {
    if(!active)return
    if(!down){if(held){held=null;controls.shutter(0)}return}
    aim(id)
    if(active.verb==='frame'){held=id;holdTime=0;controls.shutter(.01);redraw();return}
    if(active.verb==='drag')transfer(id)
    else controls.use([id])
  }
  function update(dt:number) {
    time+=dt
    stage.update(dt,time,camera)
    environment.update(dt,time)
    if(placed){
      placed.t=Math.min(1,placed.t+dt*2.2)
      const t=placed.t*(2-placed.t)
      planePoint.lerpVectors(placed.from,placed.to,t);planePoint.y+=Math.sin(t*Math.PI)*.45
      stage.drag(placed.id,planePoint)
      if(placed.t<1)redraw()
    }
    if(!active)return
    if(held){
      holdTime+=dt
      const p=Math.min(1,holdTime/.60);controls.shutter(p)
      if(p>=1){const id=held;held=null;controls.shutter(0);controls.use([id])}
      else redraw()
    }
    if(dragPointer)redraw()
    const pts:Record<string,WorldPoint>={}
    for(const obj of active.objects){
      const p=stage.project(obj.id,camera)
      if(p)pts[obj.id]={x:Math.round(p.x*10000)/100,y:Math.round(p.y*10000)/100,visible:p.visible&&!blockedAt?.(p.x,p.y)}
    }
    const snapshot=JSON.stringify(pts)
    if(snapshot!==lastPoints){lastPoints=snapshot;controls.points(pts)}
  }
  function respond(id:string,correct:boolean){
    stage.respond(id,correct)
    environment.respond(id,correct)
    if(correct && active?.verb==='drag' && id===active.answer[1]){
      const source=active.answer[0]!,from=positions.get(source),to=positions.get(id)
      if(from && to)placed={id:source,from:from.clone().add(new T.Vector3(0,.75,0)),to:to.clone().add(new T.Vector3(0,source==='cloud'?2.05:.86,0)),t:0}
    }
  }
  return {setBeat,shot,down,move,up,cancel,key,aim,update,respond,project:(id:string)=>stage.project(id,camera),
    step(distance:number){walk=T.MathUtils.clamp(walk+distance,-1.25,1.73)},
    dispose(){cancel();environment.dispose();stage.dispose()}}
}
