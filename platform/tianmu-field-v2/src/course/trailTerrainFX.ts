import * as T from 'three'
import { ground, surfaceHeight, seedRandom } from './atlasTerrain'
import type { TrailBeat } from './trailTypes'

type Positions = ReadonlyMap<string,T.Vector3>
interface Phenomenon {
  group:T.Group
  respond:(id:string)=>void
  tick:(dt:number,time:number)=>boolean
}

const up=new T.Vector3(0,1,0)

/** These paths run in world space. The same world coordinates drive the
 * clickable specimens, the terrain, the runoff and the visible cross-section. */
function groundPoint(x:number,z:number,offset=0){
  return new T.Vector3(x,ground(x,z)+offset,z)
}

function smoothSurface(color:string,roughness=.82){
  return new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide})
}

function segment(parent:T.Object3D,a:T.Vector3,b:T.Vector3,width:number,geo:T.BufferGeometry,material:T.Material){
  const piece=new T.Mesh(geo,material)
  piece.position.lerpVectors(a,b,.5)
  piece.quaternion.setFromUnitVectors(up,new T.Vector3().subVectors(b,a).normalize())
  piece.scale.set(width,a.distanceTo(b),width)
  parent.add(piece)
  return piece
}

function placeInstances(parent:T.Group,geo:T.BufferGeometry,material:T.Material,count:number,
    pose:(index:number,item:T.Object3D)=>void){
  const mesh=new T.InstancedMesh(geo,material,count),item=new T.Object3D()
  for(let i=0;i<count;i++){
    item.position.set(0,0,0);item.quaternion.identity();item.scale.setScalar(1)
    pose(i,item);item.updateMatrix();mesh.setMatrixAt(i,item.matrix)
  }
  mesh.frustumCulled=false;parent.add(mesh)
  return mesh
}

function clearEffect(item:Phenomenon|undefined){
  if(!item)return
  const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>()
  item.group.traverse(object=>{
    if(object instanceof T.InstancedMesh)object.dispose()
    if(object instanceof T.Mesh || object instanceof T.LineSegments){
      geometries.add(object.geometry)
      for(const mat of Array.isArray(object.material)?object.material:[object.material])materials.add(mat)
    }
  })
  for(const geo of geometries)geo.dispose()
  for(const mat of materials)mat.dispose()
  item.group.removeFromParent()
}

/** Search adjacent downslope cells. Side preference creates two gullies while
 * a cost for uphill travel keeps the water on descending terrain where possible. */
function waterRoute(head:T.Vector3,mouth:T.Vector3,side:number){
  const steps=32,lanes=9
  const dx=mouth.x-head.x,dz=mouth.z-head.z,length=Math.max(.01,Math.hypot(dx,dz))
  const nx=-dz/length,nz=dx/length
  const rows:T.Vector3[][]=[],parents:number[][]=[]
  let costs:number[]=[]
  for(let i=0;i<=steps;i++){
    const t=i/steps,bend=Math.sin(Math.PI*t),row:T.Vector3[]=[],prior:number[]=[],next:number[]=[]
    const preferred=side*((1-t)*.19+bend*Math.min(1.05,length*.17))
    for(let j=0;j<lanes;j++){
      const deviation=(j-4)*.12*bend
      const offset=preferred+deviation+.14*Math.sin(t*8.8+side)*bend
      const p=groundPoint(head.x+dx*t+nx*offset,head.z+dz*t+nz*offset,.085)
      row.push(p)
      let min=Infinity,from=4
      if(!i)min=0
      else for(let k=Math.max(0,j-2);k<=Math.min(lanes-1,j+2);k++){
        const prev=rows[i-1]![k]!
        const uphill=Math.max(0,p.y-prev.y)
        const score=costs[k]!+uphill*uphill*44+Math.abs(j-k)*.015+Math.abs(deviation)*.014
        if(score<min){min=score;from=k}
      }
      prior.push(from);next.push(min)
    }
    rows.push(row);parents.push(prior);costs=next
  }
  let lane=costs.indexOf(Math.min(...costs))
  const path:T.Vector3[]=[]
  for(let i=steps;i>=0;i--){path.unshift(rows[i]![lane]!);lane=parents[i]![lane]!}
  return path
}

function channel(path:T.Vector3[],width:number,offset:number,material:T.Material,group:T.Group){
  const vertices:number[]=[],indices:number[]=[]
  const tangent=new T.Vector3()
  for(let i=0;i<path.length;i++){
    const p=path[i]!,a=path[Math.max(0,i-1)]!,b=path[Math.min(path.length-1,i+1)]!
    tangent.subVectors(b,a);const norm=Math.max(.001,Math.hypot(tangent.x,tangent.z))
    const w=width*(.70+.18*Math.sin(i*.57)+i/path.length*.35)
    for(const sign of [-1,1]){
      const x=p.x-sign*tangent.z/norm*w,z=p.z+sign*tangent.x/norm*w
      vertices.push(x,ground(x,z)+offset,z)
    }
    if(i){const a=i*2;indices.push(a-2,a-1,a,a,a-1,a+1)}
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,material);group.add(mesh);return geo
}

