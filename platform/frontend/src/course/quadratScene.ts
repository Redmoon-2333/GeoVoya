import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { soilHeight, pathX, creekX, plantWoodland } from './quadratWoodland'
import { surveyTrees, type SurveyPoint } from './quadratGeometry'

export type ForestView='ridge'|'plan'|'walk'
export type ForestMode='draw'|'count'|'inspect'|'area'
export interface ForestState {
  mode:ForestMode; corners:SurveyPoint[]; closed:boolean; counted:number[]; active:number|null
  side:number; layer:'tree'|'shrub'|'herb'; canopyPoint?:number|null
  editingCorner?:number|null; cursor?:SurveyPoint|null
}

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const onSoil=(p:SurveyPoint,height=0)=>v(p.x,soilHeight(p.x,p.z)+height,p.z)
const clamp=T.MathUtils.clamp
const studyCentre={x:10,z:10}
function textured(name:string,manager:T.LoadingManager) {
  const tex=new T.TextureLoader(manager).load(import.meta.env.BASE_URL+'quadrat/'+name+'.jpg')
  tex.wrapS=tex.wrapT=T.RepeatWrapping; tex.anisotropy=4
  if(!name.endsWith('-n'))tex.colorSpace=T.SRGBColorSpace
  return tex
}
function groundMaterial(manager:T.LoadingManager) {
  const map=textured('ground',manager),normalMap=textured('ground-n',manager)
  return new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(.83,.83),roughness:.94,color:0xd5d3bd,vertexColors:true})
}
function terrain(material:T.Material) {
  const size=130,n=170,g=new T.PlaneGeometry(size,size,n,n)
  g.rotateX(-Math.PI/2)
  const positions=g.getAttribute('position'),uv=g.getAttribute('uv'),colours:number[]=[]
  const green=new T.Color('#acbb91'),brown=new T.Color('#ded2b6')
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i)+10,z=positions.getZ(i)+10
    positions.setXYZ(i,x,soilHeight(x,z),z);uv.setXY(i,x/2.75,z/2.75)
    const mix=clamp(.50+.34*Math.sin(x*.35+z*.28)+.19*Math.sin(x*1.3-z*.67),0,1)
    const c=green.clone().lerp(brown,mix);colours.push(c.r,c.g,c.b)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));g.computeVertexNormals()
  const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;return mesh
}
function ribbon(kind:'path'|'creek'){
  const pts:number[]=[],uv:number[]=[],index:number[]=[],colours:number[]=[]
  for(let i=0;i<=100;i++){
    const z=i*.85-33
    const x=kind==='path'?pathX(z):creekX(z),width=(kind==='path'?1.03:.70)*(1+.16*Math.sin(z*1.42))
    for(let j=0;j<=4;j++){
      const px=x+(j/2-1)*width,base=soilHeight(px,z)
      pts.push(px,kind==='path'?base+.036:soilHeight(x,z)+.43,z);uv.push(px/2.9,z/2.9)
      const alpha=j===0||j===4 ? .03 : j===2?.97:.83
      colours.push(1,1,1,alpha)
      if(i>0&&j>0){const k=i*5+j;index.push(k-6,k-1,k,k-6,k,k-5)}
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colours,4));g.setIndex(index);g.computeVertexNormals();return g
}
function forestEdges(scene:T.Scene,ground:T.MeshStandardMaterial,manager:T.LoadingManager) {
  const path = new T.Mesh(ribbon('path'),new T.MeshStandardMaterial({color:'#aaa185',map:ground.map,normalMap:ground.normalMap,vertexColors:true,transparent:true,depthWrite:false,roughness:1,polygonOffset:true,polygonOffsetFactor:-1}))
  path.receiveShadow=true;scene.add(path)
  const water = new T.Mesh(ribbon('creek'),new T.MeshStandardMaterial({color:'#506e64',normalMap:ground.normalMap,normalScale:new T.Vector2(.08,.08),vertexColors:true,transparent:true,roughness:.55,metalness:.05,envMapIntensity:.16,side:T.DoubleSide}))
  scene.add(water)
  const rockShape=new T.IcosahedronGeometry(1,1), vertices=rockShape.getAttribute('position')
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i),n=.92+.13*Math.cos(x*5.4+z*3.1-y*2.7)
    vertices.setXYZ(i,x*n+y*.18,Math.min(y*n,.68),z*n)
  }
  rockShape.computeVertexNormals()
  const stoneSurface=new T.MeshStandardMaterial({map:textured('slate',manager),normalMap:textured('slate-n',manager),roughness:.87})
  const stones = new T.InstancedMesh(rockShape,stoneSurface,460)
  const stone=new T.Object3D()
  for(let i=0;i<stones.count;i++){
    const cluster=Math.floor(i/7),stream=cluster%3!==0
    const z=-24+((cluster*877)%6700)/100+Math.sin(i*2.47)*1.0
    const r=(stream?.09:.038)+((i*67)%47)/100*(stream?1.1:.55)
    const x=(stream?creekX(z):pathX(z))+(stream?.76:.52)*Math.cos(cluster*2.41)+.44*Math.sin(i*5.77)
    stone.position.set(x,soilHeight(x,z)+r*.15,z);stone.scale.set(r*(1.1+(i%3)*.25),r*(stream?.61:.39),r*.84)
    stone.rotation.set(.21*Math.sin(i),i*.68,.32*Math.cos(i));stone.updateMatrix();stones.setMatrixAt(i,stone.matrix)
    stones.setColorAt(i,new T.Color().setHSL(.18+(i%5)*.009,.12+(i%3)*.05,.58+(i%6)*.045))
  }
  stones.castShadow=true;stones.receiveShadow=true;scene.add(stones)
}

