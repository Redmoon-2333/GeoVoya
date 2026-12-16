import * as T from 'three'
import type { OutdoorStage } from '../outdoor'
import type { Props } from './batches'
import { riverRock } from './stone'
import { meadowGeometry } from './floor'
import type { MapLibrary } from './palette'

type Family='moss-bank'|'fern'
type Model=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>

/** Keep the same unit box, pivot and UV transform for both levels. In
 * particular, a rock never jumps up and down as the viewer approaches. */
function calibrate(mesh:Model,box:T.Box3,leaf:boolean) {
  const g=mesh.geometry
  const size=box.getSize(new T.Vector3()), centre=box.getCenter(new T.Vector3())
  if(leaf) {
    const scale=T.MathUtils.clamp(.98/Math.max(size.x,size.z),1,1.32)
    g.scale(scale,scale,scale)
  }else{
    g.translate(-centre.x,-centre.y,-centre.z)
    g.scale(1/size.x,1/size.y,1/size.z)
  }
  const pos=g.getAttribute('position')
  const color=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;i++){
    const t=T.MathUtils.smoothstep(pos.getY(i),leaf?-.01:-.41,leaf?.38:.36)
    const value=leaf?.56+.86*t:.61+.51*t
    color.set([value,value,value],i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(color,3))
  g.computeBoundingSphere()
  return g
}

function fernMaterial(stage:OutdoorStage) {
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:.42,roughness:.8})
  m.name='林下 · 羽状蕨叶'
  m.onBeforeCompile=shader=>{
    shader.uniforms.fernClock=stage.uniforms.windClock
    shader.vertexShader='uniform float fernClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 base = (modelMatrix*instanceMatrix)[3].xz;
      float weight = max(0.,position.y)*length(position.xz);
      float arc=sin(dot(base,vec2(.78,.63))+fernClock*1.4+position.x*4.);
      transformed+=vec3(.16,.064,.092)*arc*weight;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal+.38*viewMatrix[1].xyz);
    `)
  }
  return stage.surfaces.apply(m,'leaves')
}

/** Model files stream independently of the terrain. If either one is not
 * available, the scene keeps its local, procedurally modelled silhouettes. */
export function specimens(group:T.Group, props:Props, maps:MapLibrary, stage:OutdoorStage){
  const stone=stage.surfaces.apply(new T.MeshStandardMaterial({vertexColors:true,roughness:.89}),'boulder')
  stone.name='溪畔 · 覆苔山石'
  const frond=fernMaterial(stage)
  let disposed=false
  function request(id:Family,count:number,material:T.MeshStandardMaterial){
    const leaf=id==='fern'
    const slots=Array.from({length:count},(_,i)=>{
      const g=leaf?meadowGeometry('fern',350+i):riverRock(420+i,i%2===0,true)
      const low=leaf?meadowGeometry('grass',810+i):riverRock(420+i,i%2===0)
      for(const part of [g,low]){
        part.name=id+'-'+i
        part.userData.sector=0
        part.userData.noShadow=leaf
        part.userData.omitFromMirror=leaf
      }
      props.detail(g,{distant:low,radius:leaf?7.5:8.6,limit:leaf?27:undefined})
      return [g,low]
    })
    const ready=import('three/addons/loaders/GLTFLoader.js').then(async({GLTFLoader})=>{
      if(disposed)return
      const file=import.meta.env.BASE_URL+'woodland/'+id+'.glb'
      const model=await new GLTFLoader().loadAsync(file)
      const tiers=model.scenes.map(s=>s.children as Model[])
      const first=tiers[0]?.[0]?.material
      if(!first || tiers.length!==2 || tiers.some(row=>row.length!==count))
        throw new Error('Unexpected woodland model contents')
      const textures=new Set([first.map,first.normalMap,first.roughnessMap,first.aoMap])
      for(const t of textures) if(t){
        if(disposed){t.dispose();if(typeof ImageBitmap!=='undefined' && t.image instanceof ImageBitmap)t.image.close();continue}
        t.anisotropy=4
        t.name=id+'/'+t.name
        maps.textures.add(t)
      }
      if(!disposed){
        material.map=first.map
        material.normalMap=first.normalMap
        material.normalScale.setScalar(leaf?.55:.92)
        material.roughnessMap=first.roughnessMap
        material.aoMap=first.aoMap
        material.aoMapIntensity=leaf?.46:.61
        if(leaf)material.color.setRGB(1.85,2.14,1.71)
        else material.color.setRGB(2.03,2.32,2.78)
        material.needsUpdate=true
        for(let i=0;i<count;i++){
          const source=tiers[0]![i]!.geometry
          source.computeBoundingBox()
          const box=source.boundingBox!.clone()
          for(const [level,row] of tiers.entries()){
            const content=calibrate(row[i]!,box,leaf)
            const dest=slots[i]![level]!
            const flags=dest.userData, name=dest.name
            dest.dispose()
            dest.copy(content)
            dest.name=name
            dest.userData={...flags,source:id,variant:i,tier:level}
          }
        }
        group.traverse(node=>{
          if(node instanceof T.InstancedMesh && node.material===material) {
            node.boundingBox=null
            node.boundingSphere=null
          }
        })
        stage.invalidate()
      }
      for(const row of tiers)for(const item of row)item.geometry.dispose()
      first.dispose()
    }).catch(()=>{ /* The network-independent shapes remain usable. */ })
    return {ready,shapes:slots.map(parts=>parts[0]!)}
  }
  const stones=request('moss-bank',6,stone)
  const ferns=request('fern',4,frond)
  const complete=Promise.all([stones.ready,ferns.ready])
  return {
    stones:stones.shapes,stone,ferns:ferns.shapes,frond,
    ready:Promise.race([complete,new Promise<void>(resolve=>setTimeout(resolve,2200))]),
    dispose(){disposed=true},
  }
}
export type Specimens=ReturnType<typeof specimens>
