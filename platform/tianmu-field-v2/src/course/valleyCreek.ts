import * as T from 'three'
import { gatePavers } from './valleyPaving'
import { createCascade } from '../rendering/outdoor/cascade'
import type { OutdoorStage } from '../rendering/outdoor'
import { herbBeds } from '../rendering/woodland/habitat'
import { floweringShoot } from '../rendering/woodland/blossoms'
import { botanicalLeaves } from '../rendering/woodland/foliage'
import { meadowGeometry, duffDrift, groundLeaves, borderPlants } from '../rendering/woodland/floor'
import { bambooCulms, bounds, crossings, fenceRadius, fencePosts, tabletObstacle, groveTrunks, paths, places, riverX, terrainY, waterY } from './valleyLayout'
import { random } from '../rendering/woodland/trees'
import type { Pt } from '../rendering/woodland/trees'
import { bedRotation, riverRock, washGravel } from '../rendering/woodland/stone'
import type { Specimens } from '../rendering/woodland/specimens'
import type { Props } from '../rendering/woodland/batches'

type Field = (x: number, z: number) => number
type Maps = (file: string, material: T.MeshStandardMaterial, normal?: boolean) => void
interface Batches {
  add(geometry: T.BufferGeometry, material: T.Material, position: T.Vector3,
    scale: Pt, tint: T.Color | string, rotation?: T.Euler | T.Quaternion): void
}

const tau = Math.PI * 2
const { smoothstep, lerp } = T.MathUtils
const point = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const nearCrossing = (z: number) => crossings.some(c => Math.abs(c.z - z) < c.halfWidth + .12)

// Bake small contact shadows into one channel for the entire clearing. This
// also grounds the stones at school quality, where dynamic shadows are off.
function contactField() {
  const size = 768, steps = size / 64
  const data = new Uint8Array(size * size).fill(255)
  const texture = new T.DataTexture(data, size, size, T.RedFormat)
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  function dab(p: T.Vector3, radius: number, strength: number) {
    const u = (p.x + 32) * steps, v = (p.z + 32) * steps
    const r = Math.max(1.25, radius * steps)
    const top = Math.max(1,Math.floor(v-r)), left = Math.max(1,Math.floor(u-r))
    for (let y = top; y <= v+r && y < size-1; y++) {
      for (let x = left; x <= u+r && x < size-1; x++) {
        const d = ((x+.5-u)**2 + (y+.5-v)**2) / (r*r)
        if (d < 1) {
          const i = y*size+x
          data[i] = Math.min(data[i], 255 * (1 - strength * (1-d)**2))
        }
      }
    }
  }
  return { texture, dab }
}

// Concentrate triangles where the ground intersects the water and the walking route.
// The distant hills are part of this mesh as well, so the contours meet without seams.
function subdivide(sections: number[][]) {
  const result: number[] = []
  for (const [a, b, n] of sections) {
    for (let i = 0; i < n; i++) result.push(lerp(a, b, i / n))
  }
  result.push(sections[sections.length - 1][1])
  return result
}

