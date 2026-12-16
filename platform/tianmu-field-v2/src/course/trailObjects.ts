import { replaceTeachingTree } from '../../public-trail/botany'
import * as T from 'three'
import { ground, seedRandom } from './atlasTerrain'
import { refineTrailProp } from './trailPropsDetail'
import type { TrailKind } from './trailTypes'

type Palette = 'cedar'|'cut'|'dark'|'leaf'|'fern'|'chartreuse'|'gold'|'brass'|'ink'|'canvas'|'paper'|'ivory'|'red'|'rock'|'shale'|'earth'|'loam'|'teal'|'water'|'glass'|'rain'|'light'
type Shape = 'box'|'cylinder'|'cone'|'ball'|'stone'|'leaf'|'fan'|'ring'
type V = readonly [number,number,number]
type Movement = (t:number,good:boolean,time:number,hover:number)=>void

const colors:Record<Palette,string>={
  cedar:'#705039',cut:'#b09160',dark:'#493e32',leaf:'#476a46',fern:'#77954c',chartreuse:'#a5ac63',
  gold:'#d7ad45',brass:'#b18c4f',ink:'#344446',canvas:'#687366',paper:'#ead9b2',ivory:'#f1e5c9',red:'#b44f35',
  rock:'#84928a',shale:'#526264',earth:'#886348',loam:'#b78c61',teal:'#407d80',water:'#64acae',
  glass:'#84b0a6',rain:'#aedbda',light:'#f6dfab',
}

function material(key:Palette){
  const metal=key==='brass'||key==='gold'
  const translucent=key==='water'||key==='glass'||key==='rain'
  return new T.MeshStandardMaterial({
    color:colors[key],metalness:metal?.44:.04,roughness:translucent?.19:metal?.43:.81,
    transparent:translucent,opacity:key==='glass'?.51:key==='water'?.84:1,
    depthWrite:!translucent,
    emissive:key==='rain'?'#3c7981':key==='light'?'#be8b49':'#000000',
    emissiveIntensity:key==='light'?.55:.46,
    side:key==='leaf'||key==='fern'||key==='chartreuse'||key==='gold'||key==='paper'||key==='ivory'||key==='red'?T.DoubleSide:T.FrontSide,
  })
}

function lance(){
  // A keeled blade catches light on either side of its midrib.
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.44,.40,0,0,.52,.15,.44,.40,0,0,1,-.07],3))
  geo.setIndex([0,2,1,1,2,4,0,3,2,2,3,4,1,2,0,4,2,1,2,3,0,4,3,2]);geo.computeVertexNormals()
  return geo
}

function shape(kind:Shape):T.BufferGeometry{
  switch(kind){
    case 'box':return new T.BoxGeometry(1,1,1)
    case 'cylinder':return new T.CylinderGeometry(.5,.5,1,14)
    case 'cone':return new T.ConeGeometry(.5,1,12)
    case 'ball':return new T.SphereGeometry(.5,16,12)
    case 'stone':return new T.IcosahedronGeometry(.5,1)
    case 'leaf':return lance()
    case 'fan':{
      const fan=new T.Shape()
      fan.moveTo(0,0);fan.lineTo(-.062,.23)
      fan.quadraticCurveTo(-.46,.39,-.61,.79)
      fan.quadraticCurveTo(-.43,1.06,-.07,.99);fan.lineTo(0,.84);fan.lineTo(.07,.99)
      fan.quadraticCurveTo(.43,1.06,.61,.79);fan.quadraticCurveTo(.46,.39,.062,.23)
      fan.closePath()
      return new T.ShapeGeometry(fan)
    }
    case 'ring':return new T.TorusGeometry(.45,.049,8,32)
  }
}

