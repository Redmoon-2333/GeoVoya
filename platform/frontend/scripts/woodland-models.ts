// Offline only. The Vite entry points do not import this file.
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
// @ts-expect-error The vendored MikkTSpace WASM module has no three.js typings.
import * as MikkTSpace from 'three/addons/libs/mikktspace.module.js'
import { computeMikkTSpaceTangents, mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { woodlandTree, understorey } from '../src/rendering/woodland/trees'
import { agedCedar, buttresses } from '../src/rendering/woodland/trunks'
import { Sculpture } from '../src/rendering/woodland/sculpture'
import { canopyMaterial } from '../src/rendering/woodland/foliage'
import { floweringShoot } from '../src/rendering/woodland/blossoms'
import { lilyPad, lilyBlossom } from '../src/rendering/woodland/wetland'
import { meadowGeometry, rosette } from '../src/rendering/woodland/floor'
import { perennial } from '../src/rendering/woodland/habitat'
import { footbridge } from '../src/rendering/woodland/bridge'

const point=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
function group(name:string,x=0,z=0) {
  const g=new T.Group()
  g.name=name
  g.position.set(x,0,z)
  return g
}

function surfaces(name:string,roughness=.84,metalness=0) {
  const m=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness,metalness})
  m.name=name
  return m
}

const textures=new T.TextureLoader()
async function maps(name:string,stem:string,packed=true) {
  const m=surfaces(name)
  const get=async (suffix:string,linear=true)=>{
    const url=packed?'/woodland/'+stem+suffix+'.webp':'/cedar-study/'+stem+suffix+'.jpg'
    const t=await textures.loadAsync(url)
    t.wrapS=t.wrapT=T.RepeatWrapping
    if(!linear)t.colorSpace=T.SRGBColorSpace
    t.userData.mimeType=linear?'image/png':'image/jpeg'
    t.name=stem+suffix
    return t
  }
  const [map,normal,arm]=await Promise.all([get('',false),get('-n'),packed?get('-arm'):null])
  m.map=map
  m.normalMap=normal
  m.normalScale.setScalar(.76)
  if(arm) {
    m.aoMap=m.roughnessMap=m.metalnessMap=arm
    m.aoMapIntensity=.66
    m.roughness=1
  }
  return m
}

function mesh(name:string,shape:T.BufferGeometry,material:T.Material){
  const m=new T.Mesh(shape,material)
  m.name=name
  return m
}
function canopy(broad:boolean){
  const m=surfaces(broad?'Broadleaf sprays':'Cedar needles')
  const source=canopyMaterial(broad,{value:0})
  m.map=source.map
  m.alphaTest=source.alphaTest
  source.dispose()
  return m
}

async function trees(){
  const root=group('Tianmu trees')
  const [cedar,oak]=await Promise.all([maps('Cedar rind','cedar-rind'),maps('Broadleaf bark','bark',false)])
  const leaves=[canopy(false),canopy(true)],leaf=surfaces('Young leaves')
  for(const [i,seed] of [23,37,48,117,79,134].entries()){
    const broad=i%2===1
    const tree=woodlandTree(broad,seed)
    const holder=group((broad?'Broadleaf-':'Cedar-')+seed,(Math.floor(i/2)-1)*6,broad?3.6:-3.6)
    const wood=broad?oak:cedar
    const roots=new Sculpture()
    buttresses(roots,point(0,-.035,0),tree.radius,seed,()=>0,tree.bark)
    holder.add(mesh('Root collar',roots.bake(),wood),mesh('Trunk',tree.wood,wood),
      mesh('Crown',tree.leaves,leaves[i%2]!),mesh('Twigs',tree.sprigs!,leaf))
    root.add(holder)
  }
  const old=new Sculpture()
  agedCedar(old,new T.Vector3(),()=>0)
  const snag=group('Hollow cedar',12)
  snag.add(mesh('Standing snag',old.bake(),cedar))
  root.add(snag)
  return root
}

