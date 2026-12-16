import * as T from 'three'
import { surveyTrees } from './quadratGeometry'

const TAU = Math.PI * 2
const v = (x:number, y:number, z:number) => new T.Vector3(x, y, z)

function seeded(seed: number) {
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
}

export function creekX(z:number) { return 23.8 + Math.sin(z * .16) * .65 }
export function pathX(z:number) { return -3.15 + Math.sin(z * .19) * .55 }
export function soilHeight(x:number, z:number) {
  const slope = (10 - x) * .3839
  const ripple = .085 * Math.sin(x*1.12 + z*.38) + .11 * Math.sin(z*.76-x*.46)
  const channel = Math.exp(-Math.pow((x-creekX(z))/1.05, 2))
  return slope + ripple - channel*.78
}

/** Geometry is batched by surface so stems and their leaf sprays can share a draw call.
 * Each vertex retains the field sheet ID for selecting individual trees by ray. */
class Surface {
  position:number[]=[]; uv:number[]=[]; colour:number[]=[]; owner:number[]=[]; index:number[]=[]
  vertex(p:T.Vector3,u:number,w:number,color:T.Color,id=0) {
    this.position.push(p.x,p.y,p.z); this.uv.push(u,w); this.colour.push(color.r,color.g,color.b);this.owner.push(id)
    return this.owner.length-1
  }
  sheet(p:T.Vector3, q:T.Vector3, r:T.Vector3, s:T.Vector3, colour:T.Color, id:number) {
    const k=this.vertex(p,0,0,colour,id)
    this.vertex(q,1,0,colour,id);this.vertex(r,1,1,colour,id);this.vertex(s,0,1,colour,id)
    this.index.push(k,k+1,k+2,k,k+2,k+3)
  }
  tube(centres:T.Vector3[],radii:number[],sides:number,colour:T.Color,id:number,fluted=false) {
    const base=this.owner.length
    let length=0
    for(let j=0;j<centres.length;j++){
      const c=centres[j]!
      if(j)length+=c.distanceTo(centres[j-1]!)
      const axis=centres[Math.min(j+1,centres.length-1)]!.clone().sub(centres[Math.max(0,j-1)]!).normalize()
      const a = v(0,0,1).cross(axis)
      if(a.lengthSq()<.03)a.copy(v(1,0,0)).cross(axis)
      a.normalize();const b=axis.clone().cross(a)
      for(let i=0;i<=sides;i++){
        const angle=i*TAU/sides, crease=fluted ? 1+.085*Math.sin(7*angle+j*.28)+.07*Math.cos(3*angle-j*.32):1
        const radius=radii[j]!*crease
        const p=c.clone().addScaledVector(a,Math.cos(angle)*radius).addScaledVector(b,Math.sin(angle)*radius)
        this.vertex(p,i/sides*Math.max(.4,TAU*radii[0]!)*.8,length*.62,colour,id)
        if(i&&j){const k=base+j*(sides+1)+i;this.index.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1)}
      }
    }
  }
  mesh(mat:T.Material) {
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(this.position,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geometry.setAttribute('color',new T.Float32BufferAttribute(this.colour,3))
    geometry.setAttribute('treeId',new T.Uint16BufferAttribute(this.owner,1));geometry.setIndex(this.index);geometry.computeVertexNormals()
    const mesh=new T.Mesh(geometry,mat);mesh.castShadow=true;mesh.receiveShadow=true
    return mesh
  }
}

