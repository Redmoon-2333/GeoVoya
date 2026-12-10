import * as T from 'three'
import { bounds, crossings, deckY, fenceEnd, fenceStart, groveTrunks, neighbour, paths, places, riverX, terrainY, waterY } from './valleyLayout'
import type { PointXZ } from './valleyLayout'
import { kingAndNeighbour, random, Sculpture, woodlandTree } from './valleyScenery'
import type { Pt } from './valleyScenery'

const tau=Math.PI*2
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
  const peaks=22*bump(-30,-57,11,13)+30*bump(-54,-60,14,16)+29*bump(31,-82,30,16)
    +19*bump(52,-15,17,31)+17*bump(-65,15,15,31)+15*bump(10,67,36,17)
  const beyond=Math.max(0,bounds.west-x,x-bounds.east,bounds.north-z,z-bounds.south)
  return T.MathUtils.smoothstep(beyond,1,16)*(peaks*(.80+.36*noise(x*.09,z*.10))+
    2.3*Math.abs(Math.sin(x*.14+z*.12+2*noise(x*.064,z*.07))))
}
const soil=(x:number,z:number)=>terrainY(x,z)+distantRise(x,z)

class Props{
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

function sky(materials:Set<T.Material>){
  const mat=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new T.Color('#789ba9')},rim:{value:new T.Color('#f7d6a3')},air:{value:new T.Color('#d7dfce')}},
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;uniform vec3 top,rim,air;
    float h(vec2 p){return fract(sin(dot(p,vec2(45.81,143.26)))*4378.23);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1)),f.x),f.y);}
    void main(){vec3 d=normalize(dir);float s=clamp(dot(d,normalize(vec3(-.56,.27,-.79))),0.,1.);
    vec3 col=mix(air,top,smoothstep(-.03,.68,d.y));col=mix(col,rim,pow(s,8.)*.72);
    vec2 p=d.xz/max(.07,d.y+.085);float c=n(p*vec2(1.6,3.2))*.53+n(p*vec2(5.,8.))*.32+n(p*vec2(12.,19.))*.15;
    col=mix(col,mix(air,rim,.37),smoothstep(.5,.82,c)*.55*smoothstep(.01,.18,d.y));col+=rim*(.16*pow(s,115.)+.51*smoothstep(.99950,.99987,s));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
    }`,
  })
  materials.add(mat)
  const dome=new T.Mesh(new T.SphereGeometry(164,48,22),mat)
  dome.renderOrder=-2;return dome
}

function makeFloor(material:T.Material){
  const geo=new T.PlaneGeometry(201,187,174,161);geo.rotateX(-Math.PI/2);geo.translate(0,0,-6)
  const pos=geo.getAttribute('position'),uv=geo.getAttribute('uv'),shades:number[]=[]
  const green=new T.Color('#6c825f'),moss=new T.Color('#436347'),grit=new T.Color('#a28e6b'),slate=new T.Color('#738781'),c=new T.Color()
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),y=soil(x,z),patch=noise(x*.28,z*.31),wide=noise(x*.075,z*.085)
    const bank=Math.abs(x-riverX(z)),dist=trailDistance(x,z),grade=Math.hypot(soil(x+.55,z)-y,soil(x,z+.55)-y)
    const path=1-T.MathUtils.smoothstep(dist+(.5-patch)*.36,1.02,1.78)
    c.copy(moss).lerp(green,.26+.64*wide).lerp(slate,T.MathUtils.smoothstep(grade,.48,1.1)*.78)
      .lerp(slate,1-T.MathUtils.smoothstep(bank,1.85,3.25)).lerp(grit,path*.90)
      .multiplyScalar(.86+.27*patch)
    shades.push(c.r,c.g,c.b);pos.setY(i,y);uv.setXY(i,x*.43,z*.43)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(shades,3));geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,material);mesh.receiveShadow=true;mesh.name='山谷地表与实地步道';return mesh
}

function makeWater(){
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{time:{value:0},deep:{value:new T.Color('#497879')},glint:{value:new T.Color('#c6d3b5')}},
    vertexShader:'varying vec2 w;varying vec2 bank; void main(){w=position.xz;bank=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float time;uniform vec3 deep,glint;varying vec2 w;varying vec2 bank;
    void main(){float a=sin(w.y*14.8+w.x*2.+2.5*sin(w.x*4.+w.y*1.4)-time*1.38);
    float b=sin(w.x*12.+w.y*3.5+3.6*sin(w.y*1.7-time*.56));
    float ripple=smoothstep(.87,1.,a)*smoothstep(.18,.91,b);float edge=abs(bank.x-.5)*2.;
    vec3 col=mix(deep,glint,.07+.06*sin(w.y*1.8+w.x*.7)+ripple*.38+.12*edge);
    gl_FragColor=vec4(col,(.78-.39*edge)*(1.-smoothstep(.87,1.,edge)));
    #include <colorspace_fragment>
    }`})
  const geom=new T.PlaneGeometry(2,177,12,219);geom.rotateX(-Math.PI/2);geom.translate(0,0,-5)
  const pos=geom.getAttribute('position')
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i),z=pos.getZ(i),x=riverX(z)+u*(2.13+.06*Math.sin(z*.92))
    pos.setXYZ(i,x,waterY(z)+.017,z)
  }
  geom.computeBoundingSphere()
  const mesh=new T.Mesh(geom,mat);mesh.name='溪涧 · 水纹与浅滩';return {mat,mesh}
}