export function createTrailArt(redraw:()=>void){
  const surfaces=new Map<Palette,T.Material>()
  const geometry=new Map<Shape,T.BufferGeometry>()
  const photoMaterials=new Map<string,T.MeshBasicMaterial>()
  const leafCuts=new Map<number,T.BufferGeometry>()
  let hillside:T.MeshLambertMaterial|undefined,treeline:T.MeshBasicMaterial|undefined
  let released=false
  const up=new T.Vector3(0,1,0)
  function mat(key:Palette){
    let m=surfaces.get(key)
    if(!m){m=material(key);surfaces.set(key,m)}
    return m
  }
  function geo(kind:Shape){
    let g=geometry.get(kind)
    if(!g){g=shape(kind);geometry.set(kind,g)}
    return g
  }
  function part(parent:T.Object3D,s:Shape,c:Palette,pos:V,scale:V,rot:V=[0,0,0]){
    const m=new T.Mesh(geo(s),mat(c))
    m.position.set(...pos);m.scale.set(...scale);m.rotation.set(...rot);parent.add(m)
    return m
  }
  function rod(parent:T.Object3D,a:V,b:V,width:number,c:Palette,taper=false){
    const start=new T.Vector3(...a),end=new T.Vector3(...b)
    const length=start.distanceTo(end)
    const p=part(parent,taper?'cone':'cylinder',c,[0,0,0],[width,length,width])
    p.position.lerpVectors(start,end,.5);p.quaternion.setFromUnitVectors(up,end.sub(start).normalize());return p
  }
  function group(parent:T.Object3D,pos:V=[0,0,0]){
    const result=new T.Group();result.position.set(...pos);parent.add(result);return result
  }
  function disc(parent:T.Object3D,c:Palette,x:number,y:number,z:number,diameter:number,depth:number){
    return part(parent,'cylinder',c,[x,y,z],[diameter,depth,diameter],[Math.PI/2,0,0])
  }
  function ribbon(parent:T.Object3D,pos:V,twist=0){
    const tie=part(parent,'box','red',pos,[.12,.48,.024],[.08,twist,-.14])
    part(tie,'box','gold',[0,-.35,.59],[.96,.08,.28])
    return tie
  }
  function leaves(parent:T.Object3D,n:number,shade:Palette,pose:(n:number,temp:T.Object3D)=>void,blade:'fan'|'leaf'='leaf') {
    const mesh=new T.InstancedMesh(geo(blade),mat(shade),n)
    const obj=new T.Object3D()
    for(let i=0;i<n;i++){obj.position.set(0,0,0);obj.rotation.set(0,0,0);obj.scale.setScalar(1);pose(i,obj);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix)}
    parent.add(mesh);return mesh
  }
  function rootFan(parent:T.Object3D){
    for(let i=0;i<7;i++){
      const a=i*2.4,x=Math.cos(a),z=Math.sin(a),l=.4+i%3*.12
      const elbow:V=[x*l*.63,.12,z*l*.63],tip:V=[x*l,.04,z*l]
      rod(parent,[0,.36,0],elbow,.145,'cedar');rod(parent,elbow,tip,.085,'cut',true)
    }
  }
  function leafyBranch(parent:T.Object3D,needles:boolean){
    const base=group(parent,[-.27,.11,0])
    rod(base,[0,0,0],[.53,.98,.03],.085,'cedar',true)
    for(let j=0;j<7;j++){
      const s=j%2===0?1:-1,y=.18+j*.105,x=y*.51
      const end:V=[x+s*(.32-j*.019),y+.23,.035*(j%3-1)]
      rod(base,[x,y,0],end,.035,'cut',true)
      if(!needles){
        const blade=part(base,'leaf',j%3?'leaf':'fern',end,[.32,.49,.28],[.14,s*.48,-s*.64])
        rod(blade,[0,.08,.1],[0,.88,.05],.026,'chartreuse',true)
      }
    }
    if(needles){
      const direction=new T.Vector3(),across=new T.Vector3(),out=new T.Vector3()
      leaves(base,208,'fern',(i,o)=>{
        const j=i%8,k=Math.floor(i/8),t=(k+.5)/26,s=j%2===0?1:-1
        const y=j===7?0:.18+j*.105,x=y*.51
        direction.set(j===7?.53:s*(.32-j*.019),j===7?.98:.23,j===7?.03:.035*(j%3-1))
        o.position.set(x,y,0).addScaledVector(direction,t)
        direction.normalize();across.set(direction.y,-direction.x,0).normalize()
        const angle=k*2.39996+j
        out.crossVectors(across,direction).multiplyScalar(Math.sin(angle)).addScaledVector(across,Math.cos(angle))
        o.quaternion.setFromUnitVectors(up,out.addScaledVector(direction,.78).normalize())
        o.scale.set(.036,.147-t*.042,.082)
      })
    }
  }

  function leafCut(variant:number){
    const cached=leafCuts.get(variant)
    if(cached)return cached
    const outline:Array<[number,number]>=variant===1?[
      [0,0],[-.29,.15],[-.50,.44],[-.26,.40],[-.39,.78],[-.14,.57],
      [0,1],[.14,.57],[.39,.78],[.26,.40],[.50,.44],[.29,.15],
    ]:[[0,0]]
    if(variant!==1){
      for(const s of [-1,1]){
        const n=variant===4?28:18
        for(let j=1;j<=n;j++){
          const t=s<0?j/n:1-j/n
          const edge=Math.sin(t*Math.PI)**.86*(.40+.08*(1-t))
          const tooth=variant===4&&j%2===0?.055:0
          outline.push([s*(edge+tooth),t])
        }
      }
    }
    const s=new T.Shape()
    outline.forEach(([x,y],i)=>{if(i)s.lineTo(x,y);else s.moveTo(x,y)});s.closePath()
    const g=new T.ShapeGeometry(s)
    const pos=g.getAttribute('position')
    for(let i=0;i<pos.count;i++)pos.setZ(i,.11*Math.sin(pos.getY(i)*Math.PI)*(1-Math.min(1,Math.abs(pos.getX(i))*2)))
    g.computeVertexNormals();leafCuts.set(variant,g);return g
  }
  function diagnosticBranch(parent:T.Object3D,variant:number){
    if(variant===0){leafyBranch(parent,true);return}
    const stem=group(parent,[-.17,.13,0])
    rod(stem,[0,0,0],[.33,1.10,.035],.063,'cut',true)
    if(variant===2){
      // One terminal leaflet and opposing pairs along the same rachis.
      for(let j=0;j<4;j++)for(const s of [-1,1]){
        const t=.20+j*.17,m=new T.Mesh(leafCut(3),mat(j%2?'fern':'leaf'))
        m.position.set(t*.29,t,.03);m.scale.set(.28,.43,.33);m.rotation.z=-s*.93;stem.add(m)
      }
      part(stem,'leaf','fern',[.28,.89,.03],[.26,.37,.27],[0,0,-.20]);return
    }
    for(let i=0;i<3;i++){
      const y=.20+i*.26,s=i%2?1:-1,node=group(stem,[y*.30,y,.04+i*.024])
      node.rotation.z=-s*(i===2?.42:.84)
      const leaf=new T.Mesh(leafCut(variant),mat(i%2?'leaf':'fern'))
      leaf.scale.set(.74,.68,.46);node.add(leaf)
      rod(node,[0,.02,.014],[0,.60,.053],.010,'chartreuse',true)
      if(variant===3)for(const side of [-1,1]){
        rod(node,[0,.07,.025],[side*.14,.31,.052],.014,'chartreuse')
        rod(node,[side*.14,.31,.052],[side*.085,.50,.046],.010,'chartreuse',true)
      }
      if(variant===1)for(const side of [-1,1])rod(node,[0,.09,.041],[side*.21,.36,.051],.013,'chartreuse',true)
    }
  }
  function photoStand(parent:T.Object3D,file:string){
    const frame=group(parent,[0,.80,0])
    frame.rotation.x=-.12
    rod(parent,[0,.08,-.27],[0,.94,-.12],.10,'cut')
    part(parent,'box','cedar',[0,.07,-.1],[.86,.12,.43])
    part(frame,'box','cedar',[0,0,0],[1.42,1.08,.10])
    part(frame,'box','ivory',[0,.005,.072],[1.37,1.02,.023])
    let photograph=photoMaterials.get(file)
    if(!photograph){
      photograph=new T.MeshBasicMaterial({color:'#e5ddc1',toneMapped:false,side:T.DoubleSide})
      photoMaterials.set(file,photograph)
      const m=photograph
      const path='art/'+file
      const plate=fieldPlateWaiting(m,file,redraw)
      new T.TextureLoader().load(import.meta.env.BASE_URL+path,tex=>{
        if(released){tex.dispose();return}
        plate.release()
        tex.colorSpace=T.SRGBColorSpace;m.map=tex;m.color.set('#ffffff');m.needsUpdate=true
        // Fit the full evidence image inside the mount without stretching or cropping.
        for(const mesh of photoPlanes){
          if(mesh.material===m)fitPhoto(mesh,tex)
        }
        redraw()
      },undefined,plate.missing)
    }
    const plane=new T.Mesh(new T.PlaneGeometry(1,1),photograph)
    plane.userData.privateGeometry=true;plane.position.set(0,.016,.090);frame.add(plane);photoPlanes.add(plane)
    if(photograph.map)fitPhoto(plane,photograph.map);else plane.scale.set(1.26,.91,1)
    for(const x of [-.54,.54])part(frame,'box','brass',[x,.48,.101],[.07,.13,.047])
    return frame
  }
  const photoPlanes=new Set<T.Mesh>()
  function fitPhoto(mesh:T.Mesh,tex:T.Texture){
    const image=tex.image as HTMLImageElement
    const ratio=(image.naturalWidth||image.width)/(image.naturalHeight||image.height)
    mesh.scale.set(Math.min(1.27,.90*ratio),Math.min(.90,1.27/ratio),1)
  }
  function tissue(parent:T.Object3D,variant:number){
    const paper=group(parent,[0,.27,0]);paper.rotation.x=-.72;paper.rotation.z=-.32
    if(variant===0){
      // Two thin folded laminae meet along a crease.
      for(const s of [-1,1]){
        const fold=part(paper,'leaf','ivory',[s*.12,0,0],[.44,.80,.51],[0,s*.40,0]);fold.rotation.z=-s*.13
      }
      rod(paper,[0,.06,.05],[.02,.72,.04],.019,'cut')
    }else if(variant===1){
      part(paper,'ball','dark',[0,.35,0],[.55,.84,.16])
      part(paper,'leaf','leaf',[0,0,.081],[.62,.81,.70])
      rod(paper,[0,.05,.11],[0,.73,.10],.023,'cut')
    }else{
      const slab=part(paper,'ball',variant===2?'cut':'teal',[0,.37,0],[.60,.77,.14])
      if(variant===2){
        const hairs=new T.InstancedMesh(geo('cone'),mat('ivory'),95),o=new T.Object3D()
        for(let j=0;j<hairs.count;j++){
          const a=j*2.4,r=Math.sqrt((j+.5)/hairs.count)*.46
          o.position.set(Math.cos(a)*r,Math.sin(a)*r,.39*Math.sqrt(Math.max(0,1-4*r*r)))
          o.rotation.set(.83,0,.3*Math.sin(j));o.scale.set(.021,.084,.071);o.updateMatrix();hairs.setMatrixAt(j,o.matrix)
        }
        slab.add(hairs)
      }else{
        part(paper,'ball','glass',[-.074,.43,.077],[.18,.42,.04],[0,0,-.13])
      }
    }
    return paper
  }

  function ridgeMaterials(){
    if(!hillside){
      const terrain=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
      const trees=new T.MeshBasicMaterial({side:T.DoubleSide,color:'#aebfa9',alphaTest:.42,visible:false})
      hillside=terrain;treeline=trees
      if(typeof document!=='undefined'){
        const loader=new T.TextureLoader()
        loader.load(import.meta.env.BASE_URL+'story/atlas-floor.webp',tex=>{
          if(released){tex.dispose();return}
          tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
          terrain.map=tex;terrain.color.setRGB(2.18,2.24,2.18);terrain.needsUpdate=true
        })
        loader.load(import.meta.env.BASE_URL+'story/atlas-pine.webp',tex=>{
          if(released){tex.dispose();return}
          tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;trees.map=tex;trees.visible=true;trees.needsUpdate=true
        })
      }
    }
    return {slope:hillside,tree:treeline!}
  }
  function build(kind:TrailKind,variant=kind==='archive'?2:0,site?:{id?:string;position:V;scale?:number}) {
    const model=new T.Group(),detail=group(model)
    let height=1.3
    let move:Movement=()=>{}
    switch(kind){
      case 'letter': {
        // The first envelope rests against a stone, unlike the carried reply.
        if(site?.id==='envelope')part(detail,'stone','shale',[0,.012,-.22],[1.64,.34,1.24],[.16,.06,0])
        const packet=group(detail,[0,.085,.36])
        packet.rotation.x=-1.22;packet.rotation.y=-.10;packet.rotation.z=-.095
        part(packet,'box','paper',[0,.48,0],[1.23,.84,.057])
        rod(packet,[-.59,.10,.033],[0,.52,.04],.011,'cut')
        rod(packet,[.59,.10,.033],[0,.52,.04],.011,'cut')
        const page=part(packet,'box','ivory',[0,.53,0],[1.05,.66,.045])
        for(let i=0;i<5;i++)part(page,'box','cut',[-.09,.17-i*.085,.54],[.48-(i%3)*.08,.012,.10])
        const fold=group(packet,[0,.90,.042])
        const flap=new T.Shape();flap.moveTo(-.61,0);flap.lineTo(.61,0);flap.lineTo(.08,-.42);flap.quadraticCurveTo(0,-.48,-.08,-.42);flap.closePath()
        const top=new T.Mesh(new T.ShapeGeometry(flap),mat('ivory'));top.userData.privateGeometry=true;fold.add(top)
        disc(fold,'red',0,-.36,.021,.205,.032);disc(fold,'brass',0,-.36,.045,.075,.01)
        part(packet,'box','cut',[.43,.71,.044],[.17,.20,.012],[0,0,-.06])
        part(packet,'box','teal',[.43,.71,.052],[.14,.167,.009],[0,0,-.06])
        part(packet,'leaf','paper',[.417,.65,.063],[.07,.109,.13],[0,0,-.2])
        move=(t,good)=>{
          packet.rotation.x=-1.22+(good?.94*t:0);packet.position.y=.085+(good?.27*t:0)
          fold.rotation.x=good?-Math.min(1,t*1.35)*2.27:0;page.position.y=.54+(good?t*.43:0)
          packet.rotation.z=-.095+(good?.082*t:0)
        }
        height=1.10;break
      }
      case 'ridge': {
        const relief=new T.PlaneGeometry(3.6,2.26,78,46);relief.rotateX(-Math.PI/2)
        const pos=relief.getAttribute('position'),shades:number[]=[]
        const color=new T.Color(),forest=new T.Color('#496b54'),outcrop=new T.Color('#85877b'),uv=relief.getAttribute('uv')
        const [sx,sy,sz]=site?.position??[0,0,0],scale=site?.scale??1
        const saddle=(x:number,z:number)=>{
          const axis=z-.16*Math.sin(2.8*x)-.055*Math.cos(6.2*x)
          const left=Math.exp(-((x+.60)**2/.22+axis**2/.21))
          const right=Math.exp(-((x-.63)**2/.18+axis**2/.23))
          const foothills=.24*Math.exp(-(x*x*.51+axis*axis*3.5))
          const edge=Math.max(0,1-(x/1.8)**4)*Math.max(0,1-(z/1.13)**4)
          const folded=.11*Math.abs(Math.sin(8.5*x+5.6*axis+1.7*Math.sin(axis*3)))+.036*Math.sin(19*x-5*z)
          const bed=site?(ground(sx+x*scale,sz+z*scale)-sy)/scale:0
          return bed+(foothills+left*.78+right*.94+folded*.55)*edge-.048-(1-edge)*.10
        }
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i),z=pos.getZ(i),y=saddle(x,z)
          const grade=Math.hypot(saddle(x+.04,z)-y,saddle(x,z+.04)-y)/.04
          pos.setY(i,y);uv.setXY(i,(sx+x*scale)*.455,(sz+z*scale)*.46)
          color.copy(forest).lerp(outcrop,T.MathUtils.clamp((grade-.6)*.46+Math.sin(8.1*x+4.7*z)*.09,.04,.82))
          color.multiplyScalar(.91+.11*Math.sin(2.2*x+5.7*z));shades.push(color.r,color.g,color.b)
        }
        relief.setAttribute('color',new T.Float32BufferAttribute(shades,3));relief.computeVertexNormals()
        const m=ridgeMaterials(),ridge=new T.Mesh(relief,m.slope)
        ridge.userData.privateGeometry=true;ridge.userData.saddle=true;detail.add(ridge)
        const geometry=new T.PlaneGeometry(1,1);geometry.translate(0,.5,0)
        const trees=new T.InstancedMesh(geometry,m.tree,680),o=new T.Object3D(),rnd=seedRandom(279)
        trees.userData.privateGeometry=true;trees.userData.decorative=true
        for(let i=0;i<trees.count/2;i++){
          const x=(rnd()-.5)*2.94,z=(rnd()-.5)*1.70,y=saddle(x,z)
          const h=.061+rnd()*.122,angle=rnd()*Math.PI
          o.position.set(x,y-.018,z);o.scale.set(h*.70,h,h*.70)
          for(let j=0;j<2;j++){o.rotation.y=angle+j*Math.PI/2;o.updateMatrix();trees.setMatrixAt(i*2+j,o.matrix)}
        }
        detail.add(trees);model.userData.inspectAnchor=new T.Vector3(0,saddle(0,0)+.02,0)
        height=1.20;break
      }
      case 'tree':case 'ginkgo': {
        const tree=group(detail)
        rod(tree,[0,.02,0],[.03,1.71,-.05],.21,'cedar',true);rootFan(tree)
        const snag=kind==='tree'&&variant===4,broad=kind==='ginkgo'||variant%3===1
        for(let i=0;i<(snag?5:14);i++){
          const a=i*2.4,y=.50+i*(snag?.22:.077),r=snag?.19+i%3*.072:.54-i*.016
          rod(tree,[.02,y,0],[Math.cos(a)*r,y+.26,Math.sin(a)*r],.065,'cedar',true)
        }
        const count=broad?160:250
        if(!snag)leaves(tree,count,kind==='ginkgo'?'gold':broad?'fern':'leaf',(i,o)=>{
          const a=i*2.4,b=Math.floor(i/14)%11/11,j=i%14,level=j/14
          const rr=(.57-.26*level)*(.54+b*.70)
          o.position.set(Math.cos(a)*rr,.61+level*1.14+.19*Math.sin(i*2.7),Math.sin(a)*rr)
          o.rotation.set(.55+b*.6,-a,-.45+Math.sin(i*2.1)*.7)
          o.scale.set(broad?.20:.14,broad?.22:.34,.32)
        },kind==='ginkgo'?'fan':'leaf')
        move=(t,good,time,hover)=>{tree.rotation.z=Math.sin(time*1.2)*.011+(good?.055*Math.sin(t*Math.PI):0)+hover*.017}
        height=1.87;break
      }
      case 'branch':case 'plant':{
        const branch=group(detail)
        if(kind==='plant' && variant===8){
          for(let i=0;i<7;i++){
            const a=i*2.40,ex=Math.sin(a)*.45,ez=Math.cos(a)*.30
            rod(branch,[ex*.2,-.11,ez*.2],[ex,.49,ez],.055,'cedar',true)
          }
          for(let j=0;j<2;j++)leaves(branch,100,j?'leaf':'fern',(i,o)=>{
            const a=i*2.4+j*.37,r=Math.sqrt((i+.5)/100)
            o.position.set(Math.sin(a)*r*.70,.37+.34*Math.sqrt(1-r*r),Math.cos(a)*r*.48)
            o.rotation.set(.72+(i%5)*.12,a,(i%3-1)*.22,'YXZ');o.scale.set(.13,.21,.16)
          })
          height=.95;break
        }
        if(kind==='branch')diagnosticBranch(branch,variant)
        else if(variant===4){
          for(let i=0;i<3;i++){const sprig=group(branch,[(i-1)*.24,0,(i%2)*.14]);sprig.scale.setScalar(.73);sprig.rotation.z=(i-1)*.36;diagnosticBranch(sprig,3)}
        }else leafyBranch(branch,false)
        if(kind==='plant')rootFan(branch)
        move=(t,good)=>{branch.rotation.y=good?t*.71:0;branch.position.y=good?t*.15:0}
        height=1.32;break
      }
      case 'cone':{
        const cone=group(detail,[0,.15,0])
        cone.rotation.z=-.17
        part(cone,'ball','dark',[0,.48,0],[.57,.94,.57])
        for(let i=0;i<39;i++){
          const a=i*2.4,t=(i+.5)/39,r=.27*Math.sin(Math.PI*t)**.57
          const scale=part(cone,'leaf',i%4?'cedar':'cut',[Math.sin(a)*r,.085+t*.81,Math.cos(a)*r],[.23,.21,.32],[.76,a,0])
          scale.rotateY(Math.PI)
        }
        rod(cone,[0,.90,0],[.15,1.10,.04],.08,'cedar');height=1.21
        move=(t,good)=>{cone.rotation.y=good?t*1.6:0;cone.position.y=.15+(good?.13*t:0)};break
      }
      case 'bark':{
        if(variant===4){
          const frame=photoStand(detail,'detail.webp')
          move=(t,g)=>{frame.rotation.y=g?t*.22:0};height=1.38;break
        }
        const log=group(detail,[0,.60,0]);log.rotation.z=-.92;log.rotation.x=.17
        part(log,'cylinder','cedar',[0,0,0],[.62,1.31,.60])
        part(log,'cylinder','cut',[0,.67,0],[.58,.04,.57])
        for(let i=0;i<14;i++){
          const a=i*2.4,x=Math.cos(a)*.30,z=Math.sin(a)*.295
          rod(log,[x,-.62,z],[x+.024*Math.sin(i),.60,z],.041,i%3?'dark':'cut')
        }
        if(variant===1)for(let i=0;i<5;i++){
          const flap=part(log,'leaf',i%2?'cut':'cedar',[(i-2)*.085,-.52+i*.044,.28],[.12,.73,.65],[.29+i*.075,.16*i,.11-i*.04])
          flap.rotateY(.28)
        }
        for(const r of [.17,.32,.45])part(log,'ring','cedar',[0,.695,0],[r,r,.11],[Math.PI/2,0,0])
        move=(t,g)=>{log.rotation.y=g?t*.78:0};height=1.12;break
      }
      case 'root':case 'soil':{
        if(kind==='root'&&variant===4){
          for(let i=0;i<6;i++){
            const x=(i-2.5)*.21,y=.37+.07*Math.sin(i*.88)
            rod(detail,[x-.13,y,0],[x+.13,y+.024,.025],.146,'cut')
            part(detail,'ring','dark',[x-.08,y+.005,.004],[.16,.16,.31],[0,Math.PI/2,0])
            if(i%2===0)rod(detail,[x,y-.03,0],[x-.08,.09,.12],.028,'ivory',true)
          }
          part(detail,'cone','fern',[.41,.63,.01],[.24,.50,.23]);height=.92;break
        }
        const bed=group(detail)
        for(let i=0;i<3;i++)part(bed,'box',(['earth','loam','dark'] as Palette[])[i]!,[0,.16+i*.27,0],[1.25,.28,.70],[0,-.08,0])
        const exposed=group(bed,[0,.40,.374])
        for(let i=0;i<7;i++){
          const x=(i-3)*.135,y=Math.sin(i*1.1)*.08
          rod(exposed,[x,y,0],[x+.16,y+.07,.005],.055,'cut')
          rod(exposed,[x+.06,y+.02,.015],[x-.05,y-.18,.02],.031,'ivory',true)
        }
        if(kind==='root'){rod(bed,[.14,.75,.03],[.13,1.17,.05],.115,'cedar');part(bed,'leaf','leaf',[.13,1.08,.05],[.21,.28,.2],[0,0,-.72])
          if(variant===5){rod(bed,[-.4,.74,0],[-.39,1.43,-.05],.28,'cedar');rod(bed,[-.39,.88,0],[.14,.75,.03],.113,'cut')}}
        move=(t,g)=>{bed.rotation.y=g?t*.29:0;exposed.position.z=.374+(g?t*.12:0)}
        height=kind==='root'?1.36:.83;break
      }
      case 'sample':{
        const stand=group(detail)
        part(stand,'box','cedar',[0,.13,0],[1.22,.15,.82])
        part(stand,'box','ivory',[0,.22,0],[1.13,.04,.75])
        const item=variant<4?tissue(stand,variant):group(stand,[0,.26,0])
        if(variant>=4){
          for(let i=0;i<7;i++){
            const a=i*2.4,x=Math.cos(a)*.30,z=Math.sin(a)*.21
            if(variant===4){
              const strip=part(item,'cone',i%2?'cut':'loam',[x,.19,z],[.12,.54,.10],[.77,a,.51])
              part(strip,'ring','dark',[0,.14,0],[.60,.61,.48],[Math.PI/2,0,0])
            }else{
              const fruit=part(item,'ball',variant===5?'cedar':'ivory',[x,.18,z],variant===5?[.28,.31,.27]:[.19,.30,.15],[.72,a,0])
              if(variant===5)part(fruit,'ring','cut',[0,.01,0],[.93,.94,.27])
            }
          }
        }
        part(stand,'box','brass',[-.42,.35,-.15],[.13,.08,.30])
        const pitch=item.rotation.x
        move=(t,g)=>{item.position.y=.26+(g?t*.23:0);item.rotation.x=pitch+(g?t*.37:0)}
        height=1.04;break
      }
      case 'rain':{
        const cloud=group(detail,[0,1.22,0])
        for(let i=0;i<8;i++){
          const angle=i*2.4,r=i===0?0:.37
          part(cloud,'ball',i%3?'ivory':'rock',[Math.cos(angle)*r,.04+(i%3)*.08,Math.sin(angle)*r*.65],
            [.75-i%3*.08,.45+i%3*.09,.54])
        }
        const drops=Array.from({length:8},(_,i)=>part(cloud,'ball','rain',[Math.sin(i*2.4)*.38,0,Math.cos(i*2.4)*.22],[.038,.15,.034]))
        move=(t,g,time)=>{cloud.position.y=1.20+.052*Math.sin(time*1.3);cloud.rotation.y=.05*Math.sin(time*.45)
          drops.forEach((d,i)=>{d.position.y=-.06-((time*(g&&t>.01?1:.57)+i/8)%1)*.7})}
        height=1.77;break
      }
      case 'stream':{
        const slopes=group(detail)
        for(let i=0;i<7;i++)part(slopes,'stone',i%2?'rock':'shale',[Math.cos(i*2.4)*.49,.14,Math.sin(i*2.4)*.33],[.31,.25,.30])
        part(slopes,'ball','water',[0,.12,0],[1.13,.15,.81])
        const ripples=[0,1,2].map(()=>part(slopes,'ring','rain',[0,.22,0],[.3,.3,.4],[Math.PI/2,0,0]))
        const drops=Array.from({length:8},(_,i)=>part(slopes,'ball','rain',[(i%3-1)*.17,.6,Math.sin(i)*.15],[.052,.17,.052]))
        for(let i=0;i<3;i++)rod(slopes,[-.40,.21+i*.02,i*.12-.13],[.38,.19,i*.12-.20],.036,'rain')
        move=(t,g,time,hover)=>{
          const flow=time*(g&&t>0?1.75:.58)
          for(let i=0;i<drops.length;i++){
            const d=drops[i]!, f=(flow+i*.161)%1
            d.position.y=.23+(1-f)*(.75+hover*.3);d.visible=g&&t>0
          }
          ripples.forEach((r,i)=>{const f=(flow*.68+i/3)%1;r.scale.set(.18+f*.89,.18+f*.59,.19);r.visible=f<.87})
        }
        height=.53;break
      }
      case 'bridge': {
        const base=group(detail)
        for(const x of [-.67,.67]){
          part(base,'box','rock',[x,.18,0],[.32,.36,.92])
          rod(base,[x,.20,-.36],[x,.79,-.36],.073,'cedar')
          rod(base,[x,.20,.36],[x,.79,.36],.073,'cedar')
        }
        for(const z of [-.35,.35])rod(base,[-.72,.76,z],[.72,.76,z],.069,'cut')
        const boards=Array.from({length:8},(_,i)=>part(base,'box',i%2?'cedar':'cut',[(i-3.5)*.18,.36+.08*Math.cos((i-3.5)*.37),0],[.166,.105,.81]))
        const plank=boards[5]!
        move=(t,g)=>{plank.rotation.z=g?(1-t)*.32:.32;plank.position.y=.43+(g?1-t:1)*.14}
        height=.88;break
      }
      case 'camera':case 'lens': {
        const instrument=group(detail,[0,.76,0])
        if(kind==='camera'){
          for(let i=0;i<3;i++){const a=i*2.094-.12;rod(detail,[Math.sin(a)*.42,0,Math.cos(a)*.42],[0,.83,0],.058,'brass')}
          part(instrument,'box','ink',[0,.11,0],[.82,.53,.39]);part(instrument,'box','canvas',[0,.12,.201],[.77,.32,.025])
          part(instrument,'box','brass',[-.19,.41,0],[.25,.095,.26])
          part(instrument,'box','ink',[.14,.43,0],[.27,.17,.22]);disc(instrument,'glass',.14,.44,.127,.11,.03)
        }else{
          rod(detail,[-.44,.16,0],[0,.77,0],.12,'cut')
          rod(detail,[-.47,.13,0],[-.29,.41,0],.15,'brass')
        }
        const lens=group(instrument,[0,kind==='camera'?.12:.18,.23])
        disc(lens,'brass',0,0,0,.53,.22);disc(lens,'ink',0,0,.13,.45,.08);disc(lens,'glass',0,0,.18,.36,.045)
        part(lens,'ring','brass',[0,0,.20],[.43,.43,.30]);disc(lens,'rain',-.066,.080,.21,.062,.008)
        const shutter=part(lens,'ball','light',[0,0,.214],[.01,.01,.01]);shutter.visible=false
        move=(t,g)=>{shutter.visible=g&&t>.03&&t<.68;const f=g?Math.sin(Math.min(1,t/.68)*Math.PI):0;shutter.scale.set(f*.50,f*.50,.02);lens.rotation.z=g?t*.54:0}
        height=1.37;break
      }
      case 'stake':case 'pin':case 'flag':case 'post':{
        const post=group(detail)
        if(kind==='stake'&&variant===4){
          for(const x of [-.48,.48]){
            part(post,'box','rock',[x,.45,0],[.22,.86,.23]);part(post,'stone','rock',[x,.92,0],[.31,.25,.30])
          }
          for(const y of [.25,.62])part(post,'box','shale',[0,y,0],[.98,.13,.12])
          height=1.1;break
        }
        if(kind==='stake'&&variant===8){part(post,'box','ivory',[0,.72,.065],[.20,1.35,.06]);for(let i=0;i<16;i++)part(post,'box','ink',[-.034,.13+i*.077,.103],[i%5?.059:.124,.013,.01])}const mastHeight=kind==='pin'?.9:1.28
        rod(post,[0,0,0],[0,mastHeight,0],kind==='post'?.14:.073,kind==='pin'?'brass':'cut')
        if(kind==='flag'){
          const flag=part(post,'leaf','red',[0,mastHeight-.08,0],[.35,.64,.24],[0,.08,-1.55])
          move=(t,g,time)=>{flag.rotation.x=Math.sin(time*2.2)*.18;post.rotation.y=g?t*.32:0}
        }else if(kind==='post'){
          part(post,'cone','brass',[0,mastHeight+.10,0],[.31,.24,.31])
          part(post,'box','red',[0,.83,0],[.17,.18,.16]);ribbon(post,[.08,.74,.015])
        }else if(kind==='stake'){
          for(let i=0;i<5;i++)part(post,'box',i%2?'red':'ivory',[0,.22+i*.19,.045],[.12,.083,.04])
        }else part(post,'ball','red',[0,mastHeight,0],[.33,.31,.33])
        height=mastHeight+.18;break
      }
      case 'rock':{
        const stone=part(detail,'stone','rock',[0,.39,0],[1.22,.86,.92],[.12,.54,-.17])
        for(let i=0;i<4;i++)rod(stone,[-.32+i*.16,.13,.33],[-.24+i*.13,.39,.21],.029,'ivory')
        move=(t,g)=>{stone.rotation.y=.54+(g?t*.63:0)};height=.94;break
      }
      case 'bamboo':{
        const b=group(detail)
        if(variant===4){
          for(let i=0;i<4;i++)part(b,'cone',i%2?'cedar':'cut',[0,.18+i*.22,0],[.64-i*.10,.56-i*.035,.57-i*.09])
          part(b,'leaf','fern',[0,.88,0],[.19,.30,.21],[0,0,-.24]);height=1.2;break
        }
        for(let i=0;i<5;i++){
          const a=i*2.4,x=Math.cos(a)*.28,z=Math.sin(a)*.21,h=1.25+(i%3)*.25
          rod(b,[x,0,z],[x+.075,h,z],.082,'fern')
          for(let j=1;j<5;j++)part(b,'cylinder','chartreuse',[x+.075*j/5,h*j/5,z],[.094,.034,.094])
          const k=part(b,'leaf','leaf',[x+.055,h*.72,z],[.13,.37,.17],[.3,a,-.66]);k.rotateY(a)
        }
        move=(t,g,time)=>{b.rotation.z=Math.sin(time)*.016+(g?.11*Math.sin(t*Math.PI):0)};height=1.87;break
      }
      case 'journal':case 'archive':{
        const photos:Record<number,string>={0:'king-2010.webp',
          12:'floor.webp',13:'detail.webp',14:'canopy.webp'}
        if(kind==='archive'&&photos[variant]){
          const frame=photoStand(detail,photos[variant]!)
          move=(t,g)=>{frame.rotation.y=g?t*.19:0};height=1.41;break
        }
        const book=group(detail)
        book.rotation.y=-.19
        if(kind==='archive'){
          part(book,'box','cedar',[0,.30,0],[1.2,.56,.81])
          part(book,'box','ink',[0,.59,0],[1.06,.05,.68])
          for(let i=0;i<3;i++)part(book,'box',i%2?'paper':'ivory',[(i-1)*.12,.62,-.08+i*.055],[.64,.034,.40],[0,i*.08,0])
          const lid=group(book,[0,.62,-.41]);part(lid,'box','cut',[0,.045,.41],[1.24,.11,.86]);part(lid,'box','brass',[0,-.014,.86],[.19,.14,.05])
          move=(t,g)=>{lid.rotation.x=g?-1.83*t:0};height=.83
        }else{
          book.rotation.x=-.24
          part(book,'box','canvas',[0,.21,0],[1.22,.16,.84]);part(book,'box','paper',[0,.33,0],[1.16,.09,.79])
          const page=group(book,[-.54,.40,0]);part(page,'box','ivory',[.51,0,0],[1.02,.025,.76])
          for(let j=0;j<4;j++)rod(page,[.13,.024,j*.12-.24],[.65+(j%2)*.13,.024,j*.12-.24],.013,'cut')
          ribbon(book,[.31,.23,.39],.3);move=(t,g)=>{page.rotation.z=g?t*2.12:0};height=.72
        }
        break
      }
      case 'bird':{
        const body=group(detail,[0,.22,0])
        part(body,'ball','teal',[0,.56,0],[.59,.72,.83],[-.28,0,0]);part(body,'ball','teal',[0,.88,.23],[.47,.45,.49])
        part(body,'cone','brass',[0,.87,.57],[.14,.37,.14],[Math.PI/2,0,0])
        for(const s of [-1,1]){part(body,'ball','ink',[s*.19,.92,.37],[.085,.085,.085]);rod(body,[s*.11,.02,.10],[s*.13,.31,.06],.041,'dark')}
        const wings=[-1,1].map(s=>part(body,'leaf','teal',[s*.22,.64,.03],[.41,.69,.45],[2.13,0,s*.32]))
        part(body,'leaf','ink',[0,.43,-.12],[.35,.91,.32],[-1.8,0,0])
        move=(t,g,time)=>{body.position.y=.22+(g?.37*Math.sin(t*Math.PI):0);wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*(.32+(g?.72*Math.sin(t*11):.04*Math.sin(time))))}
        height=1.35;break
      }
      case 'basket':{
        const basket=group(detail)
        part(basket,'cylinder','cut',[0,.37,0],[.89,.62,.81])
        for(let i=0;i<5;i++)part(basket,'ring',i%2?'cedar':'cut',[0,.13+i*.12,0],[.94,.86,.64],[Math.PI/2,0,0])
        for(let i=0;i<16;i++){const a=i*Math.PI/8;rod(basket,[Math.cos(a)*.43,.07,Math.sin(a)*.38],[Math.cos(a)*.44,.68,Math.sin(a)*.40],.033,'cedar')}
        const handle=part(basket,'ring','cedar',[0,.73,0],[.92,1.08,.68])
        for(let i=0;i<8;i++)part(basket,'ball',i%3?'fern':'gold',[Math.sin(i*2.4)*.26,.68+(i%2)*.07,Math.cos(i*2.4)*.24],[.22,.17,.20])
        move=(t,g)=>{handle.rotation.x=g?t*.54:0;basket.position.y=g?.10*t:0};height=1.35;break
      }
    }
    const original=detail.children[0]
    if(!replaceTeachingTree(kind,variant,model,site?.id))refineTrailProp(kind,variant,model,site?.id)
    if(site?.id==='litter'){
      detail.rotation.x=-1.25
      detail.position.z=.53
    }
    if(original&&original.parent!==detail){
      move=(t,good,time,hover)=>{
        if(site?.id==='neighbour')return
        const lift=kind==='tree'?0:kind==='sample'?.05:.14
        detail.position.y=(site?.id==='litter'?.025:0)+(good?lift*t:0)
        detail.rotation.y=good?(kind==='tree'?.04:.39)*t:0
        detail.rotation.z=kind==='branch'?.009*Math.sin(time)+hover*.014:0
      }
    }
    return {
      model,detail,height,move,
      dispose(){model.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();if(o instanceof T.Mesh&&o.userData.privateGeometry){photoPlanes.delete(o);o.geometry.dispose();if(o.userData.privateMaterial)o.material.dispose()}});model.clear()},
    }
  }
  return {build,dispose:()=>{
    released=true
    hillside?.map?.dispose();hillside?.dispose();treeline?.map?.dispose();treeline?.dispose()
    for(const m of photoMaterials.values()){m.map?.dispose();m.dispose()}
    for(const m of surfaces.values())m.dispose()
    for(const g of geometry.values())g.dispose()
    for(const g of leafCuts.values())g.dispose()
    surfaces.clear();geometry.clear();leafCuts.clear();photoPlanes.clear();photoMaterials.clear()
  }}
}

