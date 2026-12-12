import * as T from 'three'
import { crossings, paths, riverX, terrainY, waterY } from './valleyLayout'
import { random, Sculpture } from './valleyScenery'
import type { Pt } from './valleyScenery'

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

// A small periodic height field supplies smooth normals for two downstream wave trains.
function makeRipples() {
  const side = 128
  const bytes = new Uint8Array(side * side * 4)
  const rand = random(7611)
  const waves = Array.from({length: 16}, (_,i) => ({
    u: Math.round(rand() * (i+4) - i/2 - 1), v: 2 + Math.round(rand() * i),
    phase: rand() * tau, amplitude: .87 / (2+i),
  }))
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    let a = 0, b = 0, c = 0
    for (const wave of waves) {
      const angle = tau * (x * wave.u + y * wave.v) / side + wave.phase
      const slope = Math.cos(angle) * wave.amplitude
      a += slope * wave.u
      b += slope * wave.v
      c += Math.sin(angle) * wave.amplitude
    }
    const n = 4 * (y*side+x)
    bytes[n] = 128 + 126 * Math.tanh(a * .55)
    bytes[n+1] = 128 + 126 * Math.tanh(b * .32)
    bytes[n+2] = 128 + 126 * Math.tanh(c * 1.29)
    bytes[n+3] = 255
  }
  const texture = new T.DataTexture(bytes, side, side)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipMapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