function roof(group:T.Group,origin:T.Vector3,width:number,depth:number,eaves:number,rise:number,props:Props,wood:T.Material,slate:T.Material,color:T.Material){
  const shell=new Sculpture(),pattern=new Sculpture(),tint=new T.Color(),sideColor=new T.Color('#535f61')
  const local=(x:number,y:number,z:number)=>origin.clone().add(v(x,y,z))
  const surface=(u:number,t:number,s:number)=>local(u*(width-.24+.24*t),eaves+rise*(1-t)**1.5+.22*Math.abs(u)**4*t*t,s*depth*t)
  for(const s of [-1,1]){
    const previous:number[][]=[]
    for(let i=0;i<=42;i++){
      const u=i/21-1,row:number[]=[]
      for(let j=0;j<=12;j++){
        const t=j/12,p=surface(u,t,s)
        tint.copy(sideColor).multiplyScalar(.8+.21*t+.17*(i%2)+.06*Math.sin(13*u))
        row.push(shell.vertex(p,tint,i*.33,j*.27))
        if(j&&i)shell.quad(previous[i-1]![j-1]!,previous[i-1]![j]!,row[j]!,row[j-1]!)
      }
      previous.push(row)
      if(i%2===0){
        const line=Array.from({length:7},(_,k)=>{const p=surface(u,k/6,s);p.y+=.012;return p})
        pattern.tube(line,[.022,.022,.022,.023,.023,.024,.031],'#637070',5)
      }
    }
    const edge=Array.from({length:13},(_,i)=>surface(i/6-1,1,s))
    pattern.tube(edge,edge.map(()=>.063),'#646e60',8)
    props.beam(local(-width+.17,eaves-.12,s*(depth-.10)),local(width-.17,eaves-.12,s*(depth-.10)),.13,.13,wood,'#806c4e')
  }
  for(const s of [-1,1])for(let j=0;j<6;j++){
    const z=(j/5-.5)*depth*1.7
    props.beam(local(s*(width-.66),eaves-.34,z),local(s*(width-.20),eaves-.02,z),.11,.105,wood,'#7c674d')
  }
  const ridgeY=eaves+rise
  pattern.tube([local(-width+.08,ridgeY+.16,0),local(-width+.46,ridgeY+.06,0),local(width-.46,ridgeY+.06,0),local(width-.08,ridgeY+.16,0)],
    [.05,.092,.092,.05],'#9b9d87',9)
  const tiled=new T.Mesh(shell.bake(),slate),seams=new T.Mesh(pattern.bake(),color)
  tiled.castShadow=true;seams.receiveShadow=tiled.receiveShadow=true;group.add(tiled,seams)
}