// A temporary physical label on the photo plane, not a substitute photograph.
// Preserve the ray-cast target and leave the centre clear for its indicator.
function fieldPlateWaiting(material:T.MeshBasicMaterial,file:string,invalidated:()=>void){
  const labels:Record<string,string>={'king-2010.webp':'旧照','floor.webp':'地表','detail.webp':'树皮','canopy.webp':'林冠'}
  const label=labels[file]||'图版'
  const paper=document.createElement('canvas')
  paper.width=760;paper.height=532
  const context=paper.getContext('2d')
  const texture=context?new T.CanvasTexture(paper):null
  let disposed=false
  if(texture){texture.colorSpace=T.SRGBColorSpace;material.map=texture;material.color.set('#ffffff')}
  else material.color.set('#345747')
  function paint(caption:string){
    if(disposed||!context||!texture)return
    const shade=context.createLinearGradient(0,0,510,532)
    shade.addColorStop(0,'#305d52');shade.addColorStop(1,'#16362f')
    context.fillStyle=shade;context.fillRect(0,0,760,532)
    context.lineWidth=5;context.strokeStyle='#cdba85'
    context.strokeRect(14,14,732,504)
    context.textAlign='center';context.textBaseline='middle'
    // In the narrowest view the luminous pick target occupies the middle third.
    // Set the name and loading state down the two outer columns of the card.
    context.font='bold 161px "Microsoft YaHei","PingFang SC",sans-serif'
    context.fillStyle='#fff7dc'
    for(let j=0;j<label.length;j++)context.fillText(label[j],618,174+184*j)
    context.font='bold 132px "Microsoft YaHei","PingFang SC",sans-serif'
    context.fillStyle='#ffde9f'
    for(let j=0;j<caption.length;j++)context.fillText(caption[j],145,115+151*j)
    texture.needsUpdate=true
  }
  paint('载图中')
  function missing(){
    clearTimeout(clock)
    if(disposed)return
    paint('未载入')
    invalidated()
  }
  function release(){
    if(disposed)return
    disposed=true
    clearTimeout(clock)
    material.removeEventListener('dispose',release)
    if(texture&&material.map===texture){material.map=null;texture.dispose()}
  }
  const clock=setTimeout(missing,6000)
  material.addEventListener('dispose',release)
  return {missing,release}
}
