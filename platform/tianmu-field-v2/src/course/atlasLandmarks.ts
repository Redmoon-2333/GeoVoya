import * as T from 'three'
import { ground, surfaceHeight, riverX, waterY, seedRandom, foliageMaterial } from './atlasTerrain'

import { trailSites } from './atlasCoordinates'

function roof(g:T.Group,w:number,d:number,eave:number,rise:number) {
  const pos:number[]=[],idx:number[]=[],col:number[]=[]
  const dark=new T.Color('#394b4b'),green=new T.Color('#607575'),edge=new T.Color('#9d9f86')
  const coords=(u:number,v:number,side:number) => {
    const upsweep=.47*Math.pow(Math.abs(u),4)*v*v
    const x=u*(w*.70+w*.30*v)
    return new T.Vector3(x,eave+rise*(1-v)**1.65+upsweep,side*d*v)
  }
  const tiles = new T.LineBasicMaterial({color:'#8e9789',transparent:true,opacity:.68})
  const seams:number[]=[]
  for(const side of [-1,1]) {
    const start=pos.length/3
    for(let a=0;a<=24;a++)for(let b=0;b<=10;b++){
      const u=a/12-1,v=b/10,p=coords(u,v,side)
      pos.push(p.x,p.y,p.z)
      const c=dark.clone().lerp(green,.20+.52*v+(a%2)*.18)
      if(b===10)c.lerp(edge,.38)
      col.push(c.r,c.g,c.b)
      if(a&&b){const n=start+a*11+b;idx.push(n-12,n-1,n,n-12,n,n-11)}
      if(b){
        const prev=coords(u,v-.1,side)
        seams.push(prev.x,prev.y+.016,prev.z,p.x,p.y+.016,p.z)
      }
    }
    // Roof hips close the two ends and roll upward at the corners.
    for(const tip of [-1,1]) {
      const top=coords(tip,0,side),corner=coords(tip,1,side)
      const n=pos.length/3
      pos.push(top.x,top.y,top.z,corner.x,corner.y,corner.z,tip*w,eave,0)
      col.push(dark.r,dark.g,dark.b,green.r,green.g,green.b,dark.r,dark.g,dark.b);idx.push(n,n+1,n+2)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3));geo.setIndex(idx);geo.computeVertexNormals()
  g.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})))
  const lines=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(seams,3))
  g.add(new T.LineSegments(lines,tiles))
}

// One ribbed paper shade, stitched bands and suspension per lamp. The two
// instances share the lathed profile rather than adding lights and shadow maps.
function lanterns(group:T.Group,w:number,d:number){
  const profile:T.Vector2[]=[],colors:number[]=[]
  const add=(r:number,y:number,color:string)=>{
    profile.push(new T.Vector2(r,y));colors.push(...new T.Color(color).toArray())
  }
  add(.021,-.42,'#922c12');add(.008,-.27,'#b9381c')
  add(.092,-.27,'#452b24');add(.092,-.224,'#805031')
  for(let i=0;i<=20;i++){
    const t=i/20
    add((.095+.111*Math.sin(Math.PI*t)**.63)*(i%2?.957:1),-.218+.436*t,i%2?'#c4401f':'#ffc063')
  }
  add(.092,.224,'#805031');add(.092,.27,'#452b24')
  add(.009,.27,'#392717');add(.009,.49,'#372219')
  const body=new T.LatheGeometry(profile,16)
  body.setAttribute('color',new T.Float32BufferAttribute(Array(17).fill(colors).flat(),3))
  const paper=new T.MeshLambertMaterial({vertexColors:true,emissive:'#ad3819',emissiveIntensity:.14})
  for(const x of [-w*.78,w*.78]){
    const lamp=new T.Mesh(body,paper)
    lamp.position.set(x,2.14,d);group.add(lamp)
  }
}

