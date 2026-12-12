import * as T from 'three'
import { createValleyWalker } from './valleyWalker'
import { buildValleyLandscape, valleyLightingArea } from './valleyLandscape'
import { canStand, deckY, neighbour, places, riverX, terrainY } from './valleyLayout'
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
  const [kx,kz]=places.king,[vx,vz]=places.view
  const referenceEye = new T.Vector3(vx,terrainY(vx,vz)+1.58,vz)
  const kingMark=new T.Vector3(kx-.265,terrainY(kx,kz)+3.3,kz+.36)
  const railMark=new T.Vector3(-11.2,terrainY(-11.2,-10.45)+.94,-10.45)
  // Sight along the actual living branch from its tip back to the second trunk.
  const [nx,nz]=neighbour,ny=terrainY(nx,nz)
  const tracePoints=[[3.04,5.28,1.29],[2.42,5.16,1.16],[1.52,4.52,.73],[.75,3.68,.32],[.05,3.1,0]]
    .map(([x,y,z])=>new T.Vector3(nx+x!,ny+y!+.04,nz+z!-.15))
  const lineGeometry=new T.TubeGeometry(new T.CatmullRomCurve3(tracePoints),48,.011,6,false)
  const line=new T.Mesh(lineGeometry,new T.MeshBasicMaterial({color:'#ffdf85',transparent:true,depthTest:false,depthWrite:false}))
  scene.add(line);line.visible=false;line.renderOrder=20;line.userData.omitFromMirror=true
  const glance=new T.PerspectiveCamera(),eyeAt=new T.Vector3()
  const glanceTarget=new T.Vector3(nx+1.14,ny+3.91,nz+.58)
  let examining=false,glanceAmount=0,traceAge=0,onTraced:(()=>void)|undefined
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
    camera.updateProjectionMatrix()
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
      glance.position.copy(eyeAt);glance.lookAt(glanceTarget)
      camera.position.lerp(eyeAt,glanceAmount);camera.quaternion.slerp(glance.quaternion,glanceAmount);camera.updateMatrixWorld()
      if(examining){
        traceAge+=dt;const progress=T.MathUtils.clamp((traceAge-.3)/1.05,0,1)
        line.visible=progress>0;lineGeometry.setDrawRange(0,Math.ceil(progress*48)*36)
        if(progress===1 && onTraced){const done=onTraced;onTraced=undefined;done()}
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
  let releaseLoading: () => void
  const ready = new Promise<void>(resolve => {
    releaseLoading = resolve
    land.ready.then(resolve)
  })
  // A slow HDR fetch must not block exploration. Late material maps still replace the base colours.
  const fallback = window.setTimeout(() => releaseLoading(), 5500)
  ready.then(() => {
    clearTimeout(fallback)
    if (!disposed) frame=requestAnimationFrame(draw)
  })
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
    if(aim.z<0 || aim.z>=1 || Math.abs(aim.x)>.25 || Math.abs(aim.y)>.34)
      return '机位接近了。转动镜头，让围栏里的老树分叉落在取景框中央。'
    if(post.z<0 || post.z>=1 || Math.hypot((post.x-aim.x)-ideal.x,(post.y-aim.y)-ideal.y)>.37)
      return '树干对上了。试着在围栏外横移半步，把右侧立柱也放回旧照里的位置。'
    return ''
  }
  function expose():ValleyFilm|undefined{
    if(!photographing||disposed)return
    const output=document.createElement('canvas');output.width=720;output.height=480
    const ctx=output.getContext('2d');if(!ctx)return
    stage.render()
    const w=canvas.width,h=canvas.height,cropH=Math.min(h*.82,w*.85/1.5),cropW=cropH*1.5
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
      view: [-11.2, terrainY(-11.2,-10.45) + .94, -10.45],
    } as const
    const [x,y,z] = perches[id]
    bird.moveTo(x,y,z,time===0)
  }
  function silence(){audio.enable(!document.hidden&&!paused&&!muted)}
  document.addEventListener('visibilitychange',silence)
  return {ready,expose,cue,supportsFine:stage.supported,getPose:walker.getPose,aligned:()=>photographing && !assess(),
    inspectBranch(done:()=>void){examining=true;traceAge=0;onTraced=done;walker.setPhoto(true)},
    leaveBranch(){if(examining){examining=false;line.visible=false;onTraced=undefined;walker.setPhoto(photographing)}},
    setEnabled(on:boolean){paused=!on;walker.setEnabled(on);silence()},
    setPhoto(on:boolean){photographing=on;walker.setPhoto(on)},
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