async function understory(){
  const root=group('Tianmu understory')
  const green=surfaces('Understory')
  const pad=surfaces('Lily pads',.47)
  for(const [i,id] of [5208,1771,7826].entries()){
    const g=group('Azalea-'+id,(i-1)*1.55,-1.6)
    g.add(mesh('Flowering shrub',floweringShoot(id),green))
    root.add(g)
  }
  const herbs:[string,T.BufferGeometry][]=[
    ['Sedge',meadowGeometry('sedge',901)],['Meadow grass',meadowGeometry('grass',410)],
    ['Broadleaf herb',perennial(8501,false)],['Low shrub',perennial(8502,true)],
    ['Rosette',rosette()],['Wildflowers',meadowGeometry('flower',5)],
  ]
  for(const [i,[name,shape]] of herbs.entries()){
    const g=group(name,(i%3-1)*1.24,Math.floor(i/3)*1.1)
    g.add(mesh(name+' shoots',shape,green))
    root.add(g)
  }
  const scrub=group('Evergreen shrub',3.5)
  scrub.add(mesh('Boughs',understorey(),canopy(true)))
  const lily=group('Water lily',0,2.14)
  const flower=mesh('Flower on separate stalk',lilyBlossom(),green)
  flower.position.z=.171
  lily.add(mesh('Floating leaf',lilyPad(1596),pad),flower)
  root.add(scrub,lily)
  return root
}

// Bake the local grain coordinates used by the runtime timber shader.
// Keep the major component families separately selectable in a DCC.
async function bridge(open:boolean){
  const [wood,stone]=await Promise.all([maps('Worn timber','weathered-timber'),maps('Granite','slate',false)])
  const metal=surfaces('Bronze',.37,.65)
  const root=group(open?'Pavilion boardwalk':'Ravine footbridge')
  const batches=new Map<T.BufferGeometry,Map<T.Material,T.BufferGeometry[]>>()
  footbridge({
    ball:new T.SphereGeometry(.5,12,8),
    add(shape,material,at,scale,tint,orient){
      const g=shape.index?shape.toNonIndexed():shape.clone()
      const q=orient instanceof T.Quaternion?orient:new T.Quaternion().setFromEuler(orient??new T.Euler())
      const matrix=new T.Matrix4().compose(at,q,point(...scale))
      const color=new T.Color(tint)
      if(material===wood)color.lerp(new T.Color('#fff2de'),.36)
      const xyz=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv')
      const values=new Float32Array(3*xyz.count)
      const [x,y,z]=scale
      const [a,b,c]=y>Math.max(x,z)?[0,2,1]:z>x?[0,1,2]:[2,1,0]
      const du=T.MathUtils.euclideanModulo(at.x*1.871+at.z*3.617,1)
      const dv=T.MathUtils.euclideanModulo(at.y*7.588,1)
      for(let i=0;i<xyz.count;i++){
        color.toArray(values,i*3)
        if(material===metal)continue
        const p=[xyz.getX(i)*x,xyz.getY(i)*y,xyz.getZ(i)*z]
        const normal=[n.getX(i),n.getY(i),n.getZ(i)].map(Math.abs)
        if(material===wood){
          const end=T.MathUtils.smoothstep(normal[c]!, .46,.86)
          uv.setXY(i,du+(p[a]!+(1-end)*p[b]!)*1.08,dv+T.MathUtils.lerp(p[c]!,p[b]!,end)*.686)
        }else{
          const k=normal.indexOf(Math.max(...normal))
          uv.setXY(i,p[(k+1)%3]!+du,p[(k+2)%3]!+dv)
        }
      }
      g.setAttribute('color',new T.BufferAttribute(values,3))
      g.applyMatrix4(matrix)
      let materials=batches.get(shape)
      if(!materials){materials=new Map();batches.set(shape,materials)}
      const list=materials.get(material)??[]
      list.push(g)
      materials.set(material,list)
    },
  },{
    from:[-3.55,0],to:[3.55,0],width:open?1.49:2.80,boards:open?31:28,bays:open?6:4,
    style:open?'pavilion':'ravine',deck:x=>open?-.094*(x+3.55):.22*(1-(x/3.55)**2),bed:()=>-1.62,
  },wood,metal,stone)
  for(const [shape,materials] of batches){
    for(const [m,list] of materials){
      const part=mergeGeometries(list)
      if(!part)throw new Error('Could not merge bridge members')
      const name=m===stone?'Granite piers':shape.name||'Fastenings'
      root.add(mesh(name+' • '+m.name,part,m))
      for(const g of list)g.dispose()
    }
  }
  return root
}