function pavilion(large=false) {
  const group=new T.Group()
  const w=large?2.35:1.65,d=large?1.55:1.17
  const wood=new T.MeshLambertMaterial({color:'#ac7950'}), foot=new T.MeshLambertMaterial({color:'#928d77'})
  wood.name='wood';foot.name='slate'
  const dark=new T.MeshLambertMaterial({color:'#43372d'}),wall=new T.MeshLambertMaterial({color:'#cfc4a1'})
  const box=(x:number,y:number,z:number,a:number,b:number,c:number,m:T.Material)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(a,b,c),m);mesh.position.set(x,y,z);group.add(mesh)
  }
  box(0,-.02,0,w*2.25,.56,d*2.45,foot)
  box(0,.31,0,w*2.38,.14,d*2.55,foot)
  for (const x of [-w,w])for(const z of [-d,d]){
    box(x,.54,z,.42,.32,.42,foot);box(x,1.59,z,.18,2.05,.18,wood)
    box(x,2.59,z,.47,.23,.36,dark);box(x,2.77,z,.68,.15,.54,wood)
  }
  for(const z of [-d,d])box(0,2.69,z,w*2+.4,.22,.2,wood)
  for(const x of [-w,w])box(x,2.71,0,.22,.24,d*2+.4,wood)
  if(large){
    box(0,1.52,-d,w*1.86,2.2,.20,wall)
    for(const x of [-w,w])box(x,1.35,0,.14,1.9,d*1.94,wall)
    for(const x of [-.78,.78]){
      box(x,1.5,-d+.13,.99,1.14,.08,dark)
      const lattice=new T.InstancedMesh(new T.BoxGeometry(1,1,1),wood,11)
      const bar=new T.Object3D()
      for(let i=0;i<11;i++){
        const vertical=i<6
        bar.scale.set(vertical?.038:1.07,vertical?1.20:.042,.05)
        bar.position.set(vertical?x-.49+i*.196:x,vertical?1.5:.93+(i-6)*.285,-d+.184)
        bar.updateMatrix();lattice.setMatrixAt(i,bar.matrix)
      }
      group.add(lattice)
    }
  } else {
    for (const x of [-w,w]){box(x,.99,0,.12,.14,d*2,wood);box(x,.66,0,.09,.09,d*2,wood)}
  }
  roof(group,w*1.37,d*1.57,2.85,1.20)
  box(0,4.07,0,w*2,.13,.18,dark)
  lanterns(group,w,d)
  return group
}

function railDeck(group:T.Group) {
  const deck=new T.Mesh(new T.BoxGeometry(3,.24,2),new T.MeshLambertMaterial({color:'#765d45'}))
  group.add(deck)
  const rail=new T.MeshLambertMaterial({color:'#916f50'})
  for(const x of [-1.38,1.38])for(const z of [-.83,.83]){
    const p=new T.Mesh(new T.BoxGeometry(.13,.87,.13),rail);p.position.set(x,.45,z);group.add(p)
  }
  for(const z of [-.83,.83]){const p=new T.Mesh(new T.BoxGeometry(2.89,.10,.1),rail);p.position.set(0,.84,z);group.add(p)}
}