function valleyWater(textures: Set<T.Texture>, eddies: T.Vector3[]) {
  const ripples = makeRipples()
  textures.add(ripples)
  const material = new T.ShaderMaterial({
    side: T.FrontSide, transparent: true, depthWrite: false,
    uniforms: { time: {value:0}, waves:{value:ripples} },
    vertexShader: `
      attribute vec2 shore;
      varying vec2 shoreline;
      varying vec3 river;
      void main(){
        shoreline=shore;
        river=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 shoreline;
      varying vec3 river;
      uniform float time;
      uniform sampler2D waves;
      void main(){
        vec2 w=river.xz;
        vec3 a=texture2D(waves, mat2(.27,.063,-.073,.18)*w - vec2(.031,.045)*time).rgb-.5;
        vec3 b=texture2D(waves, mat2(.45,-.31,.21,.41)*w + a.xy*.045 - vec2(.078,.108)*time).rgb-.5;
        vec3 c=texture2D(waves, vec2(1.31,1.54)*w + b.xy*.10 - vec2(.06,.28)*time).rgb-.5;
        float depth=smoothstep(.0,.49,shoreline.x);
        float rapids=shoreline.y;
        vec2 tilt=(a.xy*.094 + b.xy*.097 + c.xy*.056)*(1.+rapids*.57);
        vec3 N=normalize(vec3(tilt.x,1.,tilt.y+.014));
        vec3 V=normalize(cameraPosition-river);
        vec3 R=reflect(-V,N);
        float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
        float sun=clamp(dot(R,normalize(vec3(-.55,.72,-.67))),0.,1.);
        vec2 reflectionUv=vec2(w.x*.083,w.y*.057)+R.xz*.26+tilt*.16;
        vec3 trees=texture2D(waves,reflectionUv).rgb;
        float rim=smoothstep(.10,.44,shoreline.x+.025*b.x);
        float sky=smoothstep(.12,.69,R.y*.82+trees.z*.38+.08*a.x+.13*b.y)*rim;
        vec3 shade=mix(vec3(.011,.038,.031),vec3(.038,.11,.096),trees.x);
        vec3 reflection=mix(shade,vec3(.26,.47,.65),sky);
        vec3 bed=mix(vec3(.018,.052,.042),vec3(.008,.102,.104),depth);
        float bridge=1.-smoothstep(1.26,1.72,abs(w.y-4.19));
        vec3 water=mix(bed,reflection,.17+.49*fresnel+.13*sky);
        water*=.86 + a.z*.16 + b.z*.11 - bridge*.52;
        float crest=smoothstep(.28,.48,b.z+.61*c.z);
        float streak=smoothstep(.15,.41,a.z+.22*b.z);
        float edge=1.-smoothstep(.0,.19,shoreline.x+.065*b.z);
        float foam=(.60*rapids + edge*.17) * (.031 + .49*crest + streak*crest*.57);
        float sparkle=smoothstep(.48,.74,b.y+.82*c.x+.35*a.y)*smoothstep(-.25,.2,c.z);
        water+=vec3(1.,.88,.64) * (1.-bridge*.81)
          * (pow(sun,135.)*.23 + pow(sun,461.)*2.2 + sparkle*(.41+fresnel*.57));
        water=mix(water,vec3(.88,1.,.91),min(1.,foam));
        gl_FragColor=vec4(water, clamp(.48+.19*depth+.25*fresnel+foam+.27*sparkle,.08,.96));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const geometry = new T.PlaneGeometry(4.7, 96, 22, 487)
  geometry.rotateX(-Math.PI/2)
  const positions = geometry.getAttribute('position')
  const shore = new Float32Array(positions.count*2)
  for (let i = 0; i < positions.count; i++) {
    const z = positions.getZ(i), x = riverX(z) + positions.getX(i)
    const y = waterY(z) + .019
    shore[i*2] = y - terrainY(x,z)
    let wake = 0
    for (const rock of eddies) {
      const dz = z-rock.z
      if (dz < -1 || dz > 1.6) continue
      const dx = x-rock.x
      const dist = Math.hypot(dx, dz * (dz>0 ? .62 : 1))
      wake = Math.max(wake, 1 - smoothstep(dist, rock.y*.67, rock.y+.25))
    }
    shore[i*2+1] = wake
    positions.setXYZ(i,x,y,z)
  }
  geometry.setAttribute('shore', new T.BufferAttribute(shore,2))
  geometry.computeBoundingSphere()
  const mesh = new T.Mesh(geometry,material)
  mesh.name='东苕溪源 · 晨光下的浅滩'
  return {mesh,mat:material}
}

// Each weathered block has a broad shelf, a bevel and a narrower mossy top.
// Different textures span the bevels, so light catches steps and wet edges.
export function riverRock(seed:number, moss:boolean) {
  const rnd=random(seed), rock=new Sculpture(), sides=8
  const shape=Array.from({length:sides},(_,i)=>{
    const angle=i*tau/sides+.16*rnd()
    const radius=.43+.13*rnd()
    return point(Math.cos(angle)*radius,.18*rnd(),Math.sin(angle)*radius)
  })
  const base=new T.Color('#626a68'), top=new T.Color(moss?'#9eab66':'#d4cdb8')
  for(const [ring,ratio] of [.84,1,.93,.72].entries()){
    for(let i=0;i<sides;i++){
      const pt=shape[i]
      const rise=[-.8,-.09,.26,.37][ring]+pt.y
      const tint=base.clone().lerp(top,ring/3).multiplyScalar(.84+rnd()*.27)
      const vertex=point(pt.x*ratio,rise,pt.z*ratio)
      const n=rock.vertex(vertex,tint,vertex.x+.5+rise*.19,vertex.z+.5+rise*.12)
      const next=i===sides-1?n-sides+1:n+1
      if(ring)rock.quad(n-sides,n,next,next-sides)
    }
  }
  const cap=rock.vertex(point(0,.50,0),top,.5,.5)
  for(let i=0;i<sides;i++)rock.face(cap,3*sides+(i+1)%sides,3*sides+i)
  const geo=rock.bake()
  geo.userData.noShadow = true
  return geo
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
      props.add(blocks[rng()<.17?1:0],stone,point(x,soil(x,z)-.058,z),
        [width,.14+rng()*.037,.43+rng()*.23],tint,tilt)
    }
  }
}

// Use curved physical blades for larger plants and a few strips of varying
// heights for each grass clump. Both receive shadows and share a wind uniform.
function meadowGeometry(kind:'grass'|'fern'|'flower',seed:number){
  const plant=new Sculpture(), rng=random(seed)
  const base=new T.Color('#385331')
  const tip=new T.Color(kind==='fern'?'#b4ca75':'#b2bd61')
  const count=kind==='grass'?9:kind==='fern'?5:6
  for(let i=0;i<count;i++){
    const angle=i*2.4
    const d=point(Math.cos(angle),0,Math.sin(angle)), side=point(-d.z,0,d.x)
    const height=.21+.24*rng(), reach=.086+.24*rng()
    const start=d.clone().multiplyScalar(rng()*.15)
    const crown=start.clone().addScaledVector(d,reach)
    crown.y=height
    if(kind==='fern'){
      const curve=(t:number)=>{
        const node=start.clone().addScaledVector(d,t*.52)
        node.y=(height+.15)*Math.sin(1.97*t)
        return node
      }
      for(let j=0;j<6;j++){
        const t=(j+.12)/6, stem=curve(t), end=curve((j+1.12)/6)
        const tint=base.clone().lerp(tip,t*.72)
        plant.blade(stem,end,.008,tint)
        for(const s of [-1,1]) {
          const leaf=end.clone().addScaledVector(side,s*(.12-.081*t))
          leaf.y+=.036
          plant.blade(stem,leaf,.032-.018*t,tint,s*.32)
        }
      }
      continue
    }
    const width= .006+rng()*.012, mid=start.clone().lerp(crown,.54)
    mid.y+=height*.19
    const color=base.clone().lerp(tip,.55)
    const a=plant.vertex(start.clone().addScaledVector(side,-width),base)
    const b=plant.vertex(start.clone().addScaledVector(side,width),base)
    const c=plant.vertex(mid.clone().addScaledVector(side,width*.78),color)
    const e=plant.vertex(mid.clone().addScaledVector(side,-width*.78),color)
    const f=plant.vertex(crown,tip)
    plant.quad(a,b,c,e)
    plant.face(e,c,f)
    if(kind==='flower' && i<4){
      const warm=new T.Color(i%3===1?'#ffbd52':'#fff3c5')
      for(let j=0;j<5;j++){
        const dir=j*tau/5
        const petal=crown.clone().add(point(.047*Math.cos(dir),.015,.047*Math.sin(dir)))
        plant.blade(crown,petal,.019,warm)
      }
    }
  }
  const geometry=plant.bake()
  geometry.userData.noShadow=true
  geometry.userData.sector=kind==='grass'?25:0
  return geometry
}

// Small azalea clusters on the banks break up the broad dark masses of the cedars.
function floweringShoot() {
  const shrub = new Sculpture(), rand = random(5208)
  for (let i = 0; i < 11; i++) {
    const a = i * 2.399, radius = .08 + rand() * .38
    const base = point(Math.cos(a)*radius*.32, -.025, Math.sin(a)*radius*.32)
    const tip = point(Math.cos(a)*radius, .72-.52*radius+rand()*.15, Math.sin(a)*radius)
    shrub.tube([base, tip], [.012,.004], '#755039', 4)
    for (let j = 0; j < 12; j++) {
      const root = base.clone().lerp(tip,.22+j*.061)
      const angle = j*2.4+i
      const end = root.clone().add(point(Math.cos(angle)*.185,.08,Math.sin(angle)*.185))
      shrub.blade(root,end,.048,new T.Color(j<5?'#264e39':'#6b903e'),rand()-.55)
    }
    for (let k = 0; k < 3; k++) {
      const angle = k * 2.094 + i
      const corolla = tip.clone().add(point(Math.cos(angle)*.056,.008*k,Math.sin(angle)*.056))
      const tint = new T.Color(['#ff998d','#ffd3b0','#f36d72'][k]!)
      for (let petal = 0; petal < 5; petal++) {
        const dir = angle + petal * 1.257
        const edge = corolla.clone().add(point(Math.cos(dir)*.063,.028+.026*Math.sin(dir),Math.sin(dir)*.063))
        shrub.blade(corolla,edge,.036,tint,.22)
      }
    }
  }
  const sprig = shrub.bake()
  sprig.userData.noShadow = true
  sprig.userData.sector = 20
  return sprig
}

function growBankPlants(props:Batches, soil:Field, trail:Field, noise:Field, time:T.IUniform<number>) {
  const rng=random(30473)
  const grass=meadowGeometry('grass',410), fern=meadowGeometry('fern',63)
  const flowers=meadowGeometry('flower',5)
  const leaves=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.windTime=time
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 root = instanceMatrix[3].xz;
      float sway=sin(dot(root,vec2(1.52,.94))+1.32*windTime);
      transformed.xz+=vec2(.15,.09)*sway*position.y*position.y;
    `)
    // Broad, softly lit clumps retain their hue regardless of blade orientation.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(mix(normal,viewMatrix[1].xyz,.72));
    `)
  }
  for(let i=0;i<5350;i++) {
    const z=-26+rng()*59
    const x=i<1130 ? riverX(z)+(rng()<.5?1:-1)*(2.2+1.64*rng()) : -26+rng()*47
    const dist=trail(x,z)
    const bank=Math.abs(x-riverX(z))
    if(dist<1.08+rng()*.28 || bank<2.07 || (bank<3.85 && nearCrossing(z)))continue
    const patch=noise(x*.65,z*.65)
    if(patch<.32 || (dist>4.5 && rng()>.58))continue
    const kind=patch>.61&&rng()<.087?flowers:rng()<.048?fern:grass
    const scale=(.29+.92*rng())*(kind===fern?1.24:1)
    const tint=new T.Color().setScalar(.64+rng()*.50)
    props.add(kind,leaves,point(x,soil(x,z)-.035,z),
      [scale*1.6,scale,scale*1.6],tint,new T.Euler(0,rng()*tau,0))
  }
  for(let i=0;i<72;i++){
    const z=-29+rng()*5.1, side=rng()<.5?-1:1
    const x=riverX(z)+side*(2.22+rng()*2.54)
    const size=.72+rng()*.92
    props.add(fern,leaves,point(x,soil(x,z)-.076,z),[size,size,size],
      '#c3c989',new T.Euler(0,rng()*tau,0))
  }
  const bloom = floweringShoot()
  const blooms = random(7871)
  for (const [x,z] of [[2.45,26.4],[-5.95,23.3],[3.22,21.8],[-6.4,14.8],[.3,6.4],[-8.4,2.2],
    [-8.5,6.15],[14.53,8.3],[9,5.6],[-10.18,-11.24],[-17.9,-10.6],[-3.07,-5.1],[-19.8,-18.95]]) {
    for (let j=0; j<5; j++) {
      const u = x + (blooms()-.5)*1.48, w = z + (blooms()-.5)*1.64
      if (trail(u,w) < 1.28 || Math.abs(u-riverX(w)) < 1.93) continue
      const s = .48 + blooms()*.64
      props.add(bloom, leaves, point(u,soil(u,w)-.08,w), [s,s,s],
        j%3 ? '#fff6e6' : '#d9e8fb', new T.Euler(0,blooms()*tau,0))
    }
  }
  const litter=new Sculpture()
  for(let i=0;i<1450;i++){
    const x=rng()*40-23, z=rng()*49-21
    const dist=trail(x,z)
    if(dist>4.5 || dist<.59 || Math.abs(x-riverX(z))<3.6)continue
    const angle=rng()*tau, len=.06+rng()*.16
    const u=x+len*Math.cos(angle), w=z+len*Math.sin(angle)
    const color=new T.Color(['#bc7c37','#cd9d43','#95622d','#b3b04e'][i%4])
    litter.blade(point(x,soil(x,z)+.021,z),point(u,soil(u,w)+.026,w),len*.205,color,rng()*.61)
  }
  const fallen=litter.bake()
  fallen.userData.noShadow=true
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  props.add(fallen,material,point(0,0,0),[1,1,1],'#ffffff')
}

// A low, two-drop cascade hides the head of the channel where the valley rises.
function springHead(batches:Batches, stones:T.BufferGeometry[], material:T.Material,
  soil:Field, water:ReturnType<typeof valleyWater>) {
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
  const positions:number[]=[], coordinates:number[]=[], faces:number[]=[]
  for(const [offset,width] of [[-.72,.21],[-.4,.28],[.0,.62],[.48,.34],[.84,.15]]) {
    const start=positions.length/3
    const drift=rand()*.34
    for(let i=0;i<=36;i++){
      const t=i/36, z=-29.36+(4.27+drift)*t
      const high=1-smoothstep(t,.23+drift*.09,.52)
      const low=1-smoothstep(t,.60+drift*.09,.94)
      const y=waterY(z)+.032+high*1.52+low*1.08
      for(let j=0;j<=4;j++){
        const widthFactor=1+.36*t+.17*Math.sin(t*18+offset*11)
        const x=riverX(z)+offset+.083*Math.sin(t*8.4+drift)+(j/4-.5)*width*widthFactor
        positions.push(x,y+.036*Math.sin(j*2.21+drift*21+t*12),z+.079*Math.cos(x*11))
        coordinates.push(j/4,t)
        const idx=start+i*5+j
        if(i&&j)faces.push(idx-6,idx-1,idx-5,idx-1,idx,idx-5)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(coordinates,2))
  geometry.setIndex(faces)
  const spray=new T.ShaderMaterial({
    uniforms:water.mat.uniforms,
    transparent:true, depthWrite:false, side:T.DoubleSide,
    vertexShader:`
      varying vec2 stream;
      varying vec3 world;
      void main(){
        stream=uv;world=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D waves;
      uniform float time;
      varying vec2 stream;
      varying vec3 world;
      void main(){
        vec2 q=vec2(world.x*1.77,stream.y*1.43-time*.44);
        vec3 a=texture2D(waves,q).rgb;
        vec3 b=texture2D(waves,q*vec2(2.19,1.52)+a.xy*.058).rgb;
        float impact=1.-smoothstep(.0,.12,min(abs(stream.y-.49),abs(stream.y-.90)));
        float froth=smoothstep(.31,.88,a.r*.46+b.b*.54+.11*impact);
        float mist=smoothstep(-.06,.28,min(stream.x,1.-stream.x)+.23*(a.g-.5));
        float opacity=mist*(.39+.40*froth)*smoothstep(.0,.12,stream.y)*(1.-smoothstep(.85,1.,stream.y));
        gl_FragColor=vec4(mix(vec3(.048,.176,.171),vec3(.50,.76,.81),froth),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const mesh=new T.Mesh(geometry,spray)
  mesh.name='溪源石壁 · 跌水'
  return mesh
}

export function creekDetails(batches: Batches, textures: Set<T.Texture>, map: Maps,
  soil: Field, distance: Field, noise: Field) {
  const trail:Field=(x,z)=>z>25 ? Math.abs(x-.32*Math.min(z-25,1.8)) : distance(x,z)
  const stone=new T.MeshStandardMaterial({vertexColors:true, roughness:.79})
  const shadow=contactField()
  const props:Batches={
    add(geometry,material,position,scale,tint,rotation){
      if (material===stone) shadow.dab(position,Math.max(scale[0],scale[2])*.78,.84)
      else if (position.y!==0) shadow.dab(position,scale[0]*.31,.59)
      batches.add(geometry,material,position,scale,tint,rotation)
    }
  }
  map('story/atlas-slate.webp',stone)
  stone.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 detail=texture2D(map,vMapUv).rgb;
        float grain=dot(detail,vec3(.57,.34,.09));
        diffuseColor.rgb*=mix(vec3(.32,.4,.43),vec3(1.1,1.12,1.16),smoothstep(.055,.46,grain));
      #endif
    `)
  }
  const rocks=[riverRock(72,false),riverRock(1251,true)]
  const rng=random(5491)
  const eddies:T.Vector3[]=[]
  // Broken schist outcrops occur in groups and jut out of the bank in ledges.
  for (const [z0,side] of [[21,-1],[17,1],[12,-1],[8,-1],[1,1],[-5,-1],[-12,1],[-17,-1],[-25,1]]) {
    for(let i=0;i<9;i++) {
      const z=z0+(rng()-.5)*3.55
      const x=riverX(z)+side*(1.69+rng()*.96)
      const size=.42+rng()*.91
      const y=soil(x,z)-.10
      props.add(rocks[i%2],stone,point(x,y,z),[size, .58+size*.36, size*1.41],
        new T.Color('#9daba8').multiplyScalar(.78+rng()*.27),new T.Euler(rng()*.21,.62+rng()*.31,-side*.12))
      if(y-waterY(z)<.12)eddies.push(point(x,size*.55,z))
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
    props.add(rocks[moss?1:0],stone,point(x,y,z),[size*1.33,rise,size],tint,new T.Euler(.06,rng()*tau,rng()*.35))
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
  const water=valleyWater(textures,eddies)
  const cascade=springHead(props,rocks,stone,soil,water)
  trailPaving(props,stone,soil,rng)
  growBankPlants(props,soil,trail,noise,water.mat.uniforms.time!)
  shadow.texture.needsUpdate=true
  textures.add(shadow.texture)
  const ground=valleyGround(map,soil,trail,noise,shadow.texture)
  return {...water,ground,cascade}
}
