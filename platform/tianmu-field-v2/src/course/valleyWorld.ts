import * as T from 'three'
import { filmAligned, filmViewport } from './valleyFilm'
import { createValleyWalker } from './valleyWalker'
import { buildValleyLandscape, valleyLightingArea } from './valleyLandscape'
import { canStand, deckY, neighbour, places, riverX, terrainY, walkHeight } from './valleyLayout'
import { kingMark as trunk, railMark as rail, photoEye, tracePoints as branch, type FieldPoint } from './fieldReference'
import { createFieldBird } from './atlasBird'
import { createOutdoorStage, looks } from '../rendering/outdoor'
import type { OutdoorLook } from '../rendering/outdoor'
import { valleySound } from './valleySound'

export type ValleyPose={x:number;z:number;yaw:number;pitch:number}
export type ValleyFilm={url:string;aligned:boolean;hint:string}
export type ValleyQuality='auto'|'cinema'|'school'
export const startPose:ValleyPose={x:0,z:25,yaw:0,pitch:0}
export function validPose(value:ValleyPose|undefined){
  return !!value && Number.isFinite(value.yaw)&&Number.isFinite(value.pitch)&&canStand(value.x,value.z)
}

export function createValleyWorld(canvas:HTMLCanvasElement,saved:ValleyPose|undefined,
  onMove:(pose:ValleyPose)=>void,initialQuality:ValleyQuality,initialLook:OutdoorLook=looks.dawn){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,1,.085,380)
  const walker=createValleyWalker(scene,camera,canvas,validPose(saved)?saved:startPose)
  const stage=createOutdoorStage(renderer,scene,camera,{
    ...valleyLightingArea(),actor:{root:walker.hiker,height:1.82,radius:.63},look:initialLook,
  })
  walker.hiker.traverse(node=>{
    if (node instanceof T.Mesh && node.material instanceof T.MeshStandardMaterial)
      stage.surfaces.apply(node.material,'fabric')
  })
  const land=buildValleyLandscape(scene,stage)
  const bird=createFieldBird({ directionalFlight: true });scene.add(bird.group);bird.group.userData.outdoorDynamic=true;bird.group.scale.setScalar(.48)
  bird.moveTo(1.2,terrainY(1.2,24.7)+1.20,24.7,true)
  if(validPose(saved))walker.setPose(saved!)
  let quality=initialQuality,poor=false,disposed=false,paused=false,photographing=false,frame=0,previous=0,reports=0,time=0
  let perfTime=0,perfFrames=0,birdStation='gate',muted=false
  const audio=valleySound()
  const refCam = new T.PerspectiveCamera()
  const aim = new T.Vector3(), post = new T.Vector3(), ideal = new T.Vector3()
  const [vx,,vz]=photoEye
  const fieldPoint=([x,h,z]:FieldPoint)=>new T.Vector3(x,terrainY(x,z)+h,z)
  const referenceEye=fieldPoint(photoEye), kingMark=fieldPoint(trunk), railMark=fieldPoint(rail)
  // Sight along the actual living branch from its tip back to the second trunk.
  const [nx,nz]=neighbour,ny=terrainY(nx,nz)
  const tracePoints=branch.map(fieldPoint)
  const traceCurve=new T.CatmullRomCurve3(tracePoints)
  const traceSamples=traceCurve.getPoints(48)
  const lineGeometry=new T.TubeGeometry(traceCurve,48,.011,6,false)
  const line=new T.Mesh(lineGeometry,new T.MeshBasicMaterial({color:'#ffdf85',transparent:true,depthTest:false,depthWrite:false}))
  scene.add(line);line.visible=false;line.renderOrder=20;line.userData.omitFromMirror=true
  const glance=new T.PerspectiveCamera(),eyeAt=new T.Vector3()
  const glanceTarget=new T.Vector3(),tip=new T.Vector3(),base=new T.Vector3(),projectedTrace=new T.Vector3()
  let traceZoom=1
  function aimTrace(){
    // Centre the *angles* to the two ends, not the midpoint in world
    // coordinates. Near the second trunk its base is much closer than its tip.
    tip.subVectors(tracePoints[0]!,eyeAt).normalize()
    base.subVectors(tracePoints[tracePoints.length-1]!,eyeAt).normalize()
    glanceTarget.addVectors(tip,base).normalize()
    glanceTarget.y-=.046
    glanceTarget.add(eyeAt)
    glance.position.copy(eyeAt);glance.lookAt(glanceTarget)
    glance.fov=camera.fov;glance.aspect=camera.aspect
    glance.updateProjectionMatrix();glance.updateMatrixWorld()
    let limit=1
    for(const p of traceSamples){
      projectedTrace.copy(p).project(glance)
      const {x,y}=projectedTrace
      // Reserve space above the dialogue and below the status bar.
      limit=Math.min(limit,.83/Math.abs(x),(y<0?(camera.aspect>1.36?.27:.34):.69)/Math.abs(y))
    }
    traceZoom=limit
  }
  function traceInView(){
    return traceSamples.every(p=>{
      const {x,y,z}=projectedTrace.copy(p).project(camera)
      return Math.abs(x)<.875 && y>-.38 && y<.74 && Math.abs(z)<1
    })
  }
  let examining=false,glanceAmount=0,traceAge=0,onTraced:(()=>void)|undefined
  function frameLens(){
    camera.zoom=photographing?filmViewport(camera.aspect).zoom:T.MathUtils.lerp(1,traceZoom,glanceAmount)
    camera.updateProjectionMatrix()
  }
  function resize(){
    const rect=canvas.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.max(1,rect.height)
    const eco=quality==='school'||poor||!stage.supported
    const cinema = quality === 'cinema'
    const maxW = eco ? 1280 : cinema ? 2560 : 1728
    const maxH = eco ? 720 : cinema ? 1440 : 1080
    const ratio = Math.min(window.devicePixelRatio || 1, eco ? 1 : cinema ? 1.7 : 1.25, maxW/w, maxH/h)
    // Change resolution once. setPixelRatio followed by setSize reallocates
    // and clears the drawing buffer twice when auto quality drops.
    renderer.setDrawingBufferSize(w,h,ratio)
    camera.aspect = w / h
    frameLens()
    stage.resize(eco)
    canvas.dataset.profile = eco ? 'school' : quality
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
  let last=walker.getPose()
  function draw(ts:number){
    if(disposed)return
    frame=requestAnimationFrame(draw)
    if(document.hidden){previous=0;return}
    const delta=previous?(ts-previous)*.001:1/60
    const still=paused && !examining && glanceAmount===0 && !stage.transitioning
    if((still || !stage.enhanced) && previous && delta<(still?.1:.032))return
    previous=ts;const dt=Math.min(.08,delta);time+=dt
    walker.update(paused?0:dt);bird.tick(dt)
    bird.group.visible = !photographing && !examining
    const pose=walker.getPose(),d=Math.hypot(pose.x-last.x,pose.z-last.z)
    if(examining||glanceAmount>0){
      glanceAmount=T.MathUtils.damp(glanceAmount,examining?1:0,7,dt)
      if(!examining && glanceAmount<.004)glanceAmount=0
      eyeAt.set(pose.x,terrainY(pose.x,pose.z)+1.57,pose.z)
      if(examining)aimTrace()
      frameLens()
      camera.position.lerp(eyeAt,glanceAmount);camera.quaternion.slerp(glance.quaternion,glanceAmount);camera.updateMatrixWorld()
      if(examining){
        traceAge+=dt;const progress=T.MathUtils.clamp((traceAge-.3)/1.05,0,1)
        line.visible=progress>0;lineGeometry.setDrawRange(0,Math.ceil(progress*48)*36)
        if(progress===1 && onTraced && traceInView()){const done=onTraced;onTraced=undefined;done()}
      }
    }
    if(!paused)audio.update(pose.x,pose.z,d)
    last=pose;reports+=dt
    if(reports>=.07){reports=0;onMove(pose)}
    stage.render(dt)
    if(quality==='auto'&&stage.enhanced&&!paused&&!stage.transitioning&&time>2){
      perfTime+=Math.min(delta,.20);perfFrames++
      if(perfFrames>=45){if(perfTime/perfFrames>.042){poor=true;resize()}perfFrames=0;perfTime=0}
    }
  }
  let releaseLoading: () => void, shaderPoll: number | undefined
  const ready = new Promise<void>(resolve => {
    releaseLoading = resolve
    land.ready.then(()=>{
      // Queue scene shaders together instead of synchronously waiting on
      // each first draw. No extra loop on drivers without parallel linking.
      if(disposed || frame)return
      const gl=renderer.getContext()
      const ext=gl.getExtension('KHR_parallel_shader_compile')
      if(!ext)return resolve()
      stage.prepare()
      // Poll only while the world is alive. Unlike an uncancellable compileAsync
      // loop, teardown cannot leave a callback polling released materials.
      const poll=()=>{
        if(disposed || frame || gl.isContextLost())return resolve()
        const waiting=renderer.info.programs?.some(p=>p.program &&
          !gl.getProgramParameter(p.program as WebGLProgram,ext.COMPLETION_STATUS_KHR))
        if(!waiting)return resolve()
        shaderPoll=window.setTimeout(poll,16)
      }
      poll()
    }).catch(error=>{
      console.warn('Valley preload incomplete; continuing with the regular draw path.',error)
      resolve()
    })
  })
  // A slow HDR fetch must not block exploration. Late material maps still replace the base colours.
  const fallback = window.setTimeout(() => releaseLoading(), 5500)
  ready.then(() => {
    clearTimeout(fallback)
    clearTimeout(shaderPoll)
    if (!disposed) frame=requestAnimationFrame(draw)
  })
  const projected=new T.Vector3()
  function projectGuide(x:number,z:number){
    const hidden={visible:false,x:0,y:0}
    if(disposed || paused || photographing || examining || !canStand(x,z))return hidden
    // The walkable goal is beside the mailbox. Point at the actual envelope
    // when in reach, not the ground where the photographer is standing.
    const atBox=x===places.gate[0] && z===places.gate[1] &&
      Math.hypot(walker.hiker.position.x-x,walker.hiker.position.z-z)<4
    if(atBox)projected.set(1.2,terrainY(1.2,24.7)+1.06,24.96)
    else projected.set(x,walkHeight(x,z)+2.43,z)
    projected.project(camera)
    if(!(projected.z>=-1 && projected.z<1 && Math.abs(projected.x)<=1 && Math.abs(projected.y)<=1))return hidden
    return {visible:true,x:(1+projected.x)*50,y:(1-projected.y)*50}
  }
  function assess(){
    const p=walker.getPose(),distance=Math.hypot(p.x-vx,p.z-vz)
    if(distance>3.65)return '这张保留作试拍。沿着石栏外侧寻找岩台，让右端栏柱和树干同时入镜。'
    refCam.copy(camera,false)
    refCam.position.copy(referenceEye)
    refCam.lookAt(kingMark)
    refCam.updateMatrixWorld(true)
    aim.copy(kingMark).project(camera)
    post.copy(railMark).project(camera)
    ideal.copy(railMark).project(refCam)
    const alignment=filmAligned(camera.aspect,aim,post,ideal)
    if(alignment==='trunk')
      return '机位接近了。转动镜头，让围栏里的枯干落在取景框中央。'
    if(alignment==='post')
      return '树干对上了。试着在围栏外横移半步，把右侧立柱也放回旧照里的位置。'
    return ''
  }
  function expose():ValleyFilm|undefined{
    if(!photographing||disposed)return
    const output=document.createElement('canvas');output.width=720;output.height=480
    const ctx=output.getContext('2d');if(!ctx)return
    // A rapid F then Space can arrive before the first-person transition
    // and ResizeObserver. Do not save the preceding chase-camera frame.
    if(Math.abs(canvas.clientWidth/Math.max(1,canvas.clientHeight)-camera.aspect)>.005)resize()
    walker.snapCamera()
    bird.group.visible=false
    stage.render()
    const w=canvas.width,h=canvas.height,cropH=h*filmViewport(w/h).height,cropW=cropH*1.5
    ctx.drawImage(canvas,(w-cropW)/2,(h-cropH)/2,cropW,cropH,0,0,720,480)
    const hint=assess()
    return {url:output.toDataURL('image/webp',.76),aligned:!hint,hint:hint||'栏柱、主干和拍摄方向对上了。这是你留下的复拍底片。'}
  }
  // Each arrival corresponds to an actual perch, including the marker on the east bridge post.
  function cue(id: 'gate' | 'fork' | 'rear' | 'view') {
    if (birdStation === id) return
    birdStation = id
    const bridgePost = riverX(4) + 3.45
    const perches = {
      gate: [1.2, terrainY(1.2,24.7) + 1.20, 24.7],
      fork: [bridgePost, deckY(bridgePost,4) + 1.56, 5.39],
      rear: [nx + .76, ny + 3.66, nz + .32],
      // Compensate the foot-pad pivot, not the independent photo target.
      // Neutral toe centre is +.088 local Z at a resting yaw of -.55.
      view: [railMark.x+.088*Math.sin(.55)*bird.group.scale.x,
        railMark.y-(.44-.227-.018+.003)*bird.group.scale.y,
        railMark.z-.088*Math.cos(.55)*bird.group.scale.z],
    } as const
    const [x,y,z] = perches[id]
    bird.moveTo(x,y,z,time===0)
  }
  function silence(){audio.enable(!document.hidden&&!paused&&!muted)}
  document.addEventListener('visibilitychange',silence)
  return {ready,expose,cue,projectGuide,supportsFine:stage.supported,getPose:walker.getPose,setStick:walker.setStick,aligned:()=>photographing && !assess(),
    inspectBranch(done:()=>void){examining=true;traceAge=0;onTraced=done;walker.setPhoto(true)},
    leaveBranch(){if(examining){examining=false;line.visible=false;onTraced=undefined;walker.setPhoto(photographing)}},
    setEnabled(on:boolean){paused=!on;walker.setEnabled(on);silence()},
    setPhoto(on:boolean){photographing=on;frameLens();walker.setPhoto(on)},
    setSound(on:boolean){muted=!on;silence()},
    setLook(look:OutdoorLook){stage.setLook(look,stage.enhanced ? .85 : 0)},
    setQuality(q:ValleyQuality){quality=q;poor=false;perfFrames=0;perfTime=0;resize()},
    dispose(){
      if(disposed)return
      disposed=true;releaseLoading();cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',silence)
      audio.dispose();land.dispose();stage.dispose();walker.dispose();lineGeometry.dispose();line.material.dispose()
      const mats=new Set<T.Material>(),geos=new Set<T.BufferGeometry>()
      bird.group.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m)}})
      mats.forEach(m=>m.dispose());geos.forEach(g=>g.dispose());scene.clear();renderer.dispose()
    }}
}