function specimenTree(group:T.Group,ginkgo:boolean,invalidate:()=>void) {
  const h=ginkgo?6.6:7.3, w=ginkgo?6.25:5.9
  const trunk=new T.Mesh(new T.CylinderGeometry(.13,.37,h*.62,13,3),new T.MeshLambertMaterial({color:'#756043'}))
  trunk.position.y=h*.29;group.add(trunk)
  // The fine sprays bend away from the centre line. Looking around a
  // specimen reveals parallax between the trunk, the near crown and the far crown.
  const mat=foliageMaterial(ginkgo?'ginkgo':'cedar',invalidate)
  const crown=new T.PlaneGeometry(w,h,18,18)
  const pos=crown.getAttribute('position')
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),y=pos.getY(i),c=Math.sin((y/h+.5)*Math.PI)
    pos.setZ(i,(.65*Math.cos(x/w*Math.PI*1.7)+.15*Math.cos(y*.98+x*.91))*c)
  }
  crown.computeVertexNormals()
  for (const a of [0,Math.PI*.50,Math.PI]) {
    const spray=new T.Mesh(crown,mat)
    spray.position.y=h*.5-.14;spray.rotation.y=a-.07;group.add(spray)
  }
}
function teaRows(group:T.Group,x:number,z:number) {
  const mound=new T.DodecahedronGeometry(1,1)
  const bush=new T.InstancedMesh(mound,new T.MeshLambertMaterial(),75)
  const blade=new T.BufferGeometry()
  blade.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.36,.37,-.03,0,.52,.12,.34,.41,0,0,1,-.015],3))
  blade.setIndex([0,1,2,1,4,2,0,2,3,2,4,3]);blade.computeVertexNormals()
  const leaves=new T.InstancedMesh(blade,new T.MeshLambertMaterial({side:T.DoubleSide}),75*45)
  const obj=new T.Object3D(),rnd=seedRandom(431)
  for(let i=0;i<75;i++){
    const row=Math.floor(i/15),col=i%15
    const dx=(col-7)*.45, dz=(row-2)*.92+.032*dx*dx-.55
    const foot=surfaceHeight(x+dx,z+dz)-ground(x,z)
    obj.position.set(dx,foot+.03,dz)
    obj.scale.set(.36,.24+rnd()*.045,.31);obj.rotation.set(0,rnd()*.35,0);obj.updateMatrix()
    bush.setMatrixAt(i,obj.matrix);bush.setColorAt(i,new T.Color('#344e32').offsetHSL(0,0,rnd()*.045))
    for(let j=0;j<45;j++){
      const a=j*2.4+rnd()*.4,rad=.38*Math.sqrt(rnd()),lx=Math.cos(a)*rad,lz=Math.sin(a)*rad*.8
      const h=.16+Math.sqrt(Math.max(0,1-(rad/.40)**2))*.14
      obj.position.set(dx+lx,foot+h,dz+lz)
      obj.rotation.set(.34+1.0*rnd(),a,.17*(rnd()-.5),'YXZ')
      obj.scale.set(.090+rnd()*.035,.14+rnd()*.07,.13);obj.updateMatrix()
      leaves.setMatrixAt(i*45+j,obj.matrix)
      leaves.setColorAt(i*45+j,new T.Color().setHSL(.235+rnd()*.045,.29+rnd()*.14,.23+rnd()*.20))
    }
  }
  group.add(bush,leaves)
  const runoff=new T.Group();runoff.name='runoff';runoff.visible=false
  const mist=new T.MeshBasicMaterial({color:'#94c9c9',transparent:true,opacity:.80})
  for(const offset of [-1.1,.9]){
    const wire=Array.from({length:13},(_,j)=>{
      const dx=offset+Math.sin(j*.41)*.29, dz=-2.9+j*.51
      return new T.Vector3(dx,ground(x+dx,z+dz)-ground(x,z)+.52,dz)
    })
    runoff.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(wire),24,.045,5,false),mist))
  }
  group.add(runoff)
}

function bamboo(group:T.Group) {
  const rnd=seedRandom(8241)
  const grass=new T.MeshLambertMaterial({color:'#607349'}),joints=new T.MeshLambertMaterial({color:'#879069'})
  const stalkGeo=new T.CylinderGeometry(.045,.074,1,7)
  for(let i=0;i<23;i++){
    const h=2.8+rnd()*3.1,x=(rnd()-.5)*3.1,z=(rnd()-.5)*2.1
    const stalk=new T.Mesh(stalkGeo,grass);stalk.position.set(x,h/2,z);stalk.scale.y=h;group.add(stalk)
    for(let k=1;k<=3;k++){const j=new T.Mesh(stalkGeo,joints);j.scale.set(1.18,.06,1.18);j.position.set(x,k*h/4,z);group.add(j)}
  }
  const root=new T.Group()
  root.name='rhizome';root.visible=false;root.position.set(-1.6,.29,1.57)
  const soil=new T.Mesh(new T.BoxGeometry(4,1.13,.46),new T.MeshLambertMaterial({color:'#957151'}))
  soil.position.set(2,.1,0);root.add(soil)
  const line=new T.CatmullRomCurve3([new T.Vector3(.05,.12,.29),new T.Vector3(.81,.25,.29),new T.Vector3(1.83,.14,.29),new T.Vector3(2.75,.28,.29),new T.Vector3(3.82,.20,.29)])
  const ochre=new T.MeshLambertMaterial({color:'#d9b36e'})
  root.add(new T.Mesh(new T.TubeGeometry(line,28,.075,7,false),ochre))
  for(const t of [.16,.35,.56,.86]){
    const p=line.getPoint(t),shoot=new T.Mesh(new T.ConeGeometry(.11,.48,7),ochre)
    shoot.position.copy(p);shoot.position.y+=.20;shoot.rotation.z=-.20;root.add(shoot)
  }
  group.add(root)
}

