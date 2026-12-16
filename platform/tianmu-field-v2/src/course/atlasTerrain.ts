import * as T from 'three'
import { trailSites } from './atlasCoordinates'

export function seedRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function hash(x: number, z: number) {
  const k = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return k - Math.floor(k)
}

function noise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z)
  let u = x - i, v = z - j
  u = u*u*(3-2*u)
  v = v*v*(3-2*v)
  return T.MathUtils.lerp(T.MathUtils.lerp(hash(i,j), hash(i+1,j), u),
    T.MathUtils.lerp(hash(i,j+1), hash(i+1,j+1), u), v)
}

export const riverX = (z: number) => -10 + Math.sin(.066*z+.2)*4.8 + Math.sin(.137*z)*1.7
export const waterY = (z: number) => .45 - z*.045

function naturalGround(x: number, z: number) {
  const offset = x - riverX(z)
  const ramp = 1 - Math.exp(-(offset*offset)/290)
  const hills = .58*noise(x*.053,z*.053)+.28*noise(x*.136+3,z*.136)+.14*noise(x*.31,z*.31)
  const shoulder = (cx: number, cz: number, rx: number, rz: number) =>
    Math.exp(-(((x-cx)/rx)**2 + ((z-cz)/rz)**2))
  const massif = 26*shoulder(29,-31,16,26) + 14*shoulder(43,-43,14,18)
    + 14*shoulder(1,-52,15,21) + 27*shoulder(-42,-35,26,29)
    + 11*shoulder(-45,24,26,19) + 11*shoulder(34,14,23,19)
    + 9*shoulder(-17,-78,25,16)
  const spurs = 4.2*Math.abs(Math.sin(x*.12+z*.076+2.7*hills))
  return waterY(z)-.45 + ramp*((2.5+massif*.66)*(0.77+.48*hills) + 3.8*hills + spurs*.66)
}

// Bench the built structures into the hillside so their foundations, the
// adjoining path and the camera all use the same walkable ground height.
const landings = [0,1,2,4,5,12].map(index=>{
  const [x,z]=trailSites[index]!
  const large=index===4||index===2
  return {x,z,y:naturalGround(x,z),w:large?2.85:2.25,d:large?2.47:1.81}
})

// Narrow, graded trails are cut into mountain slopes. Blend each field site
// into its surroundings so feet, props, the stream effects and cameras agree.
const pathBenches=trailSites.map(([x,z],station)=>({
  x,z:z+3.1,y:naturalGround(x,z),grade:station===7?.26:.085,
}))

export function ground(x:number,z:number){
  let y=naturalGround(x,z)
  let weight=0,terrace=0,influence=0
  for(const pad of pathBenches){
    const dx=x-pad.x,dz=z-pad.z
    if(Math.abs(dx)>6.2||Math.abs(dz)>6.4)continue
    const d=Math.hypot(dx/4.35,dz/4.55)
    const w=1-T.MathUtils.smoothstep(d,.78,1.46)
    if(w<=0)continue
    weight+=w;terrace+=w*(pad.y+pad.grade*dx-.065*dz);influence=Math.max(influence,w)
  }
  if(weight)y=T.MathUtils.lerp(y,terrace/weight,influence)
  for(const pad of landings){
    const dx=Math.abs(x-pad.x)-pad.w,dz=Math.abs(z-pad.z)-pad.d
    if(dx>1.9||dz>1.9)continue
    const d=Math.hypot(Math.max(0,dx),Math.max(0,dz))
    y=T.MathUtils.lerp(pad.y,y,T.MathUtils.smoothstep(d,0,1.9))
  }
  return y
}

const meshGrid = { width:215, depth:171, cols:255, rows:219, z:-20 }

// Contact points must lie on the rendered triangle, not just on the analytic
// hill. The two disagree near terrace edges, visibly lifting stones and roots.
export function surfaceHeight(x:number,z:number) {
  const { width,depth,cols,rows,z:offset }=meshGrid
  const u=(x/width+.5)*cols, v=((z-offset)/depth+.5)*rows
  const i=Math.floor(u), j=Math.floor(v), a=u-i, b=v-j
  const sample=(col:number,row:number)=>ground((col/cols-.5)*width,(row/rows-.5)*depth+offset)
  const left=sample(i,j+1),right=sample(i+1,j)
  return a+b<=1 ? sample(i,j)*(1-a-b)+left*b+right*a :
    sample(i+1,j+1)*(a+b-1)+left*(1-a)+right*(1-b)
}

