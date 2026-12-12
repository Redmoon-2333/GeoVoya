import { buildValleyLandmarks } from './valleyLandmarks'
import * as T from 'three'
import { createDawn } from './valleyDawn'
import { creekDetails } from './valleyCreek'
import { bounds, groveTrunks, neighbour, paths, places, riverX, terrainY } from './valleyLayout'
import type { PointXZ } from './valleyLayout'
import { kingAndNeighbour, random, understorey, woodlandTree } from './valleyScenery'
import type { Pt } from './valleyScenery'
import { canopyMaterial } from './valleyFoliage'

// Small mip levels travel in the lazy WebGL chunk, independent of the CDN.
const previews = import.meta.glob<string>('../assets/valley/maps/*.webp', {
  query: '?inline', import: 'default', eager: true,
})

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const at=(p:PointXZ)=>v(p[0],terrainY(...p),p[1])
const ranges=paths.flatMap(path=>path.slice(1).map((b,i)=>[path[i]!,b] as const))
function trailDistance(x:number,z:number){
  let d=Infinity
  for(const [a,b] of ranges){
    const dx=b[0]-a[0],dz=b[1]-a[1]
    const t=T.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1)
    d=Math.min(d,(x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2)
  }
  return Math.sqrt(d)
}
function noise(x:number,z:number){
  const hash=(a:number,b:number)=>{const n=Math.sin(a*127.1+b*311.7)*43758.543;return n-Math.floor(n)}
  const i=Math.floor(x),j=Math.floor(z)
  const a=T.MathUtils.smoothstep(x-i,0,1),b=T.MathUtils.smoothstep(z-j,0,1)
  return T.MathUtils.lerp(T.MathUtils.lerp(hash(i,j),hash(i+1,j),a),T.MathUtils.lerp(hash(i,j+1),hash(i+1,j+1),a),b)
}
function distantRise(x:number,z:number){
  const bump=(a:number,b:number,rx:number,rz:number)=>Math.exp(-(((x-a)/rx)**2+((z-b)/rz)**2))
  const peaks=30*bump(-30,-57,11,13)+37*bump(-54,-60,14,16)+38*bump(31,-82,30,16)+31*bump(-4,-80,17,14)+22*bump(11,-68,7,14)
    +19*bump(52,-15,17,31)+17*bump(-65,15,15,31)+15*bump(10,67,36,17)
  const beyond=Math.max(0,bounds.west-x,x-bounds.east,bounds.north-z,z-bounds.south)
  return T.MathUtils.smoothstep(beyond,1,16)*(peaks*(.80+.36*noise(x*.09,z*.10))+
    2.3*Math.abs(Math.sin(x*.14+z*.12+2*noise(x*.064,z*.07))))
}
const soil=(x:number,z:number)=>terrainY(x,z)+distantRise(x,z)

export class Props{
  private batches=new Map<T.BufferGeometry,Map<T.Material,Map<string,Array<{matrix:T.Matrix4;tint:T.Color}>>>>()
  private obj=new T.Object3D()
  readonly box=new T.BoxGeometry(1,1,1)
  readonly tube=new T.CylinderGeometry(.50,.50,1,12)
  readonly cone=new T.ConeGeometry(.5,1,16)
  readonly ball=new T.SphereGeometry(.5,12,8)
  readonly stone=new T.IcosahedronGeometry(.51,1)
  constructor(private group:T.Group){}
  add(g:T.BufferGeometry,m:T.Material,p:T.Vector3,scale:Pt,tint:string|T.Color,orientation?:T.Quaternion|T.Euler){
    this.obj.position.copy(p);this.obj.scale.set(...scale);this.obj.quaternion.identity()
    if(orientation instanceof T.Quaternion)this.obj.quaternion.copy(orientation)
    if(orientation instanceof T.Euler)this.obj.rotation.copy(orientation)
    this.obj.updateMatrix()
    let materials=this.batches.get(g);if(!materials){materials=new Map();this.batches.set(g,materials)}
    let regions=materials.get(m);if(!regions){regions=new Map();materials.set(m,regions)}
    const size=g.userData.sector as number|undefined
    const key=size?Math.floor(p.x/size)+','+Math.floor(p.z/size):''
    let batch=regions.get(key);if(!batch){batch=[];regions.set(key,batch)}
    batch.push({matrix:this.obj.matrix.clone(),tint:new T.Color(tint)})
  }
  beam(a:T.Vector3,b:T.Vector3,width:number,thick:number,mat:T.Material,color:string,round=false){
    const direction=b.clone().sub(a),len=direction.length()
    this.add(round?this.tube:this.box,mat,a.clone().lerp(b,.5),[width,len,thick],color,new T.Quaternion().setFromUnitVectors(v(0,1,0),direction.normalize()))
  }
  finish(){
    for(const [g,materials] of this.batches)for(const [m,regions] of materials)for(const items of regions.values()){
      const mesh=new T.InstancedMesh(g,m,items.length)
      items.forEach(({matrix,tint},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint)})
      mesh.castShadow=!g.userData.noShadow&&items.length<280;mesh.receiveShadow=true;this.group.add(mesh)
    }
    this.batches.clear()
  }
}