function paintedText(group:T.Group,p:T.Vector3,w:number,h:number,text:string){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128
  const ctx=canvas.getContext('2d');if(!ctx)return
  ctx.fillStyle='#343a31';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#a7976c';ctx.lineWidth=2;ctx.strokeRect(7,7,498,114)
  ctx.fillStyle='#e5d1a4';ctx.font='58px "Songti SC", "Noto Serif CJK SC", SimSun, serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,67)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,color:'#eee2c8'})
  const sign=new T.Mesh(new T.PlaneGeometry(w,h),mat);sign.position.copy(p);group.add(sign)
}

function foliageAtlas(broad:boolean){
  const canvas=document.createElement('canvas');canvas.width=192;canvas.height=256
  const c=canvas.getContext('2d')!
  const rnd=random(broad?333:790)
  c.lineCap='round';c.lineJoin='round'
  function leaf(x:number,y:number,length:number,width:number,angle:number){
    c.save();c.translate(x,y);c.rotate(angle)
    const gradient=c.createLinearGradient(-width,0,width,0)
    gradient.addColorStop(0,'#abb592');gradient.addColorStop(.53,'#e4e5c2');gradient.addColorStop(.57,'#c7d1a9');gradient.addColorStop(1,'#ebefcc')
    c.fillStyle=gradient;c.beginPath();c.moveTo(0,2)
    c.quadraticCurveTo(-width*1.17,-length*.56,0,-length);c.quadraticCurveTo(width*1.20,-length*.37,0,2);c.fill()
    c.strokeStyle='#e2e7be';c.lineWidth=1;c.beginPath();c.moveTo(0,0);c.lineTo(0,-length*.88);c.stroke();c.restore()
  }
  c.strokeStyle='#b5b391';c.lineWidth=broad?3.1:2.5;c.beginPath();c.moveTo(96,252);c.quadraticCurveTo(91,159,98,11);c.stroke()
  for(let j=0;j<(broad?10:21);j++)for(const side of [-1,1]){
    const t=(j+.5)/(broad?10:21),y=239-194*t,half=Math.max(4,Math.sin(t*Math.PI)**.80*(broad?79:83))
    const x=96+side*half,ey=y-21-16*rnd()
    c.strokeStyle='#c4cbab';c.lineWidth=broad?1.85:1.5;c.beginPath();c.moveTo(96,y);c.quadraticCurveTo(96+side*half*.57,y-4,x,ey);c.stroke()
    if(broad){
      leaf(96+side*half*.48,y-6,31+rnd()*16,13+rnd()*8,.92*side)
      leaf(96+side*half*.79,ey+6,24+rnd()*12,12+rnd()*6,.68*side)
    }else{
      for(let k=0;k<7;k++){
        const f=(k+.45)/7,startX=96+side*half*f,startY=T.MathUtils.lerp(y,ey,f)
        for(const s of [-1,1])leaf(startX,startY,14+(1-f)*13,2.6+rnd()*1.6,side*.82+s*.64)
      }
    }
  }
  leaf(98,37,28,broad?11:4,.08)
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  return new T.MeshLambertMaterial({map:texture,vertexColors:true,alphaTest:.32,side:T.DoubleSide,color:'#ffffed'})
}