function surface(invalidate:()=>void) {
  const geo = new T.PlaneGeometry(meshGrid.width,meshGrid.depth,meshGrid.cols,meshGrid.rows)
  geo.rotateX(-Math.PI/2)
  geo.translate(0,0,meshGrid.z)
  const pos = geo.getAttribute('position'), color: number[] = []
  const c = new T.Color(), pine = new T.Color('#254e43'), fern = new T.Color('#687752')
  const stone = new T.Color('#8a8c77'), shale = new T.Color('#464f4b'), sand = new T.Color('#aa9873')
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i), y=ground(x,z)
    pos.setY(i,y)
    const grade = Math.hypot(ground(x+.45,z)-ground(x-.45,z), ground(x,z+.45)-ground(x,z-.45))
    const grain = noise(x*.59,z*.59)
    const patch = noise(x*.16+2,z*.16)
    c.copy(pine).lerp(fern, .2+.67*patch)
    c.lerp(shale, T.MathUtils.smoothstep(grade,.55,1.08)*.9)
    c.lerp(stone, T.MathUtils.smoothstep(grade,.85,1.65)*(.35+.6*grain))
    c.lerp(sand,1-T.MathUtils.smoothstep(y-waterY(z),.05,1.7))
    c.multiplyScalar(.75+.38*grain)
    color.push(c.r,c.g,c.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  geo.computeVertexNormals()
  const material=new T.MeshLambertMaterial({vertexColors:true})
  let released=false
  material.addEventListener('dispose',()=>{released=true})
  new T.TextureLoader().load(import.meta.env.BASE_URL+'story/atlas-floor.webp',tex=>{
    if(released){tex.dispose();return}
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.repeat.set(98,79);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    material.map=tex;material.color.setRGB(2.3,2.35,2.45);material.needsUpdate=true;invalidate()
  })
  const mesh = new T.Mesh(geo,material)
  mesh.receiveShadow=true
  return mesh
}

