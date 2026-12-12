import * as T from 'three'
import { buildValleyLandscape, valleyLightingArea } from '../src/course/valleyLandscape'
import { deckY, riverX, terrainY } from '../src/course/valleyLayout'
import { createOutdoorStage } from '../src/rendering/outdoor'
import { bedRotation } from '../src/rendering/woodland/stone'

/** Loaded only by the Vite test server. Use the actual glTF parser, instance
 * lists, shader compiler and camera path, including a cold start offline. */
export async function exerciseWoodland(){
  const renderer=new T.WebGLRenderer()
  renderer.setSize(360,214,false)
  const camera=new T.PerspectiveCamera(54,360/214,.052,310)
  const scene=new T.Scene()
  const stage=createOutdoorStage(renderer,scene,camera,{...valleyLightingArea(),pollen:false})
  const land=buildValleyLandscape(scene,stage)
  await land.ready
  const sources=new Set<string>(),variants=new Set<string>(),invalid:string[]=[]
  const batches:T.InstancedMesh[]=[]
  let timbers=0
  scene.traverse(node=>{
    if(!(node instanceof T.InstancedMesh))return
    batches.push(node)
    const g=node.geometry, flag=g.userData, m=node.material
    if(g.name==='木作 · 过桥铺板')timbers+=node.count
    if(flag.source){
      sources.add(flag.source)
      variants.add([flag.source,flag.variant,flag.tier].join('-'))
      if(!(m.map&&m.aoMap&&m.normalMap&&m.roughnessMap))invalid.push('channels '+g.name)
    }
    for(const key of ['position','normal','uv','color']){
      const attr=g.getAttribute(key)
      if(attr&&!attr.array.every(Number.isFinite))invalid.push(g.name+' '+key)
    }
  })
  function visit(x:number,y:number,z:number,lite=false) {
    camera.position.set(x,y,z)
    camera.lookAt(-4.5,1,4)
    stage.resize(lite)
    stage.render(.02)
    let stone=0,fern=0,fine=0
    for(const b of batches){
      if(!b.visible)continue
      if(b.geometry.name.startsWith('moss-bank-')){
        stone+=b.count
        if(b.geometry.userData.tier===0)fine+=b.count
      }
      if(b.geometry.name.startsWith('fern-'))fern+=b.count
      if(b.count>b.instanceMatrix.count||!b.instanceMatrix.array.every(Number.isFinite))invalid.push('matrix '+b.name)
    }
    return {stone,fern,fine}
  }
  const close=visit(-3.6,1.05,10.5)
  const firstPrograms=renderer.info.programs?.length??0
  const lite=visit(-3.6,1.05,10.5,true)
  const extraPrograms=(renderer.info.programs?.length??0)-firstPrograms
  const far=visit(85,12,89,true)
  const back=visit(-3.6,1.05,10.5)
  const mid=riverX(4)
  let seam=0
  for(const x of [mid-3.55,mid+3.55])seam=Math.max(seam,Math.abs(deckY(x,4)-terrainY(x,4)))
  const crest=Math.abs(deckY(mid-.001,4)-deckY(mid+.001,4))
  const slope=bedRotation((x,z)=>x*.56-z*.22,1,3,.16,new T.Euler(0,2,0))
  const normal=new T.Vector3(0,1,0).applyQuaternion(slope)
  const contact=normal.dot(new T.Vector3(-.56,1,.22).normalize())
  const error=renderer.getContext().getError()
  land.dispose()
  stage.dispose()
  renderer.dispose()
  return {extraPrograms,sources:[...sources].sort(),variants:variants.size,invalid,timbers,close,lite,far,back,seam,crest,contact,error}
}