// Canvas glyphs are limited to scale ticks and numbered survey tags; matches use the stem's immutable ID.
function tag(text:string,colour:string) {
  const c=document.createElement('canvas');c.width=128;c.height=64
  const ctx=c.getContext('2d')!
  ctx.fillStyle=colour;ctx.beginPath();ctx.roundRect(3,4,122,55,9);ctx.fill()
  ctx.strokeStyle='#fff3bd';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#fff7d5'
  ctx.font='bold 35px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,64,33)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false,toneMapped:false}))
  sprite.scale.set(1.42,.71,1);sprite.renderOrder=12
  return sprite
}
function disposeObject(object:T.Object3D, materials:Set<T.Material>,textures:Set<T.Texture>){
  if(object instanceof T.Mesh || object instanceof T.Line || object instanceof T.Sprite){
    if(!(object instanceof T.Sprite))object.geometry.dispose()
    const list=Array.isArray(object.material)?object.material:[object.material]
    for(const m of list){
      if(materials.has(m))continue
      materials.add(m)
      for(const value of Object.values(m)) if(value instanceof T.Texture&&!textures.has(value)){textures.add(value);value.dispose()}
      m.dispose()
    }
  }
}
function release(group:T.Object3D) {
  const materials=new Set<T.Material>(),textures=new Set<T.Texture>()
  group.traverse(obj=>disposeObject(obj,materials,textures));group.clear()
}