function makeTreeTexture(broad: boolean) {
  const canvas=document.createElement('canvas')
  canvas.width=144
  canvas.height=208
  const g=canvas.getContext('2d')!
  const rnd=seedRandom(broad?999:4874)
  g.lineCap='round'
  g.fillStyle='#594e39'
  g.beginPath()
  g.moveTo(69,207);g.lineTo(73,19);g.lineTo(76,207);g.fill()
  if (broad) {
    for(let i=0;i<62;i++) {
      const a=rnd()*Math.PI*2, r=Math.sqrt(rnd())
      const x=72+Math.cos(a)*r*49, y=65+Math.sin(a)*r*46
      g.strokeStyle='#525644';g.lineWidth=2
      g.beginPath();g.moveTo(72,171);g.quadraticCurveTo(70,111,x,y);g.stroke()
    }
    const leaves=['#314b40','#40594a','#57705a','#70876a','#91a079']
    for(let layer=0;layer<5;layer++) for(let i=0;i<320;i++){
      const a=rnd()*6.283,r=Math.sqrt(rnd()),x=72+Math.cos(a)*r*(48-layer*3)-layer*2.8
      const y=75+Math.sin(a)*r*51-layer*4
      g.fillStyle=leaves[layer]!
      g.beginPath();g.ellipse(x,y,4+rnd()*7,2+rnd()*4,rnd()-.5,0,Math.PI*2);g.fill()
    }
  } else {
    const shades=['#243f36','#2e4b40','#395b49','#4a6b55','#688665','#809571']
    for(let k=0;k<160;k++) {
      const h=1-k/165, z=8+h*164
      const radius=(3+49*Math.pow(h,.83))*(.54+rnd()*.51)
      const direction=k%2 ? 1:-1
      const x=72+direction*radius
      const dip=(4+radius*.25)*(rnd()*.85+.65)
      const col=Math.min(5,Math.floor(rnd()*3)+(direction<0?2:0))
      g.strokeStyle=shades[col]!
      g.lineWidth=1.05
      g.beginPath();g.moveTo(72,z);g.quadraticCurveTo(72+direction*radius*.67,z+dip,x,z+dip*.62);g.stroke()
      for(let j=0;j<18;j++) {
        const f=(j+rnd())/18
        const px=72+direction*radius*f, py=z+dip*(1.85*f-1.22*f*f)
        const twig=(2.4+5*h)*(1-f*.6)
        g.beginPath();g.moveTo(px,py+1.5)
        g.lineTo(px+direction*(1+rnd()*4),py-twig*(.5+rnd()));g.stroke()
        g.fillStyle=shades[Math.min(5,col+(rnd()>.75?1:0))]!
        g.fillRect(px,py,1.2+rnd()*2.4,1.15)
      }
    }
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}

export function foliageMaterial(species:'cedar'|'oak'|'pine'|'ginkgo',invalidate:()=>void) {
  // The silhouette is immediately available even on a cold or disconnected machine.
  const fallback=makeTreeTexture(species==='oak'||species==='ginkgo')
  const material=new T.MeshBasicMaterial({map:fallback,alphaTest:.34,side:T.DoubleSide,color:'#ced6bd'})
  let released=false
  material.addEventListener('dispose',()=>{released=true})
  new T.TextureLoader().load(import.meta.env.BASE_URL+'story/atlas-'+species+'.webp',texture=>{
    if(released){texture.dispose();return}
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=4
    material.map=texture;fallback.dispose();material.needsUpdate=true;invalidate()
  })
  return material
}

function forest(scene:T.Scene, clearings: readonly (readonly [number, number])[],invalidate:()=>void, walkable:boolean) {
  const rnd=seedRandom(418113), temp=new T.Object3D(), tint=new T.Color()
  // Crossed, alpha-tested foliage retains the individual branch silhouette at
  // a fraction of the geometry cost of modelling every spray of needles.
  for(const species of ['cedar','oak','pine'] as const) {
    const broad=species==='oak'
    const count=species==='cedar'?2800:species==='oak'?2050:1100
    const g=new T.PlaneGeometry(1,1,3,3)
    g.translate(0,.5,0)
    const verts=g.getAttribute('position')
    for(let i=0;i<verts.count;i++)verts.setZ(i,.18*Math.cos(verts.getX(i)*Math.PI)*Math.sin(verts.getY(i)*Math.PI))
    g.computeVertexNormals()
    const m=foliageMaterial(species,invalidate)
    const trees=new T.InstancedMesh(g,m,count*2)
    let n=0
    for(let attempt=0;n<count && attempt<count*12;attempt++) {
      const x=(rnd()-.5)*162,z=rnd()*129-92
      const y=ground(x,z)
      if (y<waterY(z)+.92 || clearings.some(([a,b])=>Math.hypot(x-a,z-b)<3.2 || (z>b&&z<b+8&&Math.abs(x-a)<2.4)))continue
      if (walkable && clearings.some(([a,b])=>z>b-.7 && z<b+15.8 && Math.abs(x-a)<6.9))continue
      const cluster=noise(x*.12,z*.12)
      if (rnd()>cluster+.37)continue
      const slope=Math.hypot(ground(x+.6,z)-y,ground(x,z+.6)-y)
      if (slope>1.05 || (broad && y>23))continue
      const h=(broad?1.32:1.78)+rnd()*(broad?2.05:3.1)
      const angle=rnd()*Math.PI, w=h*(broad?.82:.67)*(1+rnd()*.28)
      const shade=T.MathUtils.clamp((ground(x+1.5,z+.88)-ground(x-1.5,z-.88))*.14+.55,.15,1)
      tint.setHSL(.24+rnd()*.06,.10+rnd()*.10,.70+rnd()*.24)
      tint.multiplyScalar(.49+.54*shade)
      for(let j=0;j<2;j++) {
        temp.position.set(x,y-.19,z)
        temp.scale.set(w,h,w)
        temp.rotation.set(0,angle+j*Math.PI/2,0)
        temp.updateMatrix()
        trees.setMatrixAt(n*2+j,temp.matrix)
        trees.setColorAt(n*2+j,tint)
      }
      n++
    }
    trees.count=n*2
    trees.castShadow=true
    scene.add(trees)
  }
}

function farMountains(scene:T.Scene) {
  const shades=['#9fb4ac','#8da9a6','#79999b','#648687']
  for(let layer=0;layer<4;layer++){
    const p:number[]=[],colors:number[]=[],idx:number[]=[]
    const r=360-layer*47
    const base=new T.Color(shades[layer]!),c=new T.Color()
    for(let j=0;j<=480;j++){
      const a=j/480*Math.PI*2,x=Math.cos(a),z=Math.sin(a)
      const h=21+(3-layer)*6+11*Math.sin(5*a+2*layer)+5*Math.sin(13*a+layer)
        +5*Math.cos(21*a-layer)+2*Math.sin(45*a+layer)+Math.sin(100*a+layer)
      for(let k=0;k<6;k++){
        const t=k/5, flank=(1-t)*(23+9*Math.sin(24*a+layer))
        p.push(x*(r-flank),-12+(h+12)*t,z*(r-flank))
        c.copy(base).multiplyScalar(1+Math.sin(36*a+Math.sin(a*15)+t*2)*.047*t)
        colors.push(c.r,c.g,c.b)
      }
      if(j>0)for(let k=0;k<5;k++){
        const i=j*6+k;idx.push(i-6,i,i+1,i-6,i+1,i-5)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(idx)
    scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})))
  }
}