function pathRibbon(scene:T.Scene,fieldGame:boolean) {
  const nodes=trailSites.map(([x,z])=>new T.Vector3(x,0,z))
  const curve=new T.CatmullRomCurve3(nodes)
  const fieldPlot=(x:number,z:number)=>fieldGame && [7,10].some(i=>{
    const [a,b]=trailSites[i]!
    return Math.abs(x-a)<3.3 && Math.abs(z-b-3.1)<2.60
  })
  const p:number[]=[],colors:number[]=[],indices:number[]=[]
  const c=new T.Color(),dir=new T.Vector3()
  for(let i=0;i<=440;i++){
    const t=i/440,point=curve.getPoint(t);curve.getTangent(t,dir)
    const width=.44+Math.sin(i*.43)*.07
    for(const side of [-1,0,1]){
      const x=point.x-dir.z*width*side,z=point.z+dir.x*width*side
      p.push(x,ground(x,z)+.068,z)
      c.set(side===0?'#928065':'#71654f').multiplyScalar(.91+.1*Math.sin(i*.87))
      colors.push(c.r,c.g,c.b)
    }
    if(i && !fieldPlot(point.x,point.z))for(let j=0;j<2;j++){const n=i*3+j;indices.push(n-3,n,n+1,n-3,n+1,n-2)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals()
  scene.add(new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})))
  const block=new T.BoxGeometry(1,1,1,2,1,2)
  const faces=block.getAttribute('position'),shade:number[]=[]
  for(let i=0;i<faces.count;i++){
    const x=faces.getX(i),z=faces.getZ(i),top=faces.getY(i)>0
    const edge=Math.min(1,Math.abs(x)+Math.abs(z))
    if(top)faces.setY(i,.5-.047*edge)
    const l=top?1-.18*edge:.35
    shade.push(l*.92,l,l*.86)
  }
  block.setAttribute('color',new T.Float32BufferAttribute(shade,3));block.computeVertexNormals()
  const slabs=new T.InstancedMesh(block,new T.MeshLambertMaterial({vertexColors:true}),Math.ceil(curve.getLength()/.30))
  const obj=new T.Object3D(),tint=new T.Color(),random=seedRandom(6737)
  for(let i=0;i<slabs.count;i++){
    const t=(i+.5)/slabs.count, point=curve.getPointAt(t), tangent=curve.getTangentAt(t)
    const yaw=Math.atan2(tangent.x,tangent.z)+(random()-.5)*.15
    const width=.78+.13*random(),depth=.339+.048*random()
    // Keep treads level, but seat every corner in the slope below it. The
    // original 10 cm boxes floated over the downslope edge of the path.
    const top=surfaceHeight(point.x,point.z)+.139
    let base=top-.23
    for(const dx of [-width/2,width/2])for(const dz of [-depth/2,depth/2]){
      const x=point.x+dx*Math.cos(yaw)+dz*Math.sin(yaw)
      const z=point.z-dx*Math.sin(yaw)+dz*Math.cos(yaw)
      base=Math.min(base,surfaceHeight(x,z)-.10)
    }
    obj.position.set(point.x,(base+top)/2,point.z)
    obj.rotation.set(0,yaw,0)
    obj.scale.set(width,top-base,depth)
    if(fieldPlot(point.x,point.z)||top-base>.79)obj.scale.setScalar(0)
    obj.updateMatrix();slabs.setMatrixAt(i,obj.matrix)
    slabs.setColorAt(i,tint.set('#c9c7ac').multiplyScalar(.66+.31*random()))
  }
  slabs.castShadow=slabs.receiveShadow=true;scene.add(slabs)
}

