/**
 * Build the optional, self-contained woodland models from the original CC0
 * glTF buffers and GL maps listed in public/woodland/credits.txt. This is an
 * offline art step, not a dependency of Vite or a request to a third party.
 * node scripts/pack-woodland.mjs <source-directory>
 */
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { compareCandidate, createCandidate } from './asset-candidate.mjs'
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js'
import sharp from 'sharp'

if (!process.argv[2]) throw Error('Expected the directory containing the original Poly Haven material and glTF files')
const source = resolve(process.argv[2])
const { folder, maps: small } = await createCandidate('woodland')
const output = join(folder, 'public/woodland')
const raw = file => join(source, file)
await mkdir(output, { recursive:true })
await simplify.ready

// Retain the original UV seams. Keeping normal and UV error in the collapse
// metric is critical on a fissure and on the serrated edge of a fern pinna.
function reduce(gltf, data, primitive, target) {
  const read = (id, n, type) => {
    const a=gltf.accessors[id], view=gltf.bufferViews[a.bufferView]
    const C=type===5123?Uint16Array:Float32Array
    if (a.componentType!==type || view.byteStride || view.buffer!==0) throw Error('Unexpected source layout')
    return new C(data.buffer,data.byteOffset+(view.byteOffset||0)+(a.byteOffset||0),a.count*n)
  }
  const attr=primitive.attributes
  const pos=read(attr.POSITION,3,5126), norm=read(attr.NORMAL,3,5126)
  const uv=read(attr.TEXCOORD_0,2,5126)
  let faces=read(primitive.indices,1,5123)
  if(target*3 < faces.length) {
    const extra=new Float32Array(pos.length/3*5)
    for(let i=0;i<pos.length/3;i++){
      extra.set(norm.subarray(i*3,i*3+3),i*5)
      extra.set(uv.subarray(i*2,i*2+2),i*5+3)
    }
    ;[faces]=simplify.simplifyWithAttributes(faces,pos,3,extra,5,[.022,.022,.022,.16,.16],
      null,target*3,.22,['RegularizeLight'])
  }
  const index=new Uint16Array(faces.length), remap=new Map()
  const points=[], normals=[], uvs=[]
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  faces.forEach((src,i)=>{
    if(!remap.has(src)){
      remap.set(src,remap.size)
      for(let k=0;k<3;k++){
        const x=pos[3*src+k]
        min[k]=Math.min(min[k],x)
        max[k]=Math.max(max[k],x)
        points.push(x)
        normals.push(norm[3*src+k])
      }
      uvs.push(uv[2*src],uv[2*src+1])
    }
    index[i]=remap.get(src)
  })
  return {position:new Float32Array(points),normal:new Float32Array(normals),uv:new Float32Array(uvs),index,min,max}
}

