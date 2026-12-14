import * as T from 'three'
import { createTrailArt } from './trailObjects'
import type { TrailStageConfig } from './trailTypes'

type BuiltProp = ReturnType<ReturnType<typeof createTrailArt>['build']>
interface Target {
  id:string
  prop:BuiltProp
  anchor:T.Vector3
  home:T.Vector3
  mount:T.Group
  ring:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>
  hitArea:T.Mesh
  dragging:boolean
  age:number
  good:boolean
  hover:number
}

/** Positions in the configuration and drag() are world-space. project() returns
 * viewport fractions measured from the top left, including the current drag. */
export function createTrailStage(scene:T.Scene,redraw:()=>void) {
  const art=createTrailArt(redraw),root=new T.Group()
  root.name='科考现场 · 当幕道具'
  scene.add(root)
  const ringGeo=new T.RingGeometry(.91,1,48)
  const proxyGeo=new T.BoxGeometry(1,1,1)
  const proxyMat=new T.MeshBasicMaterial({visible:false})
  const entries=new Map<string,Target>()
  const pickMeshes:T.Object3D[]=[]
  const hitMap=new WeakMap<T.Object3D,string>()
  const impact=new T.Group()
  root.add(impact)
  const fleckGeo=new T.IcosahedronGeometry(1,0)
  const fleckMat=new T.MeshBasicMaterial({color:'#e1c478',transparent:true,depthWrite:false})
  const flecks=new T.InstancedMesh(fleckGeo,fleckMat,32)
  flecks.frustumCulled=false
  impact.add(flecks);impact.visible=false
  const pulseMat=new T.MeshBasicMaterial({color:'#f3d99c',transparent:true,depthWrite:false,side:T.DoubleSide})
  const pulse=new T.Mesh(ringGeo,pulseMat)
  pulse.rotation.x=-Math.PI/2
  impact.add(pulse)
  const tmp=new T.Object3D(),v=new T.Vector3()
  const rays:T.Intersection[]=[]
  let active=false,disposed=false,signature='',hoverId:string|null=null
  let effect:TrailStageConfig['effect'],impactAge=2
  const isInFront=(point:T.Vector3)=>point.z>=-1&&point.z<=1&&Math.abs(point.x)<=1&&Math.abs(point.y)<=1

  function clear(){
    for(const target of entries.values()){
      target.ring.material.dispose();target.prop.dispose();target.mount.removeFromParent()
    }
    entries.clear();pickMeshes.length=0;hoverId=null
    impact.visible=false;impactAge=2
  }
  function setStage(config:TrailStageConfig|null){
    if(disposed)return
    const id=config?JSON.stringify([config.key, config.targets.map(o=>[o.id,o.kind,o.variant,o.position,o.scale]),config.effect]):''
    if(id===signature)return
    clear();signature=id;active=!!config;effect=config?.effect
    if(!config)return
    for(const source of config.targets){
      const prop=art.build(source.kind,source.variant,source)
      const mount=new T.Group()
      // The core is measured from the actual mesh, including handles and lenses.
      // A close-fitting hit volume covers hollow centres and tiny gaps between needles.
      const bounds=new T.Box3().setFromObject(prop.model)
      const anchor=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3())
      if(bounds.isEmpty()){anchor.set(0,prop.height*.50,0);size.set(.7,prop.height,.55)}
      if(prop.model.userData.inspectAnchor)anchor.copy(prop.model.userData.inspectAnchor)
      mount.name=source.label;mount.position.set(...source.position);root.add(mount);mount.add(prop.model)
      mount.scale.setScalar(source.scale??1)
      const hitArea=new T.Mesh(proxyGeo,proxyMat)
      hitArea.position.copy(anchor)
      hitArea.scale.set(Math.max(.44,size.x*.88),Math.max(.38,size.y*.85),Math.max(.32,size.z*.85))
      if(source.kind==='ridge')hitArea.scale.set(.55,.26,.66)
      if(source.id==='neighbour')hitArea.scale.set(.71,.50,.39)
      prop.model.add(hitArea)
      const ring=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:'#ead29a',side:T.DoubleSide,transparent:true,depthWrite:false,opacity:0}))
      const diameter=Math.max(.5,Math.min(.95,size.x*.69))
      ring.scale.setScalar(diameter);ring.rotation.x=-Math.PI/2;ring.position.y=.035;mount.add(ring)
      prop.model.traverse(o=>{
        if((config.key==='windfall-letter'||config.key==='reshoot-king') && o instanceof T.Mesh && o!==hitArea){
          o.castShadow=o.receiveShadow=true
        }
        if(o instanceof T.Mesh){hitMap.set(o,source.id);if(o!==hitArea&&!o.userData.decorative)pickMeshes.push(o)}
      })
      entries.set(source.id,{id:source.id,prop,anchor,home:mount.position.clone(),mount,ring,hitArea,
        dragging:false,age:Infinity,good:false,hover:0})
    }
    root.updateMatrixWorld(true)
  }
  function focus(id:string|null){hoverId=id&&entries.has(id)?id:null}
  function hit(raycaster:T.Raycaster,ignoreId?:string){
    if(!active||disposed)return null
    rays.length=0
    raycaster.intersectObjects(pickMeshes,false,rays)
    const mesh=rays.find(r=>{
      const id=hitMap.get(r.object)
      if(id===undefined||id===ignoreId||!r.object.visible||!entries.get(id)?.mount.visible)return false
      return !r.object.userData.saddle||Math.abs(r.object.worldToLocal(v.copy(r.point)).x)<.40
    })
    if(mesh)return hitMap.get(mesh.object)??null
    rays.length=0
    for(const target of entries.values()){
      if(target.id!==ignoreId&&target.mount.visible)target.hitArea.raycast(raycaster,rays)
    }
    rays.sort((a,b)=>a.distance-b.distance)
    return rays.length?hitMap.get(rays[0]!.object)??null:null
  }
  function drag(id:string,point:T.Vector3|null){
    const target=entries.get(id)
    if(!target)return
    target.dragging=!!point
    if(point){
      // Keep the visible specimen centre under the pointer as it moves on the drag plane.
      target.mount.position.copy(point).addScaledVector(target.anchor,-target.mount.scale.x)
    }else target.mount.position.copy(target.home)
    target.mount.updateMatrixWorld(true)
  }
  function respond(id:string,correct:boolean) {
    const target=entries.get(id)
    if(!target)return
    target.age=0;target.good=correct
    if(target.dragging)drag(id,null)
    if(correct){
      impactAge=0;impact.visible=true;impact.position.copy(target.home)
      fleckMat.color.set(effect==='rain'?'#aae3e5':effect==='soil'?'#ba9663':effect==='canopy'?'#a6b974':effect==='bird'?'#789fa3':'#e7cd88')
      pulseMat.color.set(effect==='stamp'?'#b36541':effect==='flash'?'#ffedbd':'#b5bd83')
    }
  }
  function update(dt:number,elapsed:number,camera:T.PerspectiveCamera){
    if(disposed||!active)return
    const delta=Math.min(.16,Math.max(0,dt))
    for(const t of entries.values()){
      t.age+=delta
      const chosen=t.good&&Number.isFinite(t.age)
      t.hover=T.MathUtils.damp(t.hover,hoverId===t.id||t.dragging?1:0,13,delta)
      const nudging=!t.good&&t.age<.48?Math.sin(t.age*42)*(1-t.age/.48):0
      const progress=Number.isFinite(t.age)?T.MathUtils.smoothstep(t.age,0,.92):0
      if(!t.prop.model.userData.inspectAnchor){
        t.prop.model.position.set(nudging*.071,.045*t.hover,0)
        t.prop.model.rotation.z=nudging*.043
      }
      t.prop.move(progress,chosen,elapsed,t.hover)
      t.ring.material.opacity=t.hover*.86+(1-t.hover)*(chosen?.42:nudging?.46:0)
      t.ring.material.color.set(nudging?'#c56d49':chosen?'#a8b784':'#e9d093')
      t.ring.visible=t.ring.material.opacity>.007&&!t.dragging&&!t.prop.model.userData.inspectAnchor
    }
    if(impact.visible) {
      impactAge+=delta
      const t=Math.min(1,impactAge/1.17)
      const fade=Math.sin(Math.PI*t)
      pulseMat.opacity=fade*(effect==='flash'?.85:.48)
      pulse.scale.setScalar(.30+t*(effect==='flash'?1.75:1.32));pulse.position.y=.042
      fleckMat.opacity=fade*.9
      for(let j=0;j<flecks.count;j++){
        const angle=j*2.399,seed=(j*.618)%1
        const radial=(.13+seed*.7)*(effect==='flash'?2.2:1)
        if(effect==='rain'){
          tmp.position.set(Math.cos(angle)*radial,1.55*(1-((t+seed)%1)),Math.sin(angle)*radial)
          tmp.scale.set(.018,.105,.018)
        }else if(effect==='stamp'){
          tmp.position.set(Math.cos(angle)*.41,.15+(1-t)*.35,Math.sin(angle)*.41)
          tmp.scale.set(.021,.022,.021)
        }else{
          tmp.position.set(Math.cos(angle)*radial*t,.34+Math.sin(t*Math.PI)*(.45+seed*.52)+t*.12,Math.sin(angle)*radial*t)
          tmp.scale.set(.024+seed*.018,effect==='canopy'||effect==='bird'?.085:.031,.016)
        }
        tmp.rotation.set(t*2+j,t*3+j*.41,angle);tmp.updateMatrix();flecks.setMatrixAt(j,tmp.matrix)
      }
      flecks.instanceMatrix.needsUpdate=true
      if(t>=1)impact.visible=false
    }
    root.updateWorldMatrix(true,true)
    // A cap on close-focus projections keeps detached HUD controls out of the stage.
    camera.updateMatrixWorld()
  }
  function project(id:string,camera:T.PerspectiveCamera){
    const target=entries.get(id)
    if(!target)return null
    target.hitArea.getWorldPosition(v);v.project(camera)
    return {x:(v.x+1)/2,y:(1-v.y)/2,visible:target.mount.visible&&isInFront(v)}
  }
  function dispose(){
    if(disposed)return
    disposed=true;active=false;clear();root.removeFromParent();art.dispose()
    flecks.dispose();fleckGeo.dispose();fleckMat.dispose();pulseMat.dispose();ringGeo.dispose();proxyGeo.dispose();proxyMat.dispose()
  }
  return {setStage,update,hit,respond,project,drag,focus,dispose}
}