function footbridge(scene:T.Scene,z:number) {
  const x=riverX(z), timber=new T.MeshLambertMaterial({color:'#877059'})
  const sill=new T.MeshLambertMaterial({color:'#6a6557'})
  const y=waterY(z)+1.04
  for(let i=0;i<30;i++){
    const f=i/29-.5,px=x+9.7*f,py=y+.85*Math.cos(f*Math.PI)
    const b=new T.Mesh(new T.BoxGeometry(.35,.19,1.39),timber);b.position.set(px,py,z);scene.add(b)
    if(i%5===0)for(const s of [-1,1]) {
      const post=new T.Mesh(new T.BoxGeometry(.13,1,.13),sill)
      post.position.set(px,py+.48,z+s*.64);scene.add(post)
    }
  }
  for(const s of [-1,1]){
    const points=Array.from({length:20},(_,i)=>{const f=i/19-.5;return new T.Vector3(x+f*9.7,y+.94+.85*Math.cos(f*Math.PI),z+s*.64)})
    scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),22,.06,5,false),timber))
  }
}

function footing(group:T.Group,x:number,z:number,w:number,d:number) {
  const level=ground(x,z)
  const positions:number[]=[],indices:number[]=[]
  const corners=[[-w,-d],[w,-d],[w,d],[-w,d]] as const
  for(const [dx,dz] of corners) positions.push(dx,Math.min(-.24,ground(x+dx,z+dz)-level-.27),dz,dx,.02,dz)
  for(let i=0;i<4;i++){const a=i*2,b=((i+1)%4)*2;indices.push(a,b,b+1,a,b+1,a+1)}
  indices.push(1,7,5,1,5,3)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals()
  group.add(new T.Mesh(geo,new T.MeshLambertMaterial({color:'#716d5d',side:T.DoubleSide})))
}

export function buildLandmarks(scene:T.Scene,invalidate:()=>void,fieldGame=false) {
  pathRibbon(scene,fieldGame);footbridge(scene,17.8)
  const sites=trailSites.map(([x,z],i)=>{
    const group=new T.Group();group.position.set(x,ground(x,z),z)
    if(i===0 || i===2 || i===4 || i===12) {
      const p=pavilion(i===4 || i===2);p.rotation.y=i===4?.53:-.31
      p.scale.setScalar(i===2?.81:1);group.add(p)
      footing(group,x,z,i===4?2.83:2.35,i===4?2.67:1.85)
    }else if(i===3 || i===8 || i===9 || i===11) {
      specimenTree(group,i===11,invalidate)
    }else if(i===7){teaRows(group,x,z)}
    else if(i===10){bamboo(group)}
    else if(i===6) {
      for(let j=0;j<5;j++) {
        const rock=new T.Mesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({color:['#727469','#918b72','#a59370','#7b775f','#8c947d'][j]}))
        rock.scale.set(1.7-j*.13,.43,.85);rock.position.set(j*.22,.38+j*.40,0);group.add(rock)
      }
    }else{railDeck(group);footing(group,x,z,1.52,1.02)}
    scene.add(group);return group
  })
  for(const name of ['slate','wood']){
    const surfaces=new Set<T.MeshLambertMaterial>()
    for(const site of sites)site.traverse(o=>{
      if(o instanceof T.Mesh && o.material instanceof T.MeshLambertMaterial && o.material.name===name)surfaces.add(o.material)
    })
    for(const m of surfaces)m.addEventListener('dispose',()=>surfaces.delete(m))
    new T.TextureLoader().load(import.meta.env.BASE_URL+'story/atlas-'+name+'.webp',tex=>{
      if(!surfaces.size){tex.dispose();return}
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(2,2);tex.colorSpace=T.SRGBColorSpace
      for(const m of surfaces){m.map=tex;if(name==='wood')m.color.set('#efd9c3').multiplyScalar(1.38);else m.color.multiplyScalar(1.95);m.needsUpdate=true}
      invalidate()
    })
  }
  return sites
}