function stream(scene:T.Scene) {
  const p:number[]=[],uv:number[]=[],idx:number[]=[]
  const max=185
  for(let j=0;j<=max;j++) {
    const z=-100+j*.88,x=riverX(z),w=2.0+.40*Math.sin(z*.08+.5)
    for(const side of [-1,1]){
      p.push(x+w*side,waterY(z),z);uv.push(side,z)
    }
    if(j){const i=j*2;idx.push(i-2,i-1,i,i,i-1,i+1)}
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx)
  const mat = new T.ShaderMaterial({
    side:T.DoubleSide, uniforms:{ phase:{value:0} },
    vertexShader:`varying vec2 riverUv;varying float distanceEye;
      void main(){riverUv=uv;vec4 pt=modelViewMatrix*vec4(position,1.);distanceEye=-pt.z;gl_Position=projectionMatrix*pt;}`,
    fragmentShader:`uniform float phase;varying vec2 riverUv;varying float distanceEye;
      void main(){
        float x=riverUv.x,z=riverUv.y;
        float bands=sin(z*13.4+sin(x*14.2+z*.8+phase)*2.2+cos(x*9.8-z*3.1)-phase*.8);
        float glint=smoothstep(.85,1.,bands)*smoothstep(.25,.9,sin(z*1.04+x*3.7)*sin(x*8.3+z*1.7));
        float bank=smoothstep(.4,1.0,abs(x));
        vec3 water=mix(vec3(.10,.215,.22),vec3(.23,.38,.35),.5+.5*sin(z*.13));
        water=mix(water,vec3(.62,.65,.49),glint*.28);
        water=mix(water,vec3(.19,.26,.19),bank*.67);
        gl_FragColor=vec4(mix(water,vec3(.49,.58,.54),smoothstep(35.,150.,distanceEye)*.68),1.);
        #include <colorspace_fragment>
      }`})
  scene.add(new T.Mesh(geo,mat))
  return mat
}

export function buildValley(scene:T.Scene, stops:readonly (readonly [number, number])[],invalidate:()=>void, walkable=false){
  farMountains(scene)
  scene.add(surface(invalidate))
  const water=stream(scene)
  forest(scene,stops,invalidate,walkable)
  const random=seedRandom(82881),object=new T.Object3D(),c=new T.Color()
  const stoneMaterial=new T.MeshLambertMaterial()
  const gravel=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),stoneMaterial,3600)
  const boulders=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),stoneMaterial,580)
  const normal=new T.Vector3(),up=new T.Vector3(0,1,0)
  const palette=['#686e68','#a39b80','#7c8974','#595e55','#969284']
  for(const stones of [gravel,boulders]){
  for(let i=0;i<stones.count;i++){
    const z=random()*113-74
    const bank=stones===gravel||i%3!==0
    const x=bank?riverX(z)+(random()<.5?-1:1)*(1.25+random()*5.2):(random()-.5)*114
    const size=stones===gravel?.04+random()*.135:.16+Math.pow(random(),2)*(bank?.50:1.14)
    object.position.set(x,ground(x,z)-size*.14,z)
    normal.set(ground(x-.3,z)-ground(x+.3,z),.6,ground(x,z-.3)-ground(x,z+.3)).normalize()
    object.quaternion.setFromUnitVectors(up,normal);object.rotateY(random()*6.28)
    object.scale.set(size*(1+random()),size*(.51+random()*.35),size)
    object.updateMatrix();stones.setMatrixAt(i,object.matrix)
    stones.setColorAt(i,c.set(palette[Math.floor(random()*palette.length)]!).multiplyScalar(.82+random()*.36))
  }
  stones.castShadow=stones.receiveShadow=true;scene.add(stones)
  }
  return water
}