function teaRain(head:T.Vector3,mouth:T.Vector3,alreadyRaining:boolean):Phenomenon{
  const group=new T.Group();group.name='茶坡 · 双沟汇流'
  const paths=[waterRoute(head,mouth,-1),waterRoute(head,mouth,1)]
  const sediment=smoothSurface('#675f45')
  sediment.polygonOffset=true;sediment.polygonOffsetFactor=-1
  const water=new T.MeshStandardMaterial({color:'#67b3ae',emissive:'#285657',emissiveIntensity:.55,
    metalness:.20,roughness:.24,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2})
  const ribbons=paths.map(p=>{
    channel(p,.125,.078,sediment,group)
    const wet=channel(p,.099,.104,water,group);wet.setDrawRange(0,0);return wet
  })
  // A single draw adds stony banks without covering the water animation.
  const random=seedRandom(1855)
  const pebbles=placeInstances(group,new T.IcosahedronGeometry(1,0),smoothSurface('#998974'),156,(i,o)=>{
    const path=paths[i%2]!,n=1+Math.floor(random()*(path.length-2))
    const p=path[n]!,before=path[n-1]!,after=path[n+1]!,dx=after.x-before.x,dz=after.z-before.z
    const side=(random()<.5?1:-1)*(.10+.097*random())/Math.max(.001,Math.hypot(dx,dz))
    const x=p.x+side*dz,z=p.z-side*dx
    o.position.set(x,surfaceHeight(x,z)+.061,z)
    o.scale.set(.024+.054*random(),.026+.045*random(),.025+.055*random())
    o.rotation.set(.21*random(),random()*6.28,.25*random())
  })
  const stone=new T.Color()
  for(let i=0;i<pebbles.count;i++)pebbles.setColorAt(i,stone.setScalar(.48+.71*random()))
  const droplets=new T.BufferGeometry(),rainCount=112
  const dropPositions=new T.Float32BufferAttribute(new Float32Array(rainCount*6),3)
  dropPositions.setUsage(T.DynamicDrawUsage);droplets.setAttribute('position',dropPositions)
  const rain=new T.LineSegments(droplets,new T.LineBasicMaterial({color:'#b8dee0',transparent:true,opacity:.73,depthWrite:false}))
  rain.frustumCulled=false;group.add(rain)
  const storm=placeInstances(group,new T.IcosahedronGeometry(1,2),smoothSurface('#a5bebb'),10,(i,o)=>{
    const a=i*2.4,r=i===0?0:.73
    o.position.set(head.x+Math.cos(a)*r,head.y+2.46+Math.sin(i*2.2)*.17,head.z+Math.sin(a)*r*.65)
    o.scale.set(.77+i%3*.10,.32+i%3*.085,.60)
  })
  const rainSeeds=Array.from({length:rainCount},(_,i)=>{
    const a=i*2.39996,r=Math.sqrt((i+.5)/rainCount)*1.35
    const x=head.x+Math.cos(a)*r,z=head.z+Math.sin(a)*r*.69
    return {x,z,y:ground(x,z)+.13,phase:(i*.6180339)%1}
  })
  const glints=new T.InstancedMesh(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({color:'#c0e1d4'}),24)
  glints.frustumCulled=false;group.add(glints)
  const rippleMat=new T.MeshBasicMaterial({color:'#b9e3d8',side:T.DoubleSide,transparent:true,opacity:.70,depthWrite:false})
  const ripples=placeInstances(group,new T.RingGeometry(.91,1,36),rippleMat,3,()=>{})
  const tmp=new T.Object3D(),dir=new T.Vector3()
  let elapsed=alreadyRaining?3:0,wet=alreadyRaining,caught=false,carryCloud=alreadyRaining
  function state(dt:number,time:number){
    if(wet)elapsed+=dt
    rain.visible=glints.visible=wet&&elapsed>.18;storm.visible=wet&&carryCloud;ripples.visible=wet&&elapsed>1.2
    if(!wet)return false
    const advance=Math.min(1,elapsed*.63)
    for(const geo of ribbons)geo.setDrawRange(0,Math.max(0,Math.floor(32*advance))*6)
    for(let i=0;i<rainCount;i++){
      const d=rainSeeds[i]!,f=(time*(.73+(i%5)*.043)+d.phase)%1,h=Math.max(.38,head.y+2.28-d.y)
      const x=d.x+f*.13,y=d.y+(1-f)*h
      dropPositions.setXYZ(i*2,x,y,d.z);dropPositions.setXYZ(i*2+1,x-.009,y+.12,d.z+.004)
    }
    dropPositions.needsUpdate=true
    for(let i=0;i<glints.count;i++){
      const path=paths[i%2]!,t=(elapsed*.34+(i*.317)%1)%1
      const sample=t*(path.length-1),j=Math.min(path.length-2,Math.floor(sample))
      const a=path[j]!,b=path[j+1]!
      tmp.position.lerpVectors(a,b,sample-j);tmp.position.y+=.032
      dir.subVectors(b,a);tmp.quaternion.setFromUnitVectors(up,dir.normalize())
      tmp.scale.setScalar(t<=advance?.024:0);tmp.scale.y*=3.3
      tmp.updateMatrix();glints.setMatrixAt(i,tmp.matrix)
    }
    glints.instanceMatrix.needsUpdate=true
    for(let i=0;i<3;i++){
      const t=(elapsed*.69+i/3)%1,r=.09+t*(caught?.86:.64)
      tmp.position.set(mouth.x,mouth.y+.155,mouth.z)
      tmp.rotation.set(-Math.PI/2,0,.1);tmp.scale.set(r,r*.63,1)
      tmp.updateMatrix();ripples.setMatrixAt(i,tmp.matrix)
    }
    ripples.instanceMatrix.needsUpdate=true;return true
  }
  state(0,0)
  return {group,respond:id=>{
    if(id==='tea-slope'||id==='cloud')wet=true
    if(id==='carry-rain'){wet=true;carryCloud=true}
    if(id==='collector')caught=true
  },tick:state}
}