function valleyGround(map: Maps, soil: Field, trail: Field, noise: Field, shade: T.Texture) {
  const across = subdivide([[-108,-24,31],[-24,-4,39],[-4,4,43],[4,27,44],[27,108,31]])
  const along = subdivide([[-101,-26,32],[-26,33,138],[33,89,24]])
  const positions: number[] = [], uv: number[] = [], colors: number[] = [], faces: number[] = []
  const layer: number[] = []
  const olive = new T.Color('#859353'), fir = new T.Color('#385941')
  const stone = new T.Color('#72796e'), sediment = new T.Color('#687968')
  const color = new T.Color()
  for (let j = 0; j < along.length; j++) {
    const z = along[j]
    const mid = riverX(z)
    for (let i = 0; i < across.length; i++) {
      const x = mid + across[i], y = soil(x,z)
      const wet = y - waterY(z)
      const brush = noise(x * .49, z * .45)
      const broad = noise(x * .17, z * .17)
      const distance = Math.abs(x) < 28 && Math.abs(z) < 32 ? trail(x,z) : 40
      const grade = Math.hypot(soil(x + .45,z) - y, soil(x,z + .45) - y)
      const riverEdge = 1 - smoothstep(wet, .0, .59)
      const shade = smoothstep(Math.abs(across[i]), 1.9, 3.55)
      color.copy(fir).lerp(olive, .12 + .86 * broad)
        .lerp(stone, smoothstep(grade, .19, .72) * .86)
        .lerp(sediment, Math.max(riverEdge, 1 - shade) * .85)
        .multiplyScalar((.76 + .48 * brush) * (1 - .32 * Math.exp(-Math.abs(wet) * 4)))
      const gravel = distance + (brush - .5) * .43 + (broad - .5) * .22
      positions.push(x,y,z)
      colors.push(color.r, color.g, color.b)
      layer.push(Math.min(gravel, 3.5), .68 + broad * .47, wet)
      uv.push(x * .34, z * .34)
      const n = j * across.length + i
      if (j && i) {
        const prev = n - across.length
        faces.push(prev - 1, n - 1, prev, n - 1, n, prev)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('layer', new T.Float32BufferAttribute(layer,3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .97 })
  map('cedar-study/ground.jpg', material)
  map('cedar-study/ground-n.jpg', material, true)
  material.onBeforeCompile = shader => {
    shader.uniforms.contactMap = {value:shade}
    shader.vertexShader = 'attribute vec3 layer; varying vec3 soilLayer; varying vec2 contactUv;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n soilLayer = layer; contactUv = position.xz / 64. + .5;')
    shader.fragmentShader = 'uniform sampler2D contactMap; varying vec3 soilLayer; varying vec2 contactUv;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        float shade = 1.;
        float roughEdge = 0.;
        #ifdef USE_MAP
          vec3 detail = texture2D(map, vMapUv).rgb;
          vec3 drift = texture2D(map, mat2(.37,.32,-.32,.37)*vMapUv).rgb;
          float grain = dot(detail,vec3(.35,.54,.11));
          shade = clamp(.46 + 2.16 * grain + 1.15 * drift.g, .5, 1.68);
          roughEdge = clamp(.68 * (grain - .17) + .74 * (drift.g - .17), -.3, .3);
        #endif
        float path = 1. - smoothstep(.72,1.43,soilLayer.x + roughEdge);
        path *= smoothstep(.08,.47,soilLayer.z);
        vec3 worn = vec3(.255,.169,.088) * soilLayer.y;
        diffuseColor.rgb = mix(diffuseColor.rgb, worn, path) * shade * texture2D(contactMap,contactUv).r;
      `)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(.34,roughnessFactor,smoothstep(.0,.32,abs(soilLayer.z)));
      `)
  }
  const mesh = new T.Mesh(geometry, material)
  mesh.receiveShadow = true
  mesh.name = '山径 · 苔土与潮湿的溪岸'
  return mesh
}

function valleyWater(stage: OutdoorStage, eddies: T.Vector3[]) {
  const geometry = new T.PlaneGeometry(4.7, 96, 22, 487)
  geometry.rotateX(-Math.PI/2)
  const positions = geometry.getAttribute('position')
  const shore = new Float32Array(positions.count*2)
  // Only evaluate the small longitudinal window reached by a stone. In
  // plan view the foam parts at its upstream shoulder, then the two tails
  // bend back towards one another following the local stream centreline.
  const rows=Array.from({length:11},()=>[] as T.Vector3[])
  for(const rock of eddies){
    const first=Math.max(0,Math.floor((rock.z+47)/10))
    const last=Math.min(rows.length-1,Math.floor((rock.z+50)/10))
    for(let i=first;i<=last;i++)rows[i]!.push(rock)
  }
  for (let i = 0; i < positions.count; i++) {
    const z = positions.getZ(i), x = riverX(z) + positions.getX(i)
    const y = waterY(z) + .019
    shore[i*2] = y - terrainY(x,z)
    let wake = 0
    for(const rock of rows[Math.floor((z+48)/10)]!){
      const dz=z-rock.z,r=rock.y
      if(dz < -r-.22 || dz>1.7 || Math.abs(x-rock.x)>1.3)continue
      const dx=Math.abs(x-rock.x-(riverX(z)-riverX(rock.z)))
      const collar=1-smoothstep(Math.abs(Math.hypot(dx,dz)-r),.04,.27)
      const f=smoothstep(dz,0,.43+1.63*r)
      const shoulder=Math.abs(dx-(1.07-.59*f)*r)
      const slip=(1-smoothstep(shoulder,.046,.21))*smoothstep(dz,-.11,.23)*(1-f)
      wake=Math.max(wake,.86*collar+.34*slip,slip)
    }
    shore[i*2+1] = wake
    positions.setXYZ(i,x,y,z)
  }
  geometry.setAttribute('shore', new T.BufferAttribute(shore,2))
  geometry.computeBoundingSphere()
  const level = (z:number) => waterY(z)+.019
  const plane = new T.Plane().setFromCoplanarPoints(
    point(0,level(0),0),point(0,level(1),1),point(1,level(0),0))
  const mesh = stage.addWater(geometry,{plane,flow:[.04,.39],ripples:.99})
  mesh.name='东苕溪源 · 晨光下的浅滩'
  return {mesh}
}

function trailPaving(props:Batches, stone:T.Material, soil:Field, rng:()=>number){
  const blocks=[riverRock(510,false),riverRock(172,true)]
  for(const path of paths)for(let i=1;i<path.length;i++){
    const [x0,z0]=path[i-1], [x1,z1]=path[i]
    const dist=Math.hypot(x1-x0,z1-z0)
    const dx=(x1-x0)/dist,dz=(z1-z0)/dist
    const yaw=Math.atan2(dx,dz)
    for(let t=.25;t<dist;t+=.44+rng()*.24){
      const offset=(rng()-.5)*.66
      const x=x0+t*dx+offset*dz, z=z0+t*dz-offset*dx
      if(Math.abs(x-riverX(z))<3.79 || rng()<.19)continue
      const slopeX=(soil(x+.21,z)-soil(x-.21,z))/.42
      const slopeZ=(soil(x,z+.21)-soil(x,z-.21))/.42
      const tilt=new T.Quaternion().setFromUnitVectors(point(0,1,0),point(-slopeX,1,-slopeZ).normalize())
      tilt.multiply(new T.Quaternion().setFromAxisAngle(point(0,1,0),yaw+(rng()-.5)*.46))
      const tint=new T.Color('#a39983').multiplyScalar(.65+rng()*.45)
      const width=.52+rng()*.74
      const block=blocks[rng()<.17?1:0],h=.14+rng()*.037,d=.43+rng()*.23
      // Keep the random stream stable for all other paths.
      if(z>13.8)continue
      props.add(block,stone,point(x,soil(x,z)-.058,z),[width,h,d],tint,tilt)
    }
  }
}

function growBankPlants(props:Batches, soil:Field, trail:Field, noise:Field, stage:OutdoorStage,models:Specimens,batches:Props) {
  const rng=random(30473)
  const grass=meadowGeometry('grass',410)
  const {ferns,frond}=models
  batches.detail(grass,{distant:meadowGeometry('grass',410,true),radius:6,limit:24})
  const flowers=meadowGeometry('flower',5)
  batches.detail(flowers,{radius:0,limit:24})
  const leaves=groundLeaves(stage)
  borderPlants({add:props.add,detail:batches.detail.bind(batches)},leaves,soil,(x,z)=>{
    const edge=trail(x,z), water=Math.abs(x-riverX(z))
    if(edge<.83||water<1.84||(water<4&&nearCrossing(z)))return 0
    const bank=1-smoothstep(water,2.5,3.3)
    const path=1-smoothstep(edge,1.9,3.4)
    return (.45*path+.92*bank+.14)*smoothstep(noise(x*.88,z*.88),.17,.65)
  },bounds,1907)
  for(let i=0;i<5350;i++) {
    const z=-26+rng()*59
    const x=i<1130 ? riverX(z)+(rng()<.5?1:-1)*(2.2+1.64*rng()) : -26+rng()*47
    const dist=trail(x,z)
    const bank=Math.abs(x-riverX(z))
    if(dist<1.08+rng()*.28 || bank<2.07 || (bank<3.85 && nearCrossing(z)))continue
    const patch=noise(x*.65,z*.65)
    if(patch<.32 || (dist>4.5 && rng()>.58))continue
    const kind=patch>.61&&rng()<.087?flowers:rng()<(bank<3.5?.15:.066)?ferns[i%4]!:grass
    const fern=kind!==grass&&kind!==flowers
    const scale=(.29+.92*rng())*(fern?1.29:1)
    const tint=new T.Color().setScalar(.64+rng()*.50)
    props.add(kind,fern?frond:leaves,point(x,soil(x,z)-(fern?.006:.035),z),
      [scale*1.15,scale*(fern?1.22:1.03),scale*1.15],tint,new T.Euler(0,rng()*tau,0))
  }
  for(let i=0;i<72;i++){
    const z=-29+rng()*5.1, side=rng()<.5?-1:1
    const x=riverX(z)+side*(2.22+rng()*2.54)
    const size=.72+rng()*.92
    props.add(ferns[i%4]!,frond,point(x,soil(x,z)-.04,z),[size,size,size],
      '#c3c989',new T.Euler(0,rng()*tau,0))
  }
  // Local cover at the patch edge and on the otherwise bare east bank.
  // Keep foliage below the camera and off both bridge entries.
  const fringe=random(772)
  function fringeFern(x:number,z:number,index:number){
    if(trail(x,z)<1.07)return
    const size=.47+.43*fringe()
    props.add(ferns[index%4]!,frond,point(x,soil(x,z)-.032,z),[size,size*.94,size],
      '#b3bea4',new T.Euler(0,fringe()*tau,0))
  }
  bambooCulms.forEach(({x,z},i)=>{
    const d=fringe()*tau
    fringeFern(x+.42*Math.cos(d),z+.42*Math.sin(d),i)
  })
  for(let i=0;i<15;i++){
    const z=6.1+.19*i+.34*fringe()
    const x=riverX(z)+2.21+.59*fringe()
    if(i%3===0)fringeFern(x,z,i)
    const s=.61+.53*fringe()
    props.add(grass,leaves,point(x,soil(x,z)-.024,z),[s,s,s],'#b9c88f',new T.Euler(0,fringe()*tau,0))
  }
  const petals=botanicalLeaves(stage)
  herbBeds({add:props.add,detail:batches.detail.bind(batches)},petals,soil,(x,z)=>{
    const offset=Math.abs(x-riverX(z)),edge=trail(x,z)
    if(offset<1.86||edge<1.12||offset<4&&nearCrossing(z))return 0
    const light=smoothstep(noise(.41*x+.39,.43*z-.14),.24,.69)
    const moist=1-smoothstep(offset,2.67,4.1)
    return .086+.82*moist+.55*light*smoothstep(edge,1.19,2.19)
  },bounds,8501)
  const shrubs=[5208,1771,7826].map(seed=>batches.detail(floweringShoot(seed),{
    radius:5.1,distant:floweringShoot(seed,true),
  }))
  const blooms = random(7871)
  for (const [x,z] of [[2.45,26.4],[-5.95,23.3],[3.22,21.8],[-6.4,14.8],[.3,6.4],[-8.4,2.2],
    [-8.5,6.15],[14.53,8.3],[9,5.6],[-10.18,-11.24],[-17.9,-10.6],[-3.07,-5.1],[-19.8,-18.95]]) {
    for (let j=0; j<5; j++) {
      const u = x + (blooms()-.5)*1.48, w = z + (blooms()-.5)*1.64
      if (trail(u,w) < 1.28 || Math.abs(u-riverX(w)) < 1.93) continue
      const s = .48 + blooms()*.64
      props.add(shrubs[j%shrubs.length]!, petals, point(u,soil(u,w)-.033,w), [s,s,s],
        j%3 ? '#fff6e6' : '#d9e8fb', new T.Euler(0,blooms()*tau,0))
    }
  }
  const drift=batches.detail(duffDrift(),{radius:0,limit:7.8})
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const deposit=(x:number,z:number)=>{
    const edge=trail(x,z)
    if(edge<.54||Math.abs(x-riverX(z))<3.46)return
    const angle=rng()*tau, scale=.73+.52*rng()
    const tone=new T.Color('#bead8e').lerp(new T.Color('#fff5db'),rng())
    batches.add(drift,material,point(x,soil(x,z)+.009,z),[scale,scale,scale],tone,
      bedRotation(soil,x,z,.21,new T.Euler(0,angle,0)))
  }
  // Pockets collect around woody obstructions and trail margins. The
  // high-frequency geometry clips away before the tiled duff does.
  for(const {x,z,r} of [...groveTrunks,{x:places.king[0],z:places.king[1],r:.79}]){
    for(let i=0;i<17;i++){
      const a=i*2.4+rng()*.53, d=r*(1.45+rng()*1.64)
      deposit(x+Math.cos(a)*d,z+Math.sin(a)*d)
    }
  }
  for(let i=0;i<940;i++){
    const x=rng()*40-23,z=rng()*49-21
    if(trail(x,z)<1.84&&noise(x*1.48,z*1.72)>.39)deposit(x,z)
  }
}

// A low, two-drop cascade hides the head of the channel where the valley rises.
function springHead(batches:Batches, stones:T.BufferGeometry[], material:T.Material,
  soil:Field, stage:OutdoorStage) {
  const rand=random(26158)
  const outcrop=(dx:number,z:number,width:number,top:number,depth:number)=>{
    const x=riverX(z)+dx
    const anchor=Math.min(soil(x,z),top-.54)-.33
    const height=Math.max(.95,(top-anchor)*.95)
    batches.add(stones[rand()<.55?1:0],material,point(x,top-.40*height,z),
      [width,height,depth], new T.Color('#8d9e90').multiplyScalar(.68+rand()*.44),
      new T.Euler(.035,rand()*.47-.25,rand()*.08))
  }
  for(let i=-3;i<=3;i++) {
    outcrop(i*1.3,-30.1,2.8,3.6+rand()*.8,3.2)
    outcrop(i*1.2,-28.87,1.95,2.61+rand()*.25,2.2)
    outcrop(i*1.2,-27.4,1.64,1.21+rand()*.18,1.9)
  }
  for(const side of [-1,1]){
    for(let i=0;i<26;i++){
      const z=-25.1-5.5*rand()
      const dx=side*(1.31+rand()*2.3)
      const level=1.04+(-z-25.1)*.52+rand()*1.2
      outcrop(dx,z,.86+rand()*1.07,level,1.42+rand()*.61)
    }
  }
  const strips=[[-.72,.21],[-.4,.28],[.0,.62],[.48,.34],[.84,.15]].map(([offset,width])=>{
    const drift=rand()*.34
    const path=Array.from({length:49},(_,i)=>{
      const t=i/48,z=-29.36+(4.27+drift)*t
      const high=1-smoothstep(t,.23+drift*.09,.52)
      const low=1-smoothstep(t,.60+drift*.09,.94)
      const y=waterY(z)+.038+high*1.52+low*1.08
      return point(riverX(z)+offset+.083*Math.sin(t*8.4+drift),y,z)
    })
    return {path,width:width*1.13,impacts:[25,45]}
  })
  const cascade=createCascade(stage,strips)
  cascade.name='溪源石壁 · 跌水'
  return cascade
}

export function creekDetails(batches: Props, textures: Set<T.Texture>, map: Maps,
  soil: Field, distance: Field, noise: Field, stage:OutdoorStage,models:Specimens) {
  const trail:Field=(x,z)=>z>25 ? Math.abs(x-.32*Math.min(z-25,1.8)) : distance(x,z)
  const stone=new T.MeshStandardMaterial({vertexColors:true, roughness:.79})
  const shadow=contactField()
  // Bake a narrow contact strip along each actual chord, not a circular
  // ring crossing the projection of the square plinths.
  fencePosts.forEach(([x,z],i)=>{
    const [bx,bz]=fencePosts[(i+1)%fencePosts.length]!
    for(let k=0;k<8;k++)shadow.dab(point(x+(bx-x)*k/8,0,z+(bz-z)*k/8),.39,.52)
  })
  shadow.dab(point(tabletObstacle.x,0,tabletObstacle.z),.5,.84)
  const props:Batches={
    add(geometry,material,position,scale,tint,rotation){
      if (material===stone || material===models.stone) shadow.dab(position,Math.max(scale[0],scale[2])*.78,.84)
      else if (position.y!==0) {
        // Cull only the foliage intersecting the real footprint after
        // generation: seeds for other plants remain unchanged.
        const {x,z}=position
        const d=Math.hypot(x-places.king[0],z-places.king[1])
        if(Math.abs(d-fenceRadius+.10)<.40+.16*scale[0]||
           Math.hypot(x-tabletObstacle.x,z-tabletObstacle.z)<.85)return
        shadow.dab(position,scale[0]*.31,.59)
      }
      batches.add(geometry,material,position,scale,tint,rotation)
    }
  }
  map('cedar-study/slate.jpg',stone)
  map('cedar-study/slate-n.jpg',stone,true)
  stage.surfaces.apply(stone,'rock')
  const rocks=[riverRock(72,false),riverRock(1251,true)]
  const shelves=models.stones
  const rng=random(5491)
  const eddies:T.Vector3[]=[]
  // Armour the foot of the stream-side gate pier. Reuse CC0 scanned stones;
  // keep the apron below the entrance bench and outside playable ground.
  const apron=random(47112)
  for(let i=0;i<16;i++){
    const a=i*2.4, radius=.47+.32*apron()
    const x=-2.12+Math.sin(a)*radius, z=24.47+Math.cos(a)*radius
    if(x-riverX(z)>1.46)continue
    const size=.36+.35*apron()
    const y=waterY(z)-.14+apron()*.16
    props.add(shelves[i%6]!,models.stone,point(x,y,z),[size,.48+size*.38,size*1.05],
      '#b7bc9d',new T.Euler(.16*apron(),a,-.25*apron()))
    if(i%3===0)eddies.push(point(x,size*.36,z))
  }
  // Broken schist outcrops occur in groups and jut out of the bank in ledges.
  for (const [z0,side] of [[21,-1],[17,1],[12,-1],[8,-1],[1,1],[-5,-1],[-12,1],[-17,-1],[-25,1]]) {
    for(let i=0;i<9;i++) {
      const z=z0+(rng()-.5)*3.55
      const x=riverX(z)+side*(1.69+rng()*.96)
      const size=.42+rng()*.91
      const y=soil(x,z)-.06-.066*size
      props.add(shelves[(i+Math.abs(z0))%6],models.stone,point(x,y,z),[size, .58+size*.36, size*1.41],
        new T.Color('#c1d0cf').multiplyScalar(.8+rng()*.32),
        bedRotation(soil,x,z,size,new T.Euler(rng()*.21,.44+rng()*.71,-side*.09)))
      if(y-waterY(z)<.12)eddies.push(point(x,size*.55,z))
    }
  }
  // Scoured bank, downstream from the east abutment. Reuse the scanned
  // shelves and existing sedges; keep this seed independent of the trail.
  const bar=random(513)
  for(const [start,span] of [[6.09,1.46],[8.16,1.01],[10.94,1.82]]){
    for(let j=0;j<8;j++){
      const z=start+span*bar(),x=riverX(z)+1.61+.75*bar()
      const size=(.39+.57*bar())*(j<3?1.12:.66)
      const y=soil(x,z)-.13*size
      props.add(shelves[j%6]!,models.stone,point(x,y,z),[size,.79*size,1.27*size],
        new T.Color('#bac8b7').multiplyScalar(.75+.24*bar()),
        bedRotation(soil,x,z,size,new T.Euler(-.09,.52*bar(),-.17)))
      if(Math.abs(y-waterY(z))<.32*size)eddies.push(point(x,.48*size,z))
    }
  }
  for(let i=0;i<765;i++) {
    const z=rng()*70-33,sign=rng()<.5?1:-1
    const x=riverX(z)+sign*(i<410?1.42+rng()*1.18:rng()*2.36)
    if(nearCrossing(z))continue
    const y=soil(x,z), bed=y-waterY(z)
    const size=.095+rng()**2*(i<410?.81:.42)
    const rise=size*(.41+rng()*.49)
    const moss=bed>-.08 && rng()<.44
    const tint=new T.Color('#c4d3cc').multiplyScalar(.59+rng()*.55)
    const eroded=size>.41
    const pose=bedRotation(soil,x,z,size,new T.Euler(.06,rng()*tau,rng()*.18))
    // Raised bank stones belong on the stream side, not through the new slabs.
    if(z>14 && z<27.9 && x>riverX(z) && trail(x,z)<.80+size*.74)continue
    props.add(eroded?shelves[i%6]:rocks[moss?1:0],eroded?models.stone:stone,
      point(x,y-.079*rise,z),[size*1.33,rise,size],tint,pose)
    if(bed<.03 && bed+rise*.49>-.07)eddies.push(point(x,size*.45,z))
  }
  for(let i=0;i<44;i++) {
    const z=rng()*54-23
    if(nearCrossing(z))continue
    const x=riverX(z)+(rng()-.5)*2.55
    const size=rng()*.46+.45
    const rise=waterY(z)-.32+rng()*.13
    props.add(rocks[0],stone,point(x,rise,z),[size,.84,size*1.30],'#85877c',new T.Euler(.15,rng()*tau,.12))
    eddies.push(point(x,size*.48,z))
  }
  for(const dx of [-.78,0,.66])eddies.push(point(riverX(-25.45)+dx,.75,-25.45))
  const gravel={add:props.add,detail:batches.detail.bind(batches)}
  for(const side of [-1,1]){
    washGravel(gravel,stone,soil,(_,z)=>waterY(z),t=>{
      const z=t*56-25,x=riverX(z)
      if(!nearCrossing(z))return [x+side*.88,z,x+side*3.56,z]
    },128,186+side)
  }
  const water=valleyWater(stage,eddies)
  const cascade=springHead(props,shelves,models.stone,soil,stage)
  trailPaving(props,stone,soil,rng)
  growBankPlants(props,soil,trail,noise,stage,models,batches)
  const gate=gatePavers(stone,shadow.dab,soil)
  shadow.texture.needsUpdate=true
  textures.add(shadow.texture)
  const ground=valleyGround(map,soil,trail,noise,shadow.texture)
  // Reuse the already-compiled instancing shader; the paving never casts
  // a shadow on itself. Only one batch and no extra texture downloads.
  gate.geometry.userData.noShadow=true
  gate.geometry.name=gate.name
  batches.add(gate.geometry,stone,point(0,0,0),[1,1,1],'#ffffff')
  return {...water,ground,cascade,stone:models.stone,shelves}
}