export function createQuadratScene(canvas:HTMLCanvasElement,onGround:(p:SurveyPoint)=>void,onTree:(id:number)=>void,onCell:(x:number,y:number)=>void) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1))
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(47,1,.09,175)
  const manager=new T.LoadingManager()
  let frame=0,dead=false
  const draw=()=>{if(!dead&&!frame)frame=requestAnimationFrame(()=>{frame=0;renderer.render(scene,cam)})}
  manager.onLoad=draw
  const material=groundMaterial(manager),land=terrain(material);scene.add(land);forestEdges(scene,material,manager)
  let environment:T.DataTexture|undefined
  new HDRLoader(manager).load(import.meta.env.BASE_URL+'quadrat/light.hdr',texture=>{
    if(dead){texture.dispose();return}
    environment=texture;texture.mapping=T.EquirectangularReflectionMapping
    scene.environment=texture;scene.environmentIntensity=.07;draw()
  })
  const vegetation=plantWoodland(new T.MeshStandardMaterial({map:textured('bark',manager),normalMap:textured('bark-n',manager),normalScale:new T.Vector2(1.02,1.02),vertexColors:true,roughness:.92}))
  scene.add(vegetation.stems,vegetation.leaves,vegetation.needles,vegetation.ferns,vegetation.debris)
  const sun=new T.DirectionalLight('#ffdd9e',2.7),sky=new T.HemisphereLight('#d4e7f7','#938264',1.26)
  sun.target.position.set(10,2,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-23,right:23,top:28,bottom:-23,near:2,far:110});sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00024;sun.shadow.normalBias=.055
  scene.add(sun,sun.target,sky)
  const fill=new T.DirectionalLight('#c0dbd7',.51);fill.position.set(17,12,32);scene.add(fill)
  const fog=new T.FogExp2('#b4c2ad',.011);scene.fog=fog;scene.background=fog.color
  const controls=new OrbitControls(cam,canvas)
  controls.enableDamping=false; controls.maxPolarAngle=Math.PI*.485; controls.minDistance=4;controls.maxDistance=70
  controls.zoomToCursor=false;controls.addEventListener('change',draw)
  const marks=new T.Group();scene.add(marks)
  const ray=new T.Raycaster(),mouse=new T.Vector2()
  let view:ForestView='ridge',savedView:ForestView='ridge',canopy:number|null=null
  let state:ForestState={mode:'draw',corners:[],closed:false,counted:[],active:null,side:1,layer:'tree'}
  let walkYaw=-Math.PI*.91,walkPitch=.04
  const look=()=>cam.lookAt(cam.position.clone().add(v(Math.sin(walkYaw)*Math.cos(walkPitch),Math.sin(walkPitch),Math.cos(walkYaw)*Math.cos(walkPitch))))
  function setSun(late:boolean) {
    sun.position.copy(sun.target.position).add(late?v(32,21,15):v(-21,29,-23))
    sun.color.set(late?'#ffc590':'#ffdfaa');sun.intensity=late?2.25:2.88
    sky.intensity=late?.93:1.12;fog.color.set(late?'#b9a68d':'#a4b6a8');renderer.shadowMap.needsUpdate=true;draw()
  }
  function aim(viewMode:ForestView){
    view=viewMode;controls.enabled=view!=='walk'&&canopy===null
    const plan=view==='plan',centre=onSoil(studyCentre,plan?0:1.55)
    controls.enableRotate = !plan
    if(view==='walk'){cam.position.copy(onSoil({x:11,z:22.8},1.72));walkYaw=-Math.PI+.045;walkPitch=.065;look()}
    else {
      const aspect=Math.min(1.5,Math.max(.37,cam.aspect)),distance=plan?Math.max(36,33/aspect):Math.max(44,41/aspect)
      cam.position.copy(centre).add(plan?v(0,distance,.04):v(.21,1.07,1.02).normalize().multiplyScalar(distance))
      controls.target.copy(centre);controls.update()
    }
    // Reveals the survey floor from the same viewpoint without moving a recorded stem.
    for(const layer of [vegetation.stems,vegetation.leaves,vegetation.needles,vegetation.ferns])layer.visible=!plan
    renderer.shadowMap.needsUpdate=true;refreshMarks();draw()
  }
  function move(dx:number,dz:number){
    if(view!=='walk'||canopy!==null)return
    // Camera right is forward × world up, with forward = (sin(yaw), 0, cos(yaw)).
    cam.position.x=clamp(cam.position.x-Math.cos(walkYaw)*dx+Math.sin(walkYaw)*dz,-5,25)
    cam.position.z=clamp(cam.position.z+Math.sin(walkYaw)*dx+Math.cos(walkYaw)*dz,-4,25)
    cam.position.y=soilHeight(cam.position.x,cam.position.z)+1.72;look();draw()
  }
  function cord(a:SurveyPoint,b:SurveyPoint,color:string,width:number,offset:number,overlayOpacity?:number){
    const length=Math.hypot(b.x-a.x,b.z-a.z)
    if(length<.025)return
    const steps=Math.max(2,Math.ceil(length/2))
    const path:Array<T.Vector3>=[]
    for(let i=0;i<=steps;i++)path.push(onSoil({x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps},offset))
    const curve=new T.CatmullRomCurve3(path)
    const overlay=overlayOpacity!==undefined
    const mesh=new T.Mesh(new T.TubeGeometry(curve,steps,width,5,false),new T.MeshBasicMaterial({
      color,toneMapped:false,transparent:overlay,opacity:overlayOpacity??1,depthTest:!overlay,depthWrite:!overlay,
    }))
    if(overlay)mesh.renderOrder=3
    marks.add(mesh)
  }
  function pin(p:SurveyPoint,text:string){
    const post=new T.Mesh(new T.CylinderGeometry(.068,.084,1.24,7),new T.MeshStandardMaterial({color:'#f7b83e'}))
    post.position.copy(onSoil(p,.61));marks.add(post)
    const pennant=tag(text,'#825333');pennant.position.copy(onSoil(p,1.56));marks.add(pennant)
  }
  function refreshMarks(){
    release(marks)
    if(view==='plan'||(view==='ridge'&&state.mode==='draw')){
      const plan=view==='plan'
      for(const i of [0,5,10,15,20]){
        const edge=i===0||i===20,opacity=edge?.88:plan?.61:.40
        cord({x:i,z:0},{x:i,z:20},'#dce2b6',edge?.057:.035,.11,opacity)
        cord({x:0,z:i},{x:20,z:i},'#dce2b6',edge?.057:.035,.11,opacity)
        if(plan||edge){
          const label=tag(i+' m','#2b4237');label.scale.multiplyScalar(.86)
          label.position.copy(onSoil({x:i,z:-.84},.20));marks.add(label)
          if(i>0){
            const other=tag(i+' m','#2b4237');other.scale.multiplyScalar(.86)
            other.position.copy(onSoil({x:-1.00,z:i},.20));marks.add(other)
          }
        }
      }
      if(plan){
        const east=tag('E →','#344e48');east.position.copy(onSoil({x:21.3,z:-.88},.21));marks.add(east)
        for(const tree of surveyTrees){
          const p=tree.position,active=state.active===tree.id&&state.mode!=='draw',counted=state.counted.includes(tree.id)
          const c=new T.MeshBasicMaterial({color:active?'#ffc367':counted?'#85d7ba':'#f1e0a1',depthTest:false})
          const disc=new T.Mesh(new T.CircleGeometry(.25,16),c);disc.rotation.x=-Math.PI/2
          disc.position.copy(onSoil(p,.14));disc.renderOrder=5;marks.add(disc)
          const ring=new T.Mesh(new T.RingGeometry(.26,.34,20),new T.MeshBasicMaterial({color:'#364938',depthTest:false,side:T.DoubleSide}))
          ring.rotation.x=-Math.PI/2;ring.position.copy(disc.position);ring.renderOrder=5;marks.add(ring)
          const ownCanopy=tree.crown?.split('×').map(Number)
          if(ownCanopy?.length===2){
            const projected=new T.Mesh(new T.CircleGeometry(1,18),new T.MeshBasicMaterial({color:'#819559',opacity:.20,transparent:true,depthTest:false,depthWrite:false}))
            projected.scale.set(Math.max(.42,ownCanopy[0]!/2),Math.max(.42,ownCanopy[1]!/2),1);projected.rotation.x=-Math.PI/2
            projected.position.copy(onSoil(p,.10));projected.renderOrder=2;marks.add(projected)
          }
          if(state.mode==='count'||state.mode==='inspect'){
            const id=tag(String(tree.id),counted?'#246552':'#475542')
            id.scale.set(.80,.40,1);id.position.copy(onSoil({x:p.x+.42,z:p.z-.32},.18));marks.add(id)
          }
        }
      }
    }
    if (state.cursor && state.mode==='draw' && view==='plan') {
      const {x,z}=state.cursor
      cord({x:x-.45,z},{x:x+.45,z},'#ffffff',.065,.16,1)
      cord({x,z:z-.45},{x,z:z+.45},'#ffffff',.065,.16,1)
    }
    state.corners.forEach((p,i)=>{
      pin(p,(state.editingCorner===i?'◎ ':'')+String.fromCharCode(65+i))
      const next=state.corners[i+1]||(state.closed?state.corners[0]:null)
      if(next)cord(p,next,'#ffbd39',.075,.78,view==='walk'?undefined:.96)
    })
    if(state.mode==='area'){
      const edge=clamp(state.side,1,4)*5
      for(let i=0;i<=edge;i+=5){
        cord({x:i,z:0},{x:i,z:edge},'#e8c26e',.04,.19)
        cord({x:0,z:i},{x:edge,z:i},'#e8c26e',.04,.19)
      }
      if(state.layer!=='tree')for(let x=0;x<edge;x+=5)for(let z=0;z<edge;z+=5){
        if((x+z)%10!==0)continue
        const d=state.layer==='shrub'?2:1
        const ps=[{x:x+.6,z:z+.6},{x:x+.6+d,z:z+.6},{x:x+.6+d,z:z+.6+d},{x:x+.6,z:z+.6+d}]
        ps.forEach((p,i)=>cord(p,ps[(i+1)%4]!,'#90d6c4',.035,.22))
      }
    }
    for(const tree of surveyTrees){
      const selected=tree.id===state.active && state.mode!=='draw',counted=state.counted.includes(tree.id)
      if(view==='plan'||(!selected&&!counted))continue
      const colour=selected?'#fcbe52':'#89d9bd',m=new T.MeshBasicMaterial({color:colour,depthTest:false})
      const ring=new T.Mesh(new T.TorusGeometry(Math.max(.21,(tree.dbh||14)/200+.1),.046,6,20),m)
      ring.position.copy(onSoil(tree.position,1.3));ring.rotation.x=Math.PI/2;ring.renderOrder=7;marks.add(ring)
      const label=tag(String(tree.id),selected?'#986923':'#316754');label.position.copy(onSoil(tree.position,1.96));marks.add(label)
    }
  }
  function sync(updated:ForestState){
    state=updated
    const next=updated.canopyPoint??null
    if(next!==canopy){
      if(canopy===null)savedView=view
      canopy=next
      if(next===null)aim(savedView)
      else {
        aim('walk');controls.enabled=false
        const p=[{x:3,z:3},{x:10,z:9},{x:16,z:16}][next]||studyCentre
        cam.position.copy(onSoil(p,1.65));walkYaw=-1.2+next*.88;walkPitch=1.37;look()
      }
    }
    refreshMarks();draw()
  }
  function resize(){
    const bounds=canvas.getBoundingClientRect();if(!bounds.width||!bounds.height)return
    cam.aspect=bounds.width/bounds.height;cam.updateProjectionMatrix();renderer.setSize(bounds.width,bounds.height,false);draw()
  }
  const obs=new ResizeObserver(resize);obs.observe(canvas)
  let press:{id:number,x:number,y:number,px:number,py:number,travel:number}|null=null
  function down(e:PointerEvent){
    if(!e.isPrimary||e.button!==0){press=null;return}
    press={id:e.pointerId,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY,travel:0};canvas.focus({preventScroll:true})
    if(view==='walk')canvas.setPointerCapture(e.pointerId)
  }
  function drag(e:PointerEvent){
    if(!press||e.pointerId!==press.id)return
    press.travel=Math.max(press.travel,Math.hypot(e.clientX-press.x,e.clientY-press.y))
    if(view==='walk'){
      walkYaw-=(e.clientX-press.px)*.005
      walkPitch=clamp(walkPitch+(e.clientY-press.py)*.004,-1.42,1.50);look();draw()
    }
    press.px=e.clientX;press.py=e.clientY
  }
  function cancel(){press=null}
  const alphaPixels=new WeakMap<HTMLCanvasElement,Uint8ClampedArray>()
  function leafAtHit(hit:T.Intersection){
    if(hit.object===vegetation.stems)return true
    const texture=((hit.object as T.Mesh).material as T.MeshStandardMaterial).map
    const image=texture?.image
    if(!(image instanceof HTMLCanvasElement)||!hit.uv)return true
    let pixels=alphaPixels.get(image)
    if(!pixels){
      pixels=image.getContext('2d')!.getImageData(0,0,image.width,image.height).data
      alphaPixels.set(image,pixels)
    }
    const x=clamp(Math.floor(hit.uv.x*image.width),0,image.width-1)
    const y=clamp(Math.floor((1-hit.uv.y)*image.height),0,image.height-1)
    return pixels[(y*image.width+x)*4+3]!>=48
  }
  function pick(e:PointerEvent){
    const start=press;press=null
    if(!start||e.pointerId!==start.id||start.travel>5||canopy!==null)return
    const box=canvas.getBoundingClientRect()
    mouse.set((e.clientX-box.left)/box.width*2-1,-(e.clientY-box.top)/box.height*2+1)
    ray.setFromCamera(mouse,cam)
    if(state.mode==='count'||state.mode==='inspect'){
      if(view==='plan'){
        // The displayed dots identify trunk bases. Do not pick canopy geometry through the map.
        const p=ray.intersectObject(land)[0]?.point
        if(!p)return
        let nearest=0,best=Infinity
        for(const tree of surveyTrees){
          const d=Math.hypot(tree.position.x-p.x,tree.position.z-p.z)
          if(d<best){best=d;nearest=tree.id}
        }
        if(best<.85)onTree(nearest)
        return
      }
      const terrainDistance=ray.intersectObject(land)[0]?.distance??Infinity
      const hit=ray.intersectObjects([vegetation.stems,vegetation.needles,vegetation.leaves],false).find(hit=>{
        if(!hit.face||hit.distance>terrainDistance+.04||!leafAtHit(hit))return false
        return (hit.object as T.Mesh).geometry.getAttribute('treeId').getX(hit.face.a)>0
      })
      if(hit?.face){onTree((hit.object as T.Mesh).geometry.getAttribute('treeId').getX(hit.face.a));return}
    }
    const p=ray.intersectObject(land)[0]?.point
    if(!p)return
    if(state.mode==='draw')onGround({x:Math.round(p.x*10)/10,z:Math.round(p.z*10)/10})
    else if(state.mode==='area'&&p.x>=0&&p.z>=0&&p.x<20&&p.z<20)onCell(Math.floor(p.x/5)+1,Math.floor(p.z/5)+1)
  }
  // Do not convert a two-finger pinch into a ground mark when the last finger lifts.
  const touchStart=(e:TouchEvent)=>{if(e.touches.length>1)cancel()}
  function key(e:KeyboardEvent){
    const delta:Record<string,[number,number]>={w:[0,.8],s:[0,-.8],a:[-.8,0],d:[.8,0],ArrowUp:[0,.8],ArrowDown:[0,-.8],ArrowLeft:[-.8,0],ArrowRight:[.8,0]}
    if(view==='walk'&&delta[e.key]){e.preventDefault();e.stopPropagation();move(...delta[e.key]!)}
  }
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',drag)
  canvas.addEventListener('pointerup',pick);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('touchstart',touchStart,{passive:true});canvas.addEventListener('keydown',key)
  resize();setSun(false);aim('ridge')
  return {sync,aim,move,setSun,dispose(){
    dead=true;cancelAnimationFrame(frame);obs.disconnect();controls.dispose()
    canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',drag);canvas.removeEventListener('pointerup',pick);canvas.removeEventListener('pointercancel',cancel)
    canvas.removeEventListener('touchstart',touchStart);canvas.removeEventListener('keydown',key)
    release(scene);environment?.dispose();sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss()
  }}
}