async function model(id, target, resolution, fern) {
  const input=JSON.parse(await readFile(raw(id+'_1k.gltf'),'utf8'))
  const data=await readFile(raw(id+'.bin'))
  const image=(key)=>sharp(raw(id+'_'+key+'_'+resolution+'k.jpg'))
  const gltf={
    asset:{version:'2.0',generator:'GeoVoya — woodland pack',copyright:'CC0 · https://polyhaven.com/a/'+id},
    extensionsUsed:['EXT_texture_webp'],extensionsRequired:['EXT_texture_webp'],
    scene:0,scenes:[{name:'Detail',nodes:[]},{name:'Distance',nodes:[]}],nodes:[],meshes:[],
    materials:[],textures:[],images:[],accessors:[],bufferViews:[],buffers:[],
  }
  const parts=[]
  let offset=0
  function view(bytes){
    const b=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    const i=gltf.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.length})-1
    const pad=(4-b.length%4)%4
    parts.push(b,Buffer.alloc(pad))
    offset+=b.length+pad
    return i
  }
  function texture(bytes){
    const source=gltf.images.push({bufferView:view(bytes),mimeType:'image/webp'})-1
    return {index:gltf.textures.push({extensions:{EXT_texture_webp:{source}}})-1}
  }
  const color=image('diff')
  if(fern) {
    const {data,info}=await image('alpha').greyscale().raw().toBuffer({resolveWithObject:true})
    color.joinChannel(data,{raw:info})
  }
  const base=texture(await color.webp({quality:89,alphaQuality:89,effort:6}).toBuffer())
  const normal=texture(await image('nor_gl').resize(fern?768:1536).webp({quality:90,effort:6}).toBuffer())
  const arm=texture(await image('arm').resize(fern?384:1024).webp({quality:84,effort:6}).toBuffer())
  gltf.materials.push({
    name:id, doubleSided:fern, ...(fern?{alphaMode:'MASK',alphaCutoff:.42}:{}),
    normalTexture:normal, occlusionTexture:{...arm,strength:.76},
    pbrMetallicRoughness:{baseColorTexture:base,metallicFactor:0,metallicRoughnessTexture:arm},
  })
  function access(bytes,type,n,bounds={}) {
    return gltf.accessors.push({bufferView:view(bytes),componentType:type==='SCALAR'?5123:5126,
      count:bytes.length/n,type,...bounds})-1
  }
  for(const [tier,scene] of gltf.scenes.entries()){
    const triangles=[]
    for(const [i,part] of input.meshes.entries()){
      const count=fern?(tier?Math.round(input.accessors[part.primitives[0].indices].count*.107):2500):(tier?248:1560)
      const {position,normal,uv,index,min,max}=reduce(input,data,part.primitives[0],count)
      const attributes={POSITION:access(position,'VEC3',3,{min,max}),NORMAL:access(normal,'VEC3',3),TEXCOORD_0:access(uv,'VEC2',2)}
      const name=id+'_'+i+'_lod'+tier
      const mesh=gltf.meshes.push({name,primitives:[{attributes,material:0,indices:access(index,'SCALAR',1)}]})-1
      const node=input.nodes.find(n=>n.mesh===i)
      scene.nodes.push(gltf.nodes.push({mesh,name,translation:node.translation??[0,0,0]})-1)
      triangles.push(index.length/3)
    }
    console.log(id,scene.name,triangles)
  }
  gltf.buffers.push({byteLength:offset})
  const json=Buffer.from(JSON.stringify(gltf))
  const head=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
  const u32=(...items)=>Buffer.from(new Uint32Array(items).buffer)
  const out=Buffer.concat([u32(0x46546c67,2,28+head.length+offset,head.length,0x4e4f534a),
    head,u32(offset,0x004e4942),...parts])
  await writeFile(join(output,target+'.glb'),out)
  console.log(target,out.length,'bytes')
}

async function surface(id,file,ratio) {
  for(const [tag, name, w, q] of [['diff',file,1024,92],['nor_gl',file+'-n',1024,92],['arm',file+'-arm',512,88]]){
    const image=sharp(raw(id+'_'+tag+'_1k.jpg'))
    const write=(directory,size,quality)=>image.clone().resize(size,size*ratio)
      .webp({quality,effort:6}).toFile(join(directory,name+'.webp'))
    await write(output,w,q)
    await write(small,tag==='arm'?64:112,77)
  }
}
await model('rock_moss_set_01','moss-bank',2,false)
await model('fern_02','fern',1,true)
await surface('rough_wood','weathered-timber',1)
await surface('japanese_cedar_bark','cedar-rind',2)
for(const [input,stem,edge] of [
  ['forest_leaves_02_diffuse','duff',1024],['forest_leaves_02_nor_gl','duff-n',768],
  ['moss_wood_diff','moss',768],
]){
  const source=sharp(raw(input+'_1k.jpg'))
  await source.clone().resize(edge).webp({quality:87,effort:6}).toFile(join(output,stem+'.webp'))
  await source.resize(96).webp({quality:78}).toFile(join(small,stem+'.webp'))
}
await compareCandidate(folder, 20)
