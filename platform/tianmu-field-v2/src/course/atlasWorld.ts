import * as T from 'three'
import { buildValley, ground, seedRandom } from './atlasTerrain'
import { buildLandmarks } from './atlasLandmarks'
import { trailSites } from './atlasCoordinates'
import { createFieldBird } from './trailBird'
import { createTrailPlayfield, type TrailControls } from './trailPlayfield'
import type { TrailBeat } from './trailTypes'
import { createTrailPhoto } from './trailPhoto'

type AtlasAnchor = { x: number; y: number; visible: boolean }

function skyDome() {
  const material = new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{
      zenith:{value:new T.Color('#648d9b')}, horizon:{value:new T.Color('#e9cfac')},
      halo:{value:new T.Color('#ffdfa3')}, air:{value:new T.Color('#dce1d3')},
    },
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`varying vec3 dir;uniform vec3 zenith,horizon,halo,air;
      float hash(vec2 i){return fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
      void main(){
        vec3 ray=normalize(dir),solar=normalize(vec3(.22,.204,-1.));
        float rise=max(0.,ray.y), sun=clamp(dot(ray,solar),0.,1.);
        vec3 base=mix(horizon,zenith,smoothstep(-.04,.60,rise));
        base=mix(base,air,.22*(1.-smoothstep(.04,.37,rise)));
        base=mix(base,halo,pow(sun,24.)*.62);
        vec2 plane=ray.xz/max(.045,ray.y+.10);
        float cloud=noise(plane*vec2(2.,7.))*.53+noise(plane*vec2(4.,16.))*.28+noise(plane*vec2(11.,27.))*.19;
        float vapour=smoothstep(.51,.86,cloud)*smoothstep(.005,.17,rise);
        base=mix(base,mix(air,halo,pow(sun,12.)),vapour*.34);
        base+=halo*(.16*pow(sun,110.)+.28*pow(sun,420.)+.55*smoothstep(.99967,.99991,sun));
        gl_FragColor=vec4(base,1.);
        #include <colorspace_fragment>
      }`,
  })
  const sky = new T.Mesh(new T.SphereGeometry(415,48,26),material)
  sky.renderOrder=-10
  return sky
}