function bambooSection(stand:T.Vector3,buried:T.Vector3,shoot:T.Vector3):Phenomenon{
  const group=new T.Group();group.name='竹林 · 地下鞭剖面'
  const route=new T.CatmullRomCurve3([stand.clone(),buried.clone(),shoot.clone()],false,'catmullrom',.34)
  const n=34,soil:number[]=[],colors:number[]=[],soilIndex:number[]=[],points:T.Vector3[]=[]
  const color=new T.Color(),bankNormal=new T.Vector3(),height=.58
  // A low eroded bank exposes its soil face towards the path. The rhizome sits
  // in this face below its actual moss-covered upper edge, above the trail bed.
  for(let i=0;i<=n;i++){
    const t=i/n,p=route.getPoint(t),v=route.getTangent(t)
    bankNormal.set(v.z,0,-v.x).normalize()
    if(bankNormal.z<0)bankNormal.multiplyScalar(-1)
    const envelope=.64+.36*Math.sin(t*Math.PI)
    const crest=groundPoint(p.x,p.z,height*envelope)
    const root=groundPoint(p.x,p.z,.29*envelope+.035*Math.sin(i*.79));points.push(root)
    const face=crest.clone().addScaledVector(bankNormal,-.070)
    const back=face.clone().addScaledVector(bankNormal,-.29)
    const faceGround=ground(face.x,face.z)
    const profile=[new T.Vector3(face.x,faceGround+.019,face.z),
      new T.Vector3(face.x,faceGround+.17*envelope,face.z),
      new T.Vector3(face.x,faceGround+.39*envelope,face.z),face,back,
      new T.Vector3(back.x,ground(back.x,back.z)+.016,back.z)]
    for(let k=0;k<profile.length;k++){
      const p=profile[k]!;soil.push(p.x,p.y,p.z)
      color.set(['#766248','#a17b50','#94673f','#554a31','#65704c','#5f553e'][k]!)
      color.multiplyScalar(.93+.11*Math.sin(i*1.64+k*.26));colors.push(color.r,color.g,color.b)
      if(i&&k){const a=i*6+k;soilIndex.push(a-7,a-1,a-6,a-6,a-1,a)}
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(soil,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(soilIndex);geometry.computeVertexNormals()
  const bank=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  group.add(bank);geometry.setDrawRange(0,0)
  const rhizome=placeInstances(group,new T.CylinderGeometry(1,1,1,9),smoothSurface('#bd8a43'),n,(i,o)=>{
    const a=points[i]!,b=points[i+1]!,direction=b.clone().sub(a)
    o.position.lerpVectors(a,b,.5);o.quaternion.setFromUnitVectors(up,direction.normalize())
    o.scale.set(.072,a.distanceTo(b)+.012,.066)
  })
  const joints=placeInstances(group,new T.CylinderGeometry(1,.86,1,9),smoothSurface('#e2bb78'),n,(i,o)=>{
    o.position.copy(points[i]!);o.quaternion.setFromUnitVectors(up,points[i+1]!.clone().sub(points[i]!).normalize())
    o.scale.set(.086,.041,.079)
  })
  const rootlets=placeInstances(group,new T.CylinderGeometry(.10,.6,1,5),smoothSurface('#cab489'),n*2,(i,o)=>{
    const p=points[Math.floor(i/2)]!,h=.10+.085*(.5+.5*Math.sin(i*1.7))
    o.position.copy(p);o.position.y-=h*.51;o.position.z+=.022
    o.rotation.set(.16,0,(i%2?1:-1)*(.15+.25*Math.abs(Math.sin(i))))
    o.scale.set(.026,h,.026)
  })
  let reveal=0,goal=0
  function state(dt:number){
    reveal=Math.min(goal,reveal+dt*.7)
    const count=Math.min(n,Math.floor(reveal*n+.001))
    geometry.setDrawRange(0,Math.min(n,count+Number(reveal>0))*30)
    rhizome.count=joints.count=count;rootlets.count=count*2
    return reveal<goal
  }
  state(0)
  return {group,respond:id=>{
    if(id==='stand')goal=Math.max(goal,.50)
    if(id==='rhizome')goal=Math.max(goal,.93)
    if(id==='shoot')goal=1
  },tick:state}
}

function fieldRail(post:T.Vector3,trunk:T.Vector3):Phenomenon{
  const group=new T.Group();group.name='老大树王 · 实地围栏'
  const stone=smoothSurface('#b6b2a0'),weathered=smoothSurface('#918f80')
  const body=new T.BoxGeometry(1,1,1),cap=new T.CylinderGeometry(.65,.85,1,8)
  const left=Math.min(post.x-2.1,trunk.x-1.67),right=Math.max(post.x+.88,trunk.x+1.22)
  const span=Math.max(3,Math.ceil((right-left)/1.34))
  const poles:T.Vector3[]=[]
  for(let i=0;i<=span;i++){
    const t=i/span,x=T.MathUtils.lerp(left,right,t)
    const z=post.z-.17*(x-post.x)**2/Math.max(1,Math.abs(right-left))
    const p=groundPoint(x,z,.018);poles.push(p)
    if(Math.abs(x-post.x)<.57)continue
    const pillar=new T.Mesh(body,weathered);pillar.scale.set(.142,.73,.147);pillar.position.copy(p);pillar.position.y+=.355;group.add(pillar)
    const head=new T.Mesh(cap,stone);head.scale.set(.155,.085,.155);head.position.copy(p);head.position.y+=.754;group.add(head)
  }
  for(let i=1;i<poles.length;i++)for(const level of [.27,.56]){
    const a=poles[i-1]!.clone(),b=poles[i]!.clone();a.y+=level;b.y+=level
    const bar=segment(group,a,b,.089,body,stone);bar.scale.z=.065
  }
  return {group,respond:()=>{},tick:()=>false}
}

export function createTrailTerrainFX(scene:T.Scene,invalidate:()=>void){
  let active:Phenomenon|undefined,station=-1,beatId='',rainSource:T.Vector3|undefined,rainMouth:T.Vector3|undefined
  function setBeat(nextStation:number,beat:TrailBeat,positions:Positions){
    if(station===8&&nextStation===8&&beatId==='tripod-outside-rail'&&beat.id==='reshoot-king'&&active){
      beatId=beat.id;invalidate();return
    }
    if(station===7&&nextStation===7&&beatId==='release-rain'&&beat.id==='catch-the-runoff'&&active){
      // The physical cloud under the pointer has been placed by the player.
      // Keep rendering it after the drag target is retired in the second beat.
      active.respond('carry-rain');beatId=beat.id;invalidate();return
    }
    clearEffect(active);active=undefined
    station=nextStation;beatId=beat.id
    if(station!==7){rainSource=undefined;rainMouth=undefined}
    if(station===7){
      rainSource=(positions.get('tea-slope')??rainSource??positions.get('shoulder')??positions.get('tea-row'))?.clone()
      rainMouth=(positions.get('collector')??positions.get('gully')??rainMouth)?.clone()
      if(rainSource&&rainMouth)active=teaRain(rainSource,rainMouth,beat.id==='catch-the-runoff')
    }
    if(station===8){
      const post=positions.get('fencepost')??positions.get('rail'),trunk=positions.get('trunk-base')??positions.get('king')
      if(post&&trunk)active=fieldRail(post,trunk)
    }
    if(station===10){
      const stand=positions.get('stand'),middle=positions.get('rhizome'),shoot=positions.get('shoot')
      if(stand&&middle&&shoot)active=bambooSection(stand,middle,shoot)
    }
    if(active)scene.add(active.group)
    invalidate()
  }
  return {setBeat,
    respond(id:string,correct:boolean){if(correct&&active){active.respond(id);invalidate()}},
    update(dt:number,time:number){if(active?.tick(Math.max(0,Math.min(.16,dt)),time))invalidate()},
    dispose(){clearEffect(active);active=undefined;rainSource=undefined;rainMouth=undefined}}
}