// Rasterize small, separate leaves along recursively branching twigs. The alpha-tested cutout
// gives each spray a broken silhouette, including the shadows it casts on the forest floor.
function leafSpray(needles:boolean) {
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=384
  const ctx=canvas.getContext('2d')!
  const random=seeded(needles ? 3417 : 8712)
  const palette=needles ? ['#74985b','#7f9f61','#a7b879','#527b4b','#8aa66c'] : ['#789b54','#9db766','#aec37c','#658e55','#81a967']
  function fork(x:number,y:number,angle:number,len:number,level:number) {
    const endX=x+Math.cos(angle)*len,endY=y+Math.sin(angle)*len
    ctx.lineWidth=level===0?2.9:1.3;ctx.strokeStyle=level===0?'#655942':'#899467'
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(endX,endY);ctx.stroke()
    const pairs=level===0?10:needles?14:7
    for(let j=1;j<=pairs;j++){
      const t=j/(pairs+1), cx=x+(endX-x)*t,cy=y+(endY-y)*t
      for(const sign of [-1,1]){
        const tilt=angle + sign*(.57+random()*.48)
        const length=len*(.20+.32*Math.sin(t*Math.PI))*(.76+random()*.36)
        if(!level){fork(cx,cy,tilt,length,1);continue}
        const a=needles?5+random()*8:7+random()*9,b=needles?1.35:3+random()*2.9
        ctx.save();ctx.translate(cx,cy);ctx.rotate(tilt);ctx.fillStyle=palette[Math.floor(random()*palette.length)]!
        ctx.beginPath();ctx.moveTo(-.6,0);ctx.quadraticCurveTo(a*.48,-b,a,0);ctx.quadraticCurveTo(a*.57,b*.8,-.6,0);ctx.fill()
        if(!needles){ctx.strokeStyle='rgba(212,218,155,.45)';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(a*.86,0);ctx.stroke()}
        ctx.restore()
      }
    }
  }
  // Overlapping, differently angled sprays retain a continuous mass through mip levels.
  // More than one terminal twig is visible in a canopy-sized clump.
  const fan=needles ? 5 : 4
  for(let i=0;i<fan;i++){
    const t=i/(fan-1),ang=-Math.PI/2+(t-.5)*(needles?1.48:1.30)
    fork(191+(t-.5)*37,362-random()*44,ang,212+Math.sin(Math.PI*t)*96+random()*21,0)
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex
}

// A fern frond has paired pinnae on a single central rachis, unlike a conifer spray.
function fernFrond(){
  const c=document.createElement('canvas');c.width=180;c.height=256
  const g=c.getContext('2d')!,rand=seeded(1293)
  g.strokeStyle='#829054';g.lineWidth=1.8;g.beginPath();g.moveTo(91,250);g.quadraticCurveTo(80,134,94,6);g.stroke()
  for(let row=1;row<18;row++){
    const t=row/18,y=244-t*239,x=89-4*Math.sin(t*3.1)
    const span=69*Math.pow(Math.sin(t*Math.PI),.74)*(1.24-.41*t)
    for(const sign of [-1,1]){
      const dx=span*sign,dy=-span*.37
      g.lineWidth=1.15;g.beginPath();g.moveTo(x,y);g.lineTo(x+dx,y+dy);g.stroke()
      for(let i=1;i<=9;i++) {
        const k=i/10,px=x+dx*k,py=y+dy*k,n=2.1+5*Math.sin(Math.PI*k)
        for(const pair of [-1,1]){
          g.fillStyle=rand()>.48?'#9ab66d':'#729350';g.beginPath();g.moveTo(px,py)
          g.quadraticCurveTo(px+n*.45*sign,py-2.6*pair,px+n*sign,py-pair*n*.78)
          g.quadraticCurveTo(px+n*.55*sign,py+.9*pair,px,py);g.fill()
        }
      }
    }
  }
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture
}

const treeColours=['#e0dbc0','#c5c1a4','#ebe2b8','#cccbb7']
type Plant=Pick<(typeof surveyTrees)[number],'id'|'position'|'height'|'dbh'|'name'|'crown'|'status'>

export function plantWoodland(barkMaterial:T.MeshStandardMaterial) {
  const rand=seeded(1947), stems=new Surface(), conifer=new Surface(), broadleaf=new Surface(), herbs=new Surface(), litter=new Surface()
  const plants:Plant[]=[...surveyTrees]
  for(let i=0;i<165;i++){
    const x=rand()*93-36,z=rand()*90-38
    if((x>-6&&x<27&&z>-4&&z<25)||(x>0&&x<36&&z>20&&z<44)||Math.abs(x-pathX(z))<1.4||Math.abs(x-creekX(z))<1.6)continue
    const h=6+rand()*17,d=24+rand()*31,w=2.5+rand()*3.5
    plants.push({id:0,position:{x,z},height:h,dbh:d,name:rand()>.56?'杉木':'壳斗科',crown:w+'×'+w,status:'好'})
  }
  for(const plant of plants){
    const {x,z}=plant.position, h=plant.height||6, radius=(plant.dbh||8)/200
    const supplied=plant.crown?.split('×').map(Number)
    const crownR=supplied?.length===2 ? Math.max(.34,(supplied[0]!+supplied[1]!)/4) : Math.max(.48,h*.105)
    const isNeedle=['杉木','水杉','榧树'].includes(plant.name), isDead=['枯立木','死亡','倒伏'].includes(plant.status||'')
    const shape=isNeedle?conifer:broadleaf,foot=soilHeight(x,z)-.03
    const lean=plant.status==='倒伏'?h*.88:plant.status==='微倾伏'?h*.13:(rand()-.5)*h*.048
    const top=plant.status==='倒伏'?Math.max(.85,h*.16):h
    const at=(t:number)=>v(x+lean*t*t,foot+top*t,z+Math.sin(t*2.6)*h*.017)
    const bark=new T.Color(treeColours[Math.floor(rand()*treeColours.length)]!)
    const levels=[0,.018,.064,.16,.33,.50,.69,.84,.96,1]
    stems.tube(levels.map(at),levels.map(t=>radius*(1-.92*t)*(1+.58*Math.exp(-t*39))),plant.id?12:7,bark,plant.id,true)
    if(plant.id){
      for(let j=0;j<5;j++){
        const a=(j+rand()*.46)*TAU/5,L=radius*(2.3+rand()*1.8)
        const end= v(x+Math.cos(a)*L,0,z+Math.sin(a)*L);end.y=soilHeight(end.x,end.z)
        const mid=at(0).lerp(end,.45);mid.y+=radius*.40
        stems.tube([at(.009),mid,end],[radius*.40,radius*.19,.018],5,bark,plant.id)
      }
    }
    const first=isNeedle?.28:.37, branches=isDead?9:plant.id?(isNeedle?66:36):23
    for(let j=0;j<branches;j++){
      const u=(j+rand()*.68)/branches,t=first+(1-first)*u,dir=j*2.39996+rand()*.78, origin=at(t)
      const width=crownR*(isNeedle?Math.pow(1-u,.50):.44+.57*Math.sin(u*Math.PI))*(.77+rand()*.30)
      const head=v(Math.cos(dir),0,Math.sin(dir)),side=v(-head.z,0,head.x)
      const rise=(isNeedle?.15:.42)*width
      const mid=origin.clone().addScaledVector(head,width*.51);mid.y+=rise*.16
      mid.addScaledVector(side,(rand()-.5)*width*.18)
      const end=origin.clone().addScaledVector(head,width);end.y+=rise*(.72+rand()*.6)
      stems.tube([origin,mid,end],[Math.max(.012,radius*(.20+.19*(1-u))),.027+width*.012,.009],plant.id?5:3,bark,plant.id)
      if(isDead)continue
      // Rows of sprays follow each limb; broadleaf crowns also fork above its plane.
      const count=plant.id?(isNeedle?11:13):7
      for(let k=0;k<count;k++){
        const f=(k+1)/(count+1),sign=k%2?1:-1
        const start=origin.clone().lerp(end,f)
        const lift=!isNeedle?width*(.12+rand()*.52):width*(rand()-.47)*.35
        const axis=head.clone().multiplyScalar(.56+rand()*.42).addScaledVector(side,sign*(.46+rand()*.62)).normalize()
        const twigRoot=start.clone()
        start.addScaledVector(axis,width*(.08+rand()*.14)); start.y+=lift
        if(k%2===0)stems.tube([twigRoot,start],[Math.max(.016,radius*.09),.007],3,bark,plant.id)
        const span=width*(isNeedle?.53:.69)*(.72+rand()*.47)
        const half=span*(isNeedle?.48:.58),across=v(-axis.z*half,(rand()-.5)*span*.96,axis.x*half)
        const tip=start.clone().addScaledVector(axis,span);tip.y+=span*((isNeedle?-.24:-.08)+rand()*.62)
        const shade=new T.Color().setHSL((isNeedle?.279:.233)+(rand()-.5)*.035,.22+rand()*.17,.38+rand()*.40)
        shape.sheet(start.clone().sub(across),start.clone().add(across),tip.clone().add(across),tip.clone().sub(across),shade,plant.id)
        if(!isNeedle || k%3===0){
          const tilt=across.clone();tilt.y=half*(.55+rand()*.8)
          const inset=start.clone().lerp(tip,.13), high=tip.clone().addScaledVector(side,span*.18);high.y-=span*.21
          shape.sheet(inset.clone().sub(tilt),inset.clone().add(tilt),high.clone().add(tilt),high.clone().sub(tilt),shade,plant.id)
        }
      }
    }
  }
  for(let i=0;i<680;i++){
    const x=rand()*52-14,z=rand()*49-14
    if(Math.abs(x-pathX(z))<1.05||Math.abs(x-creekX(z))<.9)continue
    const origin=v(x,soilHeight(x,z)+.02,z),size=.21+rand()*.67
    for(let k=0;k<6;k++){
      const a=k*TAU/6+rand(),h=v(Math.cos(a),0,Math.sin(a)),s=v(-h.z,0,h.x).multiplyScalar(size*.21)
      const tip=origin.clone().addScaledVector(h,size*.81);tip.y+=size*(.45+rand()*.3)
      herbs.sheet(origin.clone().sub(s),origin.clone().add(s),tip.clone().add(s),tip.clone().sub(s),new T.Color('#a9b490'),0)
    }
  }
  const litterPalette=['#ae8044','#7a6841','#bba268','#917849','#695b3d'].map(s=>new T.Color(s))
  for(let i=0;i<3000;i++){
    const cx=rand()*43-12,cz=rand()*45-12
    if(Math.abs(cx-creekX(cz))<.76)continue
    // A few leaves beneath each local fall direction, curled above the ground at their midribs.
    for(let j=0;j<3;j++){
      const x=cx+(rand()-.5)*.68,z=cz+(rand()-.5)*.68,a=rand()*TAU,s=.035+rand()*.064
      const center=v(x,soilHeight(x,z)+.041,z),axis=v(Math.cos(a),0,Math.sin(a)),side=v(-axis.z,0,axis.x)
      const c=litterPalette[Math.floor(rand()*litterPalette.length)]!
      const i0=litter.vertex(center.clone().addScaledVector(axis,-s),0,.5,c,0)
      const left=center.clone().addScaledVector(side,s*.34), right=center.clone().addScaledVector(side,-s*.34)
      left.y+=s*.19;right.y+=s*.11
      litter.vertex(left,.42,1,c,0);litter.vertex(center.clone().addScaledVector(axis,s),1,.5,c,0);litter.vertex(right,.51,0,c,0)
      litter.index.push(i0,i0+1,i0+2,i0,i0+2,i0+3)
    }
  }
  const fineSpray=leafSpray(true), wideSpray=leafSpray(false)
  const foliage=(map:T.Texture) => new T.MeshStandardMaterial({map,side:T.DoubleSide,alphaTest:.19,roughness:.88,vertexColors:true})
  const debris=litter.mesh(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}))
  debris.castShadow=false
  return {stems:stems.mesh(barkMaterial),needles:conifer.mesh(foliage(fineSpray)),leaves:broadleaf.mesh(foliage(wideSpray)),ferns:herbs.mesh(foliage(fernFrond())),debris}
}