export function buildValleyLandscape(scene:T.Scene){
  const group=new T.Group();group.name='天目山 · 山口至老树';scene.add(group)
  const oldBackground=scene.background,oldFog=scene.fog
  scene.background=new T.Color('#d9ddc4');scene.fog=new T.FogExp2('#c4cfc1',.0089)
  let disposed=false
  const materials=new Set<T.Material>(),textures=new Set<T.Texture>(),geometries=new Set<T.BufferGeometry>()
  const map=(file:string,mat:T.MeshStandardMaterial|T.MeshLambertMaterial,normal=false)=>{
    const t=new T.TextureLoader().load(import.meta.env.BASE_URL+file,texture=>{
      if(disposed){texture.dispose();return}
      texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4
      if(normal&&mat instanceof T.MeshStandardMaterial){mat.normalMap=texture;mat.normalScale.set(.65,.65)}
      else{texture.colorSpace=T.SRGBColorSpace;mat.map=texture}
      mat.needsUpdate=true
    })
    textures.add(t)
  }
  const floor=new T.MeshStandardMaterial({vertexColors:true,roughness:1})
  floor.color.setRGB(2.08,2.12,2.02);map('story/atlas-floor.webp',floor)
  const bark=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93})
  bark.color.setRGB(1.72,1.69,1.60);map('cedar-study/bark.jpg',bark);map('cedar-study/bark-n.jpg',bark,true)
  const slate=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.75})
  slate.color.setRGB(2.06,2.11,2.08);map('story/atlas-slate.webp',slate)
  const color=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const solid=new T.MeshStandardMaterial({color:'#ffffff',roughness:.83})
  const wood=new T.MeshStandardMaterial({color:'#ffffff',roughness:.80});wood.color.setRGB(1.67,1.65,1.58)
  map('story/atlas-wood.webp',wood)
  // These source textures depict dark red wood and warm stone. Use their
  // measured grain/luminance with weathered local timber and cool roof clay.
  function remapAlbedo(mat:T.MeshStandardMaterial,low:string,high:string){
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #ifdef USE_MAP
          vec3 grain=texture2D(map,vMapUv).rgb;
          float g=smoothstep(.09,.69,sqrt(dot(grain,vec3(.72,.22,.06))));
          diffuseColor.rgb*=mix(${low},${high},g);
        #endif`)
    }
    mat.customProgramCacheKey=()=>low+high
  }
  remapAlbedo(wood,'vec3(.31,.26,.20)','vec3(.92,.86,.72)')
  remapAlbedo(slate,'vec3(.25,.32,.35)','vec3(.69,.73,.71)')
  const metal=new T.MeshStandardMaterial({color:'#ffffff',roughness:.48,metalness:.33})
  const leaf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const broadLeaves=foliageAtlas(true),needleLeaves=foliageAtlas(false)
  const sun=new T.DirectionalLight('#ffe4b4',2.25);sun.position.set(-32,51,-17);sun.target.position.set(-3,1,1)
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-33;sun.shadow.camera.right=33
  sun.shadow.camera.top=37;sun.shadow.camera.bottom=-37;sun.shadow.camera.far=125;sun.shadow.normalBias=.043;sun.shadow.bias=-.00028
  const hemisphere=new T.HemisphereLight('#e0eced','#8d876e',2.06)
  group.add(sun,sun.target,hemisphere,sky(materials),makeFloor(floor))
  const skyline=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,visible:false,
    uniforms:{painting:{value:null},haze:{value:new T.Color('#b4c6bb')}},
    vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 uv0;uniform sampler2D painting;uniform vec3 haze;void main(){
      vec3 pic=texture2D(painting,uv0).rgb;float a=smoothstep(0.,.12,uv0.x)*(1.-smoothstep(.88,1.,uv0.x));
      gl_FragColor=vec4(mix(pic,haze,.27),a*smoothstep(0.,.17,uv0.y)*(1.-smoothstep(.61,.96,uv0.y))*.89);
      #include <colorspace_fragment>
    }`})
  const horizon=new T.Mesh(new T.CylinderGeometry(137,137,52,64,1,true,Math.PI-.94,1.96),skyline)
  horizon.position.y=30;horizon.renderOrder=-1;group.add(horizon)
  textures.add(new T.TextureLoader().load(import.meta.env.BASE_URL+'story/tianmu-dawn.webp',t=>{
    if(disposed){t.dispose();return}t.colorSpace=T.SRGBColorSpace;skyline.uniforms.painting!.value=t;skyline.visible=true
  }))
  const water=makeWater();group.add(water.mesh)
  const props=new Props(group),rnd=random(530213)
  const farForest=new Map<string,T.MeshBasicMaterial>()
  for(const name of ['cedar','oak']){
    const m=new T.MeshBasicMaterial({side:T.DoubleSide,alphaTest:.45,visible:false})
    const tex=new T.TextureLoader().load(import.meta.env.BASE_URL+'story/atlas-'+name+'.webp',t=>{
      if(disposed){t.dispose();return}t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;m.map=t;m.needsUpdate=true;m.visible=true
    })
    textures.add(tex);farForest.set(name,m);materials.add(m)
  }
  const treeCard=new T.PlaneGeometry(1,1);treeCard.translate(0,.5,0)
  for(let i=0;i<2900;i++){
    const x=(rnd()-.5)*182,z=(rnd()-.5)*152-8
    const outside=Math.max(bounds.west-x,x-bounds.east,bounds.north-z,z-bounds.south)
    if(outside<2.8||Math.abs(x-riverX(z))<2.7||noise(x*.10,z*.11)<.22)continue
    const h=3.0+rnd()*4.8,angle=rnd()*Math.PI,material=farForest.get(rnd()<.64?'cedar':'oak')!
    const tint=new T.Color().setHSL(.32+rnd()*.035,.13+rnd()*.07,.66+rnd()*.16)
    for(const d of [0,Math.PI/2])props.add(treeCard,material,v(x,soil(x,z)-.20,z),[h*.77,h,h*.77],tint,new T.Euler(0,angle+d,0))
  }
  const species=[woodlandTree(false,23),woodlandTree(true,37),woodlandTree(false,48),woodlandTree(true,117)]
  for(const t of species){t.wood.userData.sector=23;t.leaves.userData.sector=23;t.leaves.userData.noShadow=true}
  function realTree(x:number,z:number,height:number,index:number){
    const s=species[index%species.length]!,scale=height/(index%2?5.7:7.9),rot=new T.Euler(0,index*2.39,0),p=v(x,soil(x,z)-.11,z)
    props.add(s.wood,bark,p,[scale,scale,scale],'#ffffff',rot)
    props.add(s.leaves,index%2?broadLeaves:needleLeaves,p,[scale,scale,scale],'#ffffff',rot)
  }
  groveTrunks.forEach(({x,z,height},i)=>realTree(x,z,height,i))
  for(let i=0;i<88;i++){
    const x=-44+rnd()*82,z=-43+rnd()*89,out=Math.max(bounds.west-x,x-bounds.east,bounds.north-z,z-bounds.south)
    if(out>.6&&out<11&&Math.abs(x-riverX(z))>2.6)realTree(x,z,4.5+rnd()*4.4,i)
  }
  const king=kingAndNeighbour(at(places.king),at(neighbour),terrainY)
  for(const [geometry,material] of [[king.wood,bark],[king.leaves,needleLeaves]] as const){const mesh=new T.Mesh(geometry,material);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)}
  const gravel=new T.IcosahedronGeometry(.55,0)
  for(let i=0;i<gravel.getAttribute('position').count;i++){
    const p=gravel.getAttribute('position'),x=p.getX(i),z=p.getZ(i)
    p.setY(i,p.getY(i)*(.79+.24*Math.sin(x*4.7+z*3.4))+.071*x)
  }
  gravel.computeVertexNormals();gravel.userData.noShadow=true;gravel.userData.sector=22
  for(let i=0;i<1100;i++){
    const z=rnd()*107-53,bank=i<680,sign=rnd()<.5?-1:1
    const x=bank?riverX(z)+sign*(.39+rnd()*2.5):(rnd()-.5)*88
    const onPath=trailDistance(x,z)<1.35,size=bank?.064+rnd()**2*.58:onPath?.024+rnd()*.055:.10+rnd()*.24
    if(onPath&&bank&&crossings.some(c=>Math.abs(z-c.z)<1.54))continue
    props.add(gravel,solid,v(x,soil(x,z)+size*.055,z),[size*(1+rnd()*.55),size*.67,size],
      new T.Color('#7f8a7e').multiplyScalar(.68+rnd()*.52),new T.Euler(rnd()*.31,rnd()*tau,rnd()*.22))
  }
  // Ferns and grasses sit on the soil in three dimensions even from overhead.
  const fern=new Sculpture(),grass=new Sculpture()
  for(let i=0;i<6;i++){
    const a=i*2.40,d=v(Math.cos(a),0,Math.sin(a)),side=v(-d.z,0,d.x)
    for(let k=0;k<5;k++)for(const s of [-1,1]){
      const t=k/5,b=d.clone().multiplyScalar(t*.49);b.y=.02+.36*Math.sin(2.1*t)
      const tip=b.clone().addScaledVector(d,.09).addScaledVector(side,s*.13*(1-t*.80));tip.y+=.045
      fern.blade(b,tip,.032*(1-t*.63),new T.Color(k>5?'#82985c':'#516d43'),s*.28)
    }
    for(let j=0;j<3;j++){
      const b=d.clone().multiplyScalar(.07*j),end=b.clone().addScaledVector(d,.16+.11*rnd());end.y=.24+rnd()*.33
      grass.blade(b,end,.020+rnd()*.014,new T.Color(j%2?'#91975f':'#637947'),i*.22)
    }
  }
  const fernGeo=fern.bake(),grassGeo=grass.bake()
  for(const geo of [fernGeo,grassGeo]){geo.userData.sector=19;geo.userData.noShadow=true}
  for(let i=0;i<1520;i++){
    const x=-31+rnd()*56,z=-28+rnd()*68,dist=trailDistance(x,z)
    if(dist<1.44||Math.abs(x-riverX(z))<2.08||dist>5.7&&rnd()>.32)continue
    const s=.41+rnd()*.83,which=rnd()<.22?fernGeo:grassGeo
    props.add(which,leaf,v(x,soil(x,z)+.014,z),[s,s,s],new T.Color().setScalar(.80+rnd()*.23),new T.Euler(0,rnd()*tau,0))
  }
  const base=(x:number,z:number,dy=0)=>v(x,terrainY(x,z)+dy,z)
  // One mapped trunk stands on an outcrop beside the channel. Expose its
  // granite footing and coarse roots instead of letting it rise from open water.
  groveTrunks.filter(t=>Math.abs(t.x-riverX(t.z))<1.8).forEach(tree=>{
    for(let j=0;j<4;j++){
      const a=j*2.4,p=base(tree.x+Math.cos(a)*.31,tree.z+Math.sin(a)*.29)
      props.add(props.stone,solid,p.add(v(0,.31,0)),[1.38,.91,1.22],j%2?'#7b8272':'#8a8c77',new T.Euler(0,a,0))
    }
  })
  const erect=(p:T.Vector3,w:number,h:number,d:number,mat:T.Material,col:string)=>{
    props.add(props.box,mat,p.clone().add(v(0,h/2,0)),[w,h,d],col)
  }
  // Local larch gateway. The opening preserves an unobstructed approach from the trailhead.
  const gate=at(places.gate),gateZ=gate.z-.53,gateY=terrainY(0,gateZ)
  const gateBase=v(0,gateY,gateZ)
  for(const sx of [-2.12,2.12]){
    const q=base(sx,gateZ)
    const wet=Math.abs(sx-riverX(gateZ))<2.2
    const footingY=wet?Math.max(gateY+.04,waterY(gateZ)+.62):q.y+.10
    const foot=q.clone();foot.y-=.32
    const courses=Math.max(1,Math.ceil((footingY-foot.y)/.25)),courseH=(footingY-foot.y)/courses
    for(let j=0;j<courses;j++){
      const w=(wet?.79:.59)-.12*j/courses
      props.add(props.box,solid,v(sx,foot.y+courseH*(j+.50),gateZ),[w,courseH+.008,w*.92],
        j%2?'#8c9184':'#96998a',new T.Euler(0,Math.sin(j*1.7)*.027,0))
    }
    props.add(props.box,solid,v(sx,footingY+.04,gateZ),[wet?.79:.65,.117,wet?.72:.59],'#b9b7a0')
    props.beam(v(sx,footingY+.09,gateZ),v(sx,gateY+3.15,gateZ),.28,.28,wood,'#8e7355',true)
    props.beam(v(sx,gateY+2.42,gateZ),gateBase.clone().add(v(sx*.72,2.97,0)),.14,.15,wood,'#9d8461')
  }
  props.beam(gateBase.clone().add(v(-2.42,3.0,0)),gateBase.clone().add(v(2.42,3.0,0)),.24,.29,wood,'#8b6e4d')
  roof(group,gateBase,2.91,.92,3.15,.66,props,wood,slate,color)
  paintedText(group,v(0,gateY+2.94,gateZ+.18),1.46,.36,'西天目山')
  const box=base(1.2,24.7)
  erect(box.clone().add(v(0,-.26,0)),.49,.36,.47,solid,'#898c79')
  props.add(props.box,solid,box.clone().add(v(0,.105,0)),[.53,.092,.50],'#afa88e')
  erect(box.clone().add(v(0,.11,0)),.21,.68,.22,wood,'#947659')
  erect(box.clone().add(v(0,.69,0)),.54,.51,.41,solid,'#536b5b')
  props.add(props.box,wood,box.clone().add(v(0,1.24,0)),[.64,.105,.49],'#987858',new T.Euler(-.13,0,0))
  props.add(props.box,metal,box.clone().add(v(0,1.07,.212)),[.33,.056,.024],'#3d4037')
  props.add(props.box,metal,box.clone().add(v(.17,.91,.218)),[.032,.095,.029],'#c3a368')
  const envelope=box.clone().add(v(-.03,1.11,.231))
  props.add(props.box,solid,envelope,[.225,.13,.017],'#eee3bf',new T.Euler(-.18,0,-.11))
  // The timber bridge actually spans the channel; each plank follows deckY.
  for(const cross of crossings){
    const cx=riverX(cross.z),wooden=cross.z>0,count=wooden?26:11
    for(let i=0;i<count;i++){
      const x=cx-3.55+(i+.5)*7.10/count,y=deckY(x,cross.z)
      const pitch=Math.atan2(deckY(x+.08,cross.z)-deckY(x-.08,cross.z),.16)
      props.add(wooden?props.box:props.stone,wooden?wood:solid,v(x,y-.095,cross.z),
        [7.10/count*(wooden?.967:1.29),wooden?.17:.42,2*cross.halfWidth],wooden?(i%4?'#aa926d':'#988262'):'#9d9c87',
        new T.Euler(0,wooden?0:(i%3-1)*.037,pitch))
    }
    if(!wooden)continue
    for(const side of [-1,1]){
      let prev:T.Vector3|undefined
      for(let i=0;i<=4;i++){
        const x=cx-3.45+i*1.725,z=cross.z+side*1.39,y=deckY(x,cross.z)
        const foot=v(x,y-.65,z),cap=v(x,y+.82,z)
        props.beam(foot,cap,.15,.14,wood,'#8c7758')
        props.add(props.cone,metal,cap.clone().add(v(0,.055,0)),[.205,.16,.205],'#798675')
        if(prev){
          props.beam(prev,cap,.115,.115,wood,'#a5936a')
          props.beam(prev.clone().add(v(0,-.39,0)),cap.clone().add(v(0,-.39,0)),.068,.060,wood,'#9b8964')
        }
        prev=cap
      }
    }
  }
  const tea=base(12.65,6.48)
  for(const [x,z] of [[-1.3,-.89],[1.3,-.89],[-1.3,.89],[1.3,.89]] as const){
    const p=base(tea.x+x,tea.z+z);props.beam(p,v(p.x,tea.y+2.31,p.z),.115,.115,wood,'#8a7452',true)
  }
  roof(group,tea,1.75,1.34,2.27,.67,props,wood,slate,color)
  paintedText(group,tea.clone().add(v(0,2.16,1.02)),.82,.24,'山间茶歇')
  const table=base(12.9,6.4)
  for(const sx of [-.73,.73])for(const sz of [-.27,.27])erect(table.clone().add(v(sx,0,sz)),.09,.82,.11,wood,'#7b6b52')
  props.add(props.box,wood,table.clone().add(v(0,.85,0)),[1.69,.105,.77],'#b6996d')
  for(let i=0;i<3;i++){
    props.add(props.tube,solid,table.clone().add(v(-.54+i*.29,.948,.19)),[.12,.10,.12],'#cdd2ba')
    props.add(props.tube,solid,table.clone().add(v(-.54+i*.29,1.001,.19)),[.095,.007,.095],'#726448')
  }
  props.add(props.ball,solid,table.clone().add(v(.38,1.03,-.15)),[.35,.27,.28],'#9b7159')
  props.add(props.ball,solid,table.clone().add(v(.38,1.18,-.15)),[.15,.04,.14],'#8d6851')
  // The tea maker has a woven hat, apron and an arm reaching for the tray.
  const npc=at(places.tea),n=(x:number,y:number,z:number)=>npc.clone().add(v(x,y,z))
  for(const s of [-1,1]){
    props.beam(n(s*.12,.08,.02),n(s*.12,.75,0),.15,.17,solid,'#53605b',true)
    props.add(props.ball,solid,n(s*.12,.075,.066),[.18,.15,.32],'#443f37')
  }
  props.add(props.ball,solid,n(0,1.06,0),[.58,.70,.38],'#70867a')
  props.add(props.box,solid,n(0,.92,.16),[.37,.52,.055],'#a68a60',new T.Euler(.06,0,0))
  props.add(props.ball,solid,n(0,1.49,.008),[.322,.388,.307],'#bf9470')
  props.add(props.cone,solid,n(0,1.713,0),[.79,.25,.71],'#b6a271')
  props.add(props.tube,wood,n(0,1.611,0),[.80,.031,.72],'#927d55')
  props.beam(n(-.24,1.28,-.015),n(-.31,.97,.13),.143,.13,solid,'#70867a',true)
  props.beam(n(-.31,.97,.13),n(-.20,.99,.26),.11,.10,solid,'#bc9576',true)
  props.beam(n(.23,1.26,0),n(.34,1.11,.07),.14,.13,solid,'#70867a',true)
  props.beam(n(.34,1.11,.07),n(.45,1.17,.17),.108,.096,solid,'#bc9576',true)
  for(const s of [-1,1])props.add(props.ball,solid,n(s*.067,1.507,.152),[.025,.016,.014],'#4d4940')
  // Stone boundary in the original observation frame; open ends allow the rear detour.
  let last:T.Vector3|undefined
  for(let i=0;i<=4;i++){
    const x=T.MathUtils.lerp(fenceStart[0],fenceEnd[0],i/4),p=base(x,fenceStart[1])
    erect(p,.22,.91,.22,solid,'#a8ab99')
    props.add(props.tube,solid,p.clone().add(v(0,.89,0)),[.30,.10,.30],'#bdbeaa')
    props.add(props.stone,solid,p.clone().add(v(0,.96,0)),[.28,.15,.27],'#bcbba9')
    if(last)for(const h of [.34,.73])props.beam(last.clone().add(v(0,h,0)),p.clone().add(v(0,h,0)),.104,.10,solid,'#b4b4a0')
    last=p
  }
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
  return {update(time:number){water.mat.uniforms.time!.value=time},
    dispose(){
      disposed=true;group.removeFromParent();sun.shadow.dispose()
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