export function buildValleyLandscape(scene:T.Scene){
  const group=new T.Group();group.name='天目山 · 山口至老树';scene.add(group)
  const oldBackground=scene.background,oldFog=scene.fog
  scene.background = new T.Color('#edf4e3')
  scene.fog = new T.FogExp2('#86acaf', .0105)
  const manager = new T.LoadingManager()
  const previewManager = new T.LoadingManager()
  const full = new Promise<void>(resolve => { manager.onLoad = resolve })
  const visible = new Promise<void>(resolve => { previewManager.onLoad = resolve })
  // Give a warm cache time to supply the original maps and the HDR panorama.
  // On slower connections, start with the complete low-resolution material set.
  const ready = Promise.race([full, visible.then(() => new Promise<void>(r => window.setTimeout(r, 850)))])
  const previewLoader = new T.TextureLoader(previewManager)
  const loader = new T.TextureLoader(manager)
  let disposed=false
  const materials=new Set<T.Material>(),textures=new Set<T.Texture>(),geometries=new Set<T.BufferGeometry>()
  function progressive(file: string, apply: (texture: T.Texture) => void) {
    const name = file.split('/').pop()!.replace(/\.jpg$/,'.webp')
    const small = previews['../assets/valley/maps/'+name]
    let final = false
    let first: T.Texture | undefined
    if (small) {
      first = previewLoader.load(small, texture => {
        if (disposed || final) { texture.dispose(); return }
        apply(texture)
      })
      textures.add(first)
    }
    const large = loader.load(import.meta.env.BASE_URL + file, texture => {
      if (disposed) { texture.dispose(); return }
      final = true
      apply(texture)
      if (first) { textures.delete(first); first.dispose(); first = undefined }
    })
    textures.add(large)
  }
  const map=(file:string,mat:T.MeshStandardMaterial|T.MeshLambertMaterial,normal=false)=>{
    progressive(file,texture=>{
      texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4
      if(normal&&mat instanceof T.MeshStandardMaterial){mat.normalMap=texture;mat.normalScale.set(.65,.65)}
      else{texture.colorSpace=T.SRGBColorSpace;mat.map=texture}
      mat.needsUpdate=true
    })
  }
  const bark=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93})
  bark.color.setRGB(2.24, 2.18, 2.10)
  map('cedar-study/bark.jpg', bark)
  map('cedar-study/bark-n.jpg', bark, true)
  // Bring out the old cedar's silver ridges in the cool shade.
  bark.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec3 barkSample = texture2D(map, vMapUv).rgb;
        float veins = dot(barkSample, vec3(.34,.54,.12));
        diffuseColor.rgb *= .69 * barkSample + vec3(.54,.52,.47) * sqrt(veins);
      #else
        diffuseColor.rgb *= vec3(.13,.104,.085);
      #endif`)
  }
  const solid=new T.MeshStandardMaterial({color:'#ffffff',roughness:.83})
  const canopyTime = {value: 0}
  const broadLeaves = canopyMaterial(true, canopyTime)
  const needleLeaves = canopyMaterial(false, canopyTime)
  const dawn = createDawn(scene, group, manager)
  const sun = dawn.sun
  const props = new Props(group)
  const farForest: T.MeshBasicMaterial[] = []
  for (const name of ['cedar', 'oak', 'pine']) {
    const material = new T.MeshBasicMaterial({side: T.DoubleSide, alphaTest: .48, vertexColors: true, visible: false})
    progressive('story/atlas-' + name + '.webp', image => {
      image.colorSpace = T.SRGBColorSpace
      image.anisotropy = 2
      material.map = image
      material.needsUpdate = material.visible = true
    })
    farForest.push(material)
    materials.add(material)
  }
  // The warm upper edge and cooler base match the lighting of the near trees.
  const treeCard = new T.PlaneGeometry(1, 1, 1, 2)
  treeCard.translate(0, .5, 0)
  treeCard.userData.noShadow = true
  const cardColors = []
  for (const c of ['#fff1ca', '#bfd2b5', '#879788']) {
    const shade = new T.Color(c)
    cardColors.push(...shade.toArray(), ...shade.toArray())
  }
  treeCard.setAttribute('color', new T.Float32BufferAttribute(cardColors, 3))
  const forestRandom = random(8242)
  for (let i = 0; i < 4200; i++) {
    const x = (forestRandom() - .5) * 182, z = (forestRandom() - .5) * 152 - 8
    const outside = Math.max(bounds.west - x, x - bounds.east, bounds.north - z, z - bounds.south)
    if (outside < 4 || Math.abs(x - riverX(z)) < 2.7 || noise(x * .088, z * .094) < .18) continue
    const tall = noise(x * .12 + .7, z * .12)
    const h = 3.1 + forestRandom() * 5.1 + tall * 2.7
    const width = h * (.63 + forestRandom() * .21)
    const kind = forestRandom() + .14 * (tall - .5)
    const material = farForest[kind < .55 ? 0 : kind < .81 ? 1 : 2]!
    const tint = new T.Color().setHSL(.32 + forestRandom() * .12, .08 + forestRandom() * .12, .71 + forestRandom() * .19)
    // Terrain rises sharply on the far slopes. Sink the foot of the sprite
    // into the hill to cover both its transparent margin and the downhill edge.
    const angle = forestRandom() * Math.PI
    const anchor = v(x, soil(x, z) - h * .18 - .49, z)
    for (const d of [0, Math.PI / 2]) {
      props.add(treeCard, material, anchor, [width, h * 1.15, width], tint, new T.Euler(0, angle + d, 0))
    }
  }
  const species = [woodlandTree(false, 23), woodlandTree(true, 37), woodlandTree(false, 48), woodlandTree(true, 117)]
  for (const t of species) {
    t.wood.userData.sector = 21
    t.leaves.userData.sector = 21
  }
  function realTree(x: number, z: number, height: number, index: number) {
    const tree = species[index % species.length]!
    const scale = height / (index % 2 ? 5.7 : 7.9)
    const rotation = new T.Euler(0, index * 2.39, 0)
    const base = v(x, soil(x, z) - .075, z)
    const size: Pt = [scale, scale, scale]
    props.add(tree.wood, bark, base, size, '#ffffff', rotation)
    const sunTint = index % 7 === 0 ? '#ffe4a2' : '#ffffff'
    props.add(tree.leaves, index % 2 ? broadLeaves : needleLeaves, base, size, sunTint, rotation)
  }
  groveTrunks.forEach(({x, z, height}, i) => realTree(x, z, height, i))
  for (let i = 0; i < 96; i++) {
    const x = -44 + forestRandom() * 82, z = -43 + forestRandom() * 89
    const out = Math.max(bounds.west - x, x - bounds.east, bounds.north - z, z - bounds.south)
    if (out > .6 && out < 9 && Math.abs(x - riverX(z)) > 2.6) realTree(x, z, 5.8 + forestRandom() * 4.5, i)
  }
  // Keep the sight line between the viewfinder, the stone uprights and
  // the two trunks clear. The darker understory grows mainly along the rim.
  const tau = Math.PI * 2
  const scrub = understorey()
  scrub.userData.sector = 24
  const plantShrub = (x: number, z: number, size: number) => {
    if (Math.abs(x - riverX(z)) < 2.63 || trailDistance(x, z) < 1.8) return
    const tint = new T.Color().setHSL(.28 + forestRandom() * .08, .17, .67 + forestRandom() * .24)
    props.add(scrub, broadLeaves, v(x, soil(x, z) - .06, z), [size, size, size],
      tint, new T.Euler(0, forestRandom() * tau, 0))
  }
  for (let i = 0; i < 420; i++) {
    const x = -32 + forestRandom() * 59, z = -31 + forestRandom() * 70
    const rim = Math.max(bounds.west - x, x - bounds.east, bounds.north - z, z - bounds.south)
    if (rim < .6 || rim > 6.5) continue
    plantShrub(x, z, .95 + 1.45 * forestRandom())
  }
  for (const tree of groveTrunks) {
    for (let j = 0; j < 2; j++) {
      const a = forestRandom() * tau
      plantShrub(tree.x + 1.16 * Math.cos(a), tree.z + .94 * Math.sin(a), .46 + .77 * forestRandom())
    }
  }
  const king = kingAndNeighbour(at(places.king), at(neighbour), terrainY)
  for (const [geometry, material] of [[king.wood, bark], [king.leaves, needleLeaves]] as const) {
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  const water=creekDetails(props,textures,map,soil,trailDistance,noise)
  group.add(water.mesh,water.ground,water.cascade)
  const base=(x:number,z:number,dy=0)=>v(x,terrainY(x,z)+dy,z)
  // One mapped trunk stands on an outcrop beside the channel. Expose its
  // granite footing and coarse roots instead of letting it rise from open water.
  groveTrunks.filter(t=>Math.abs(t.x-riverX(t.z))<1.8).forEach(tree=>{
    for(let j=0;j<4;j++){
      const a=j*2.4,p=base(tree.x+Math.cos(a)*.31,tree.z+Math.sin(a)*.29)
      props.add(props.stone,solid,p.add(v(0,.31,0)),[1.38,.91,1.22],j%2?'#7b8272':'#8a8c77',new T.Euler(0,a,0))
    }
  })
  buildValleyLandmarks(group, props, solid, map)
  props.finish()
  // A soft contact shadow survives the low-cost renderer profile on school computers.
  const shadows=[...groveTrunks.map(o=>({x:o.x,z:o.z,r:o.r*2.4})),{x:places.king[0],z:places.king[1],r:1.82},
    {x:neighbour[0],z:neighbour[1],r:1.05},{x:places.tea[0],z:places.tea[1],r:.63},{x:1.2,z:24.7,r:.47}]
  const smat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:'varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 t;void main(){float a=1.-smoothstep(.03,.51,length(t-.5));gl_FragColor=vec4(.055,.068,.047,a*.28);}'})
  const footprint=new T.InstancedMesh(new T.PlaneGeometry(2,2),smat,shadows.length),stamp=new T.Object3D()
  shadows.forEach((s,i)=>{
    stamp.position.set(s.x,soil(s.x,s.z)+.034,s.z)
    const norm=v(soil(s.x-.18,s.z)-soil(s.x+.18,s.z),.36,soil(s.x,s.z-.18)-soil(s.x,s.z+.18)).normalize()
    stamp.quaternion.setFromUnitVectors(v(0,0,1),norm);stamp.scale.setScalar(s.r);stamp.updateMatrix();footprint.setMatrixAt(i,stamp.matrix)
  });group.add(footprint)
  return {
    sun, ready,
    update(time:number){
      canopyTime.value = time
      dawn.update(time)
      water.mat.uniforms.time!.value=time
    },
    dispose(){
      disposed=true;group.removeFromParent();dawn.dispose()
      scene.background=oldBackground;scene.fog=oldFog
      group.traverse(o=>{
        if(o instanceof T.InstancedMesh)o.dispose()
        if(o instanceof T.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)}
      })
      for(const m of materials){if('map' in m && m.map instanceof T.Texture)textures.add(m.map);m.dispose()}
      for(const g of geometries)g.dispose()
      for(const t of textures)t.dispose()
    }}
}
