import { buildValleyLandmarks } from './valleyLandmarks'
import * as T from 'three'
import type { OutdoorStage } from '../rendering/outdoor'
import { creekDetails } from './valleyCreek'
import { bounds, groveTrunks, neighbour, paths, places, riverX, terrainY } from './valleyLayout'
import type { PointXZ } from './valleyLayout'
import { kingAndNeighbour } from './valleyScenery'
import { random, understorey } from '../rendering/woodland/trees'
import { Props } from '../rendering/woodland/batches'
import { disposeWoodland, forestKit } from '../rendering/woodland/forest'
import { forestMaps, leafLitter } from '../rendering/woodland/palette'
import { specimens } from '../rendering/woodland/specimens'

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

export function valleyLightingArea() {
  return {
    bounds:new T.Box3(v(bounds.west-1,-1,bounds.north-1),v(bounds.east+1,12.5,bounds.south+1)),
    groundLevel:1.0,canopy:true,environmentUrl:'/cedar-study/light.hdr',
  }
}

export function buildValleyLandscape(scene:T.Scene,stage:OutdoorStage){
  const group=new T.Group();group.name='天目山 · 山口至老树';scene.add(group)
  const maps=forestMaps()
  const {map}=maps
  const textures=new Set<T.Texture>()
  const solid=new T.MeshStandardMaterial({color:'#ffffff',roughness:.83})
  const props = new Props(group)
  const models=specimens(group,props,maps,stage)
  const ready=Promise.all([maps.ready,models.ready]).then(()=>{})
  const {bark, broadLeaves, needleLeaves, realTree, backdrop, finishRoots} = forestKit(stage,props,maps,soil)
  const forestRandom = random(8242)
  for (let i = 0; i < 4200; i++) {
    const x = (forestRandom() - .5) * 182, z = (forestRandom() - .5) * 152 - 8
    const outside = Math.max(bounds.west - x, x - bounds.east, bounds.north - z, z - bounds.south)
    if (outside < 4 || Math.abs(x - riverX(z)) < 2.7 || noise(x * .088, z * .094) < .18) continue
    const tall = noise(x * .12 + .7, z * .12)
    const h = 3.1 + forestRandom() * 5.1 + tall * 2.7
    const width = h * (.63 + forestRandom() * .21)
    const kind = forestRandom() + .14 * (tall - .5)
    const tint = new T.Color().setHSL(.32 + forestRandom() * .12, .08 + forestRandom() * .12, .71 + forestRandom() * .19)
    backdrop(x,z,h,width,kind,tint,forestRandom()*Math.PI)
  }
  groveTrunks.forEach(({x, z, height}, i) => realTree(x, z, height, i))
  for (let i = 0; i < 96; i++) {
    const x = -44 + forestRandom() * 82, z = -43 + forestRandom() * 89
    const out = Math.max(bounds.west - x, x - bounds.east, bounds.north - z, z - bounds.south)
    if (out > .6 && out < 9 && Math.abs(x - riverX(z)) > 2.6) realTree(x, z, 5.8 + forestRandom() * 4.5, i, undefined, true)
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
  const water=creekDetails(props,textures,map,soil,trailDistance,noise,stage,models)
  leafLitter(water.ground.material,maps,true)
  stage.surfaces.apply(water.ground.material,'soil')
  group.add(water.mesh,water.ground,water.cascade)
  const base=(x:number,z:number,dy=0)=>v(x,terrainY(x,z)+dy,z)
  // One mapped trunk stands on an outcrop beside the channel. Expose its
  // granite footing and coarse roots instead of letting it rise from open water.
  groveTrunks.filter(t=>Math.abs(t.x-riverX(t.z))<1.8).forEach(tree=>{
    for(let j=0;j<4;j++){
      const a=j*2.4,p=base(tree.x+Math.cos(a)*.31,tree.z+Math.sin(a)*.29)
      props.add(water.shelves[j%3]!,water.stone,p.add(v(0,.17+.06*(j%2),0)),[1.32,1.07,1.28],
        j%2?'#adb4a2':'#b5b293',new T.Euler(-.06,a,.09))
    }
  })
  buildValleyLandmarks(group, props, solid, maps, stage)
  finishRoots()
  props.finish(stage)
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
  return {ready,dispose(){models.dispose();disposeWoodland(group,maps,water.mesh,textures)}}
}