function cloudBanks(scene:T.Scene) {
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96
  const ctx=canvas.getContext('2d')!
  const rnd=seedRandom(2819)
  for(let i=0;i<210;i++){
    const x=14+rnd()*228,y=56+Math.sin(x*.031)*7+(rnd()-.5)*21
    const r=7+rnd()*18
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(255,255,255,0)')
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  const tex=new T.CanvasTexture(canvas)
  const banks=[
    [-62,13,-58,68,8],[-24,10,-59,42,7],[-15,8,-35,30,4],
    [31,17,-49,40,7],[58,20,-73,56,8],[61,10,-56,48,4],[-34,8,-17,22,3],
    [-50,14,-39,41,5],[1,11,-57,38,5],[-32,9,-75,41,4],
  ] as const
  for(const [x,y,z,w,h]of banks) {
    const m=new T.SpriteMaterial({map:tex,color:'#ecdfc5',transparent:true,opacity:.53,depthWrite:false,fog:true})
    const sprite=new T.Sprite(m);sprite.position.set(x,y,z);sprite.scale.set(w,h,1)
    scene.add(sprite)
  }
}

function paintedHorizon(scene:T.Scene,invalidate:()=>void) {
  // A curved distant matte matches the opening photograph while retaining
  // perspective and parallax in the actual mountains, forest and stream.
  const p:number[]=[],uv:number[]=[],idx:number[]=[]
  const distance=158
  for(let i=0;i<=100;i++){
    const u=i/100,a=(u-.5)*2.9
    const x=distance*Math.sin(a),z=-distance*Math.cos(a)
    p.push(x,-22,z,x,56,z);uv.push(u,.17,u,1)
    if(i){const n=i*2;idx.push(n-2,n,n+1,n-2,n+1,n-1)}
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx)
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{painting:{value:null},ready:{value:0}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;uniform sampler2D painting;uniform float ready;
      void main(){
        vec3 col=texture2D(painting,coord).rgb;
        col=mix(col,vec3(.32,.44,.42),.10);
        float feather=smoothstep(.0,.12,coord.x)*(1.-smoothstep(.88,1.,coord.x))*(1.-smoothstep(.92,1.,coord.y));
        gl_FragColor=vec4(col,ready*feather);
        #include <colorspace_fragment>
      }`,
  })
  let released=false
  mat.addEventListener('dispose',()=>{released=true;mat.uniforms.painting!.value?.dispose()})
  new T.TextureLoader().load(import.meta.env.BASE_URL+'story/tianmu-dawn.webp',tex=>{
    if(released){tex.dispose();return}
    tex.colorSpace=T.SRGBColorSpace;mat.uniforms.painting!.value=tex;mat.uniforms.ready!.value=1;invalidate()
  })
  const backdrop=new T.Mesh(geo,mat);backdrop.renderOrder=-8;scene.add(backdrop)
}

const objectHeights = [4.1,1,3.3,5.5,4.1,1,2.3,1.4,5.6,5.5,5.2,5.5,4.1]

export function createAtlasWorld(canvas: HTMLCanvasElement, onAnchor: (point:AtlasAnchor)=>void, onInspect:()=>void,onGuide?:()=>void, controls?:TrailControls) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.42))
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.09
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  const scene=new T.Scene()
  scene.background=new T.Color('#c3cabb')
  scene.fog=new T.FogExp2('#aebdb0',.0088)
  scene.add(skyDome())
  scene.add(new T.HemisphereLight('#c8e5eb','#79705b',1.22))
  const sun=new T.DirectionalLight('#ffdb9e',2.23)
  sun.position.set(-40,42,-25);sun.target.position.set(5,4,-4)
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536)
  Object.assign(sun.shadow.camera,{left:-32,right:32,bottom:-31,top:31,near:5,far:130})
  sun.shadow.normalBias=.055;sun.shadow.bias=-.0007
  scene.add(sun,sun.target)
  const refreshShadows=()=>{renderer.shadowMap.needsUpdate=true;schedule()}
  const water=buildValley(scene,trailSites,refreshShadows,!!controls)
  const landmarks=buildLandmarks(scene,refreshShadows,!!controls)
  for(const landmark of landmarks)landmark.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true})
  cloudBanks(scene)
  paintedHorizon(scene,schedule)
  const bird=createFieldBird()
  scene.add(bird.group)

  const camera=new T.PerspectiveCamera(43,1,.14,510)
  scene.add(camera)
  const photo=controls ? createTrailPhoto(camera,schedule) : undefined
  const look=new T.Vector3(),eye=new T.Vector3(),targetEye=new T.Vector3(),targetLook=new T.Vector3()
  const fromEye=new T.Vector3(),fromLook=new T.Vector3(),anchor3=new T.Vector3(),projected=new T.Vector3()
  const ray=new T.Raycaster(),pointer=new T.Vector2()
  const hover=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({visible:false}))
  scene.add(hover)

  const rings=new T.Group()
  const ringMaterial=new T.MeshBasicMaterial({color:'#f4db99',transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false})
  const ring=new T.Mesh(new T.RingGeometry(1.45,1.49,64),ringMaterial)
  ring.rotation.x=-Math.PI/2
  rings.add(ring);scene.add(rings)

  let index=0,focus=0,frame=0,lastDraw=0,elapsed=0,duration=0,flash=0,orbit=0
  let inspecting=false
  let width=0,height=0,disposed=false,success=true,idleTimer=0
  let previousPoint={x:Infinity,y:Infinity,visible:false}
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)')
  const play=controls ? createTrailPlayfield(scene,camera,canvas,controls,schedule,photo?.covers) : undefined
  let playing=false,objectGesture=false

  function setCamera(immediate:boolean) {
    const coord=trailSites[index]!
    let x:number=coord[0],z:number=coord[1],h=objectHeights[index]!
    if(inspecting && index===7){x+=focus?1.25:-1.2;z+=focus?1.4:-.95}
    if(inspecting && index===10){z+=1.28;x+=Math.min(4,focus)*.34-.54;h=focus?1:3.1}
    if(inspecting && index===11)h=[6.1,3.6,.93][focus]??1.45
    if(inspecting && index===6)h=.85+.46*Math.min(focus,4)
    const heightAtSite=ground(x,z)
    anchor3.set(x,heightAtSite+h+.45,z)
    let range=[43,18,13,13,18,22,14,17,16,14,14,16,19][index]!
    const specimen=index===3?focus%10:0
    const instrumentAngle=inspecting && index===3?[-.20,.28,.55,.36,-.35,.21,-.18,.56,.12,-.24][specimen]!:inspecting?Math.min(4,focus)*.081:0
    const angle=[.14,.31,-.47,.44,.19,.23,-.37,.61,-.53,.49,-.30,.4,-.24][index]! + orbit + instrumentAngle
    if(inspecting)range*=index===0?.58:index===3?.85:.82
    const eyeX=x+Math.sin(angle)*range,eyeZ=z+Math.cos(angle)*range
    const lift=index===0 ? 12 : (index===5?8.7:5.1)+range*.17
    targetEye.set(eyeX,Math.max(ground(eyeX,eyeZ)+3.9,heightAtSite+lift),eyeZ)
    const skew=inspecting?-range*Math.tan(camera.fov*Math.PI/360)*T.MathUtils.clamp(camera.aspect,1,2.25)*.42:Math.min(8.9,range*.20)
    const focusY=inspecting?(index===3?[3.8,5.1,2.9,3.3,4.2,4.7,3.3,5.0,1.6,1.9][specimen]!:h*.83):(index===0?11.2:h*.78)
    targetLook.set(x-Math.cos(angle)*skew,heightAtSite+focusY,z+Math.sin(angle)*skew)
    hover.position.set(x,heightAtSite+h*.50,z);hover.scale.set(2.5,Math.max(h*.65,1.6),2)
    rings.position.set(x,heightAtSite+.45,z)
    if(playing)play?.shot(targetEye,targetLook,orbit)
    fromEye.copy(eye);fromLook.copy(look);elapsed=0
    duration=immediate||reduce.matches?0:T.MathUtils.clamp(fromEye.distanceTo(targetEye)*.047,.65,2.2)
    if(!duration){eye.copy(targetEye);look.copy(targetLook)}
    schedule()
  }

  function positionCamera(dt:number) {
    elapsed+=dt
    const t=duration>0?Math.min(1,elapsed/duration):1
    const smooth=t*t*(3-2*t)
    eye.lerpVectors(fromEye,targetEye,smooth)
    // Lift the travel arc over ridges. At rest the shot remains composed
    // against the same world that the student just crossed.
    eye.y=Math.max(eye.y+Math.sin(t*Math.PI)*Math.min(4.5,fromEye.distanceTo(targetEye)*.11),ground(eye.x,eye.z)+2.85)
    look.lerpVectors(fromLook,targetLook,smooth)
    camera.position.copy(eye);camera.lookAt(look);camera.updateMatrixWorld()
    if(playing){
      const dx=look.x-eye.x,dz=look.z-eye.z,span=dx*dx+dz*dz||1
      landmarks.forEach((item,i)=>{
        const a=item.position.x-eye.x,b=item.position.z-eye.z,f=(a*dx+b*dz)/span
        // At the tea slope the full-size comparison tree used to conceal
        // the cloud and the channel. Its close-up is built at station 8.
        item.visible=!(i===11 && index===11) && !(i===8 && (index===7 || index===8)) && (i===index || f<-.17 || f>1.15 || Math.hypot(a-f*dx,b-f*dz)>3.75)
      })
    }
  }

  function render(time:number) {
    frame=0
    if(disposed || document.hidden)return
    const dt=Math.min(.14,(time-lastDraw)/1000)
    lastDraw=time
    positionCamera(dt)
    play?.update(dt)
    photo?.update(dt)
    bird.tick(reduce.matches?0:dt)
    if(!reduce.matches)water.uniforms.phase!.value=time*.00021
    if(flash>0){
      flash=Math.max(0,flash-dt)
      const progress=1-flash/1.15
      ring.scale.setScalar(1+progress*(success?2.5:.8));ringMaterial.opacity=Math.sin(progress*Math.PI)*.85
    }else ringMaterial.opacity=0
    renderer.render(scene,camera)
    projected.copy(anchor3).project(camera)
    const next={x:Math.round((projected.x+1)*width*.5),y:Math.round((1-projected.y)*height*.5),visible:projected.z>-1 && projected.z<1 && Math.abs(projected.x)<.98 && Math.abs(projected.y)<.98}
    if(next.x!==previousPoint.x || next.y!==previousPoint.y || next.visible!==previousPoint.visible){onAnchor(next);previousPoint=next}
    if(elapsed<duration || flash>0)schedule()
    else if(!reduce.matches)idleTimer=window.setTimeout(schedule,110)
  }
  function schedule(){
    if(idleTimer){window.clearTimeout(idleTimer);idleTimer=0}
    if(!frame && !disposed && !document.hidden)frame=requestAnimationFrame(render)
  }
  function resize(){
    const rect=canvas.getBoundingClientRect()
    width=Math.max(1,rect.width);height=Math.max(1,rect.height)
    camera.aspect=width/height;camera.fov=Math.atan(Math.tan(43*Math.PI/360)*Math.max(1,1.16/camera.aspect))*360/Math.PI;camera.updateProjectionMatrix()
    renderer.setSize(width,height,false);if(playing)setCamera(true);schedule()
  }
  function hits(event:PointerEvent){
    const rect=canvas.getBoundingClientRect()
    pointer.set((event.clientX-rect.left)/width*2-1,1-(event.clientY-rect.top)/height*2)
    ray.setFromCamera(pointer,camera)
    if(onGuide && ray.intersectObject(bird.group,true).length)return 'guide'
    return ray.intersectObject(hover,false).length>0 || ray.intersectObject(landmarks[index]!,true).length>0?'inspect':undefined
  }
  let startX=0,startY=0,drag=false,held=false,startOrbit=0
  function down(e:PointerEvent){
    if(!e.isPrimary||e.button!==0)return
    startX=e.clientX;startY=e.clientY;startOrbit=orbit;held=true;drag=false
    objectGesture=playing && !!play?.down(e)
    canvas.setPointerCapture(e.pointerId)
  }
  function move(e:PointerEvent){
    if(!e.isPrimary)return
    if(playing && (!held || objectGesture)){play?.move(e);return}
    if(!held){canvas.style.cursor=hits(e)?'pointer':'grab';return}
    const dx=e.clientX-startX
    if(Math.hypot(dx,e.clientY-startY)<5&&!drag)return
    drag=true;canvas.style.cursor='grabbing'
    orbit=T.MathUtils.clamp(startOrbit-dx*.0034,-.86,.86);setCamera(true)
  }
  function up(e:PointerEvent){
    if(!held||!e.isPrimary)return
    held=false;canvas.style.cursor='grab'
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)
    if(playing){if(objectGesture)play?.up(e);objectGesture=false;return}
    if(!drag){const hit=hits(e);if(hit==='guide')onGuide?.();else if(hit==='inspect')onInspect()}
  }
  function cancel(){held=false;drag=false;objectGesture=false;play?.cancel()}
  function lostCapture(e:PointerEvent){if(e.isPrimary && held)cancel()}
  const observer=new ResizeObserver(resize);observer.observe(canvas)
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',cancel)
  canvas.addEventListener('lostpointercapture',lostCapture)
  reduce.addEventListener('change',schedule);document.addEventListener('visibilitychange',schedule)
  function placeBird(instant:boolean) {
    const [x,z]=trailSites[index]!
    const offset=controls&&[0,7].includes(index)?1.55:controls&&index===8?3.12:2.3
    const bx=x-offset,bz=z+2.24
    bird.group.scale.setScalar(controls ? .55 : index===0 ? 2.05 : 1.65)
    bird.moveTo(bx,ground(bx,bz)+.04,bz,instant||reduce.matches)
  }
  function revealInstrument(){
    const item=landmarks[index]!
    const rhizome=item.getObjectByName('rhizome')
    if(rhizome){rhizome.visible=inspecting&&focus>0;rhizome.scale.x=Math.max(.16,Math.min(1,focus/4))}
    const rain=item.getObjectByName('runoff');if(rain)rain.visible=inspecting&&focus>=0
  }
  resize();placeBird(true);setCamera(true)
  return {
    setTrail(station:number,beat:TrailBeat,instant=false){
      const moved=index!==station
      index=station;playing=true;rings.visible=false;inspecting=false;orbit=0;focus=0
      if(moved||instant)placeBird(instant)
      revealInstrument();play?.setBeat(station,beat);setCamera(instant)
      renderer.shadowMap.needsUpdate=true
    },
    trailKey(id:string,down:boolean){play?.key(id,down)},
    cancelTrail:cancel,
    exposeFilm(id:string){
      if(disposed||!playing)return
      const film=document.createElement('canvas'),ctx=film.getContext('2d')
      if(!ctx)return
      film.width=480;film.height=320
      const target=play?.project(id)
      const h=Math.min(canvas.height*.87,canvas.width/1.5),w=h*1.5
      const x=T.MathUtils.clamp((target?.x??.5)*canvas.width-w*.5,0,canvas.width-w)
      const y=T.MathUtils.clamp((target?.y??.5)*canvas.height-h*.49,0,canvas.height-h)
      const wasRaised=photo?.print.visible
      if(photo)photo.print.visible=false
      try{
        renderer.render(scene,camera)
        ctx.drawImage(canvas,x,y,w,h,0,0,film.width,film.height)
        return film.toDataURL('image/webp',.72)
      }catch{return undefined}
      finally{if(photo)photo.print.visible=!!wasRaised;schedule()}
    },
    trailStep(distance:number){if(playing){play?.step(distance);setCamera(true)}},
    equipPhoto(on:boolean){photo?.equip(on)},
    trailAim(id:string|null){play?.aim(id)},
    trailFeedback(id:string,correct:boolean,effect?:TrailBeat['effect']){
      play?.respond(id,correct)
      if(!playing && correct && effect){
        const item=landmarks[index]!
        if(effect==='rain'){const runoff=item.getObjectByName('runoff');if(runoff)runoff.visible=true}
        if(effect==='soil'){const roots=item.getObjectByName('rhizome');if(roots){roots.visible=true;roots.scale.x=1}}
      }
      flash=1.15;success=correct;schedule()
    },
    setStop(value:number,instant=false){index=T.MathUtils.clamp(Math.round(value),0,trailSites.length-1);focus=0;orbit=0;placeBird(instant);revealInstrument();setCamera(instant)},
    setFocus(step:number){if(focus===step)return;focus=step;revealInstrument();setCamera(false)},
    setInspecting(open:boolean){if(inspecting===open)return;inspecting=open;orbit=0;revealInstrument();setCamera(false)},
    signal(correct:boolean){success=correct;flash=1.15;ringMaterial.color.set(correct?'#e8c872':'#c47d56');schedule()},
    dispose(){
      if(disposed)return
      disposed=true;cancelAnimationFrame(frame);window.clearTimeout(idleTimer);observer.disconnect()
      play?.dispose()
      photo?.dispose()
      document.removeEventListener('visibilitychange',schedule);reduce.removeEventListener('change',schedule)
      canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',cancel)
      canvas.removeEventListener('lostpointercapture',lostCapture)
      const mats=new Set<T.Material>(),textures=new Set<T.Texture>(),geos=new Set<T.BufferGeometry>()
      scene.traverse(node=>{
        const mesh=node as T.Mesh
        if(node instanceof T.InstancedMesh)node.dispose()
        if(mesh.geometry)geos.add(mesh.geometry)
        if(mesh.material)for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material])mats.add(mat)
      })
      for(const mat of mats){for(const value of Object.values(mat))if(value instanceof T.Texture)textures.add(value);mat.dispose()}
      textures.forEach(tex=>tex.dispose());geos.forEach(geo=>geo.dispose());sun.shadow.dispose();scene.clear();renderer.dispose()
    },
  }
}