async function collected(fern:boolean){
  const model=await new GLTFLoader().loadAsync('/woodland/'+(fern?'fern':'moss-bank')+'.glb')
  const root=group(fern?'Ferns':'Mossy rocks')
  for(const [i,m] of [...model.scene.children].entries()){
    if(!(m instanceof T.Mesh))throw Error('Expected one object for each specimen')
    const material=m.material as T.MeshStandardMaterial
    // Use core glTF image formats, even if the web version uses WebP.
    for(const t of [material.map,material.normalMap,material.aoMap,material.roughnessMap])
      if(t)t.userData.mimeType='image/png'
    const g=group((fern?'Fern-':'Rock-')+(i+1),fern?(i-1.5)*1.35:(i%3-1)*3.5,fern?0:(Math.floor(i/3)-.5)*4)
    m.position.set(0,0,0)
    if(!fern){
      m.geometry.computeBoundingBox()
      m.position.y=-m.geometry.boundingBox!.min.y
    }
    g.add(m)
    root.add(g)
  }
  return root
}

const sets={
  '01-Trees':trees,
  '02-Understory':understory,
  '03-Footbridge':()=>bridge(false),
  '04-Boardwalk':()=>bridge(true),
  '05-Rocks':()=>collected(false),
  '06-Ferns':()=>collected(true),
}
export const names=Object.keys(sets)

export async function saveCollection(name:keyof typeof sets){
  await MikkTSpace.ready
  const root=await sets[name]()
  let triangles=0
  root.traverse(m=>{
    if(!(m instanceof T.Mesh))return
    const geometry=m.geometry as T.BufferGeometry
    const c=geometry.getAttribute('color'),n=geometry.getAttribute('normal')
    const normal=new T.Vector3()
    for(let i=0;i<n.count;i++){
      normal.fromBufferAttribute(n,i).normalize()
      if(normal.lengthSq()===0)normal.set(0,1,0)
      n.setXYZ(i,normal.x,normal.y,normal.z)
      if(c)c.setXYZ(i,Math.min(1,c.getX(i)),Math.min(1,c.getY(i)),Math.min(1,c.getZ(i)))
    }
    // Preserve the normal-map basis when the model is moved between engines.
    // Surface-only UVs used for plant motion have no meaning on untextured GLBs.
    if(!m.material.map)geometry.deleteAttribute('uv')
    if(m.material.normalMap)computeMikkTSpaceTangents(geometry,MikkTSpace)
    const baked=geometry.index?geometry:mergeVertices(geometry,1e-6)
    const indices=baked.index!.array
    // Welding can collapse triangles at the rounded corners of timber parts.
    const faces:number[]=[]
    for(let j=0;j<indices.length;j+=3){
      const a=indices[j]!,b=indices[j+1]!,c=indices[j+2]!
      if(a!==b&&b!==c&&a!==c)faces.push(a,b,c)
    }
    if(faces.length!==indices.length)baked.setIndex(faces)
    triangles+=faces.length/3
    m.geometry=baked
    for(const attr of Object.values(baked.attributes)) {
      if(!attr.array.every(Number.isFinite))throw Error('Invalid vertices: '+m.name)
    }
  })
  const bytes=await new GLTFExporter().parseAsync(root,{binary:true,maxTextureSize:2048})
  if(!(bytes instanceof ArrayBuffer))throw Error('Expected binary glTF')
  const copy=await new GLTFLoader().parseAsync(bytes,'')
  const bounds=new T.Box3().setFromObject(copy.scene)
  const size=bounds.getSize(new T.Vector3()).toArray().map(n=>+n.toFixed(3))
  let readBack=0
  copy.scene.traverse(m=>{
    if(m instanceof T.Mesh)readBack+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3
  })
  if(readBack!==triangles||bounds.isEmpty()||!size.every(Number.isFinite))throw Error('Round-trip failed: '+name)
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}))
  link.download=name+'.glb'
  link.click()
  return {name,parts:root.children.map(item=>item.name),triangles,size,bytes:bytes.byteLength}
}
