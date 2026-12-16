import * as T from 'three'
import type { OutdoorStage } from '../outdoor'
import { Sculpture, random } from './trees'
import type { Props } from './batches'

const tau=Math.PI*2
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

/** Narrow sedges grow in arcs; a few pinnae or flower heads catch backlight.
 * All species share the same wind field, anchored to their roots. */
export function meadowGeometry(kind:'grass'|'fern'|'flower'|'sedge',seed:number,coarse=false) {
  const plant=new Sculpture(),rng=random(seed)
  const base=new T.Color('#193324')
  const tip=new T.Color(kind==='fern'?'#a4cc66':kind==='sedge'?'#8fb253':'#a8c068')
  const count=kind==='grass'?11:kind==='fern'?6:kind==='sedge'?13:7
  for(let i=0;i<count;i++){
    const a=i*2.39996+rng()*.35
    const d=v(Math.cos(a),0,Math.sin(a)),side=v(-d.z,0,d.x)
    const h=.124+.262*rng(), length=.054+.235*rng()
    const start=d.clone().multiplyScalar(rng()*(kind==='grass'?.154:.098))
    const drape=.08+.39*rng()
    const twist=.62+rng()*.69, arc=(rng()-.5)*.059
    const shape=(t:number)=>{
      const p=start.clone()
      if(kind==='fern'){
        p.addScaledVector(d,t*(.39+.42*length))
        p.y=(h+.12)*Math.sin(2.21*t)
      }else{
        p.addScaledVector(d,length*Math.pow(t,1.48))
        p.y=h*(t+drape*Math.sin(t*Math.PI))-.019
        p.addScaledVector(side,arc*Math.sin(a+3.4*t)*t)
      }
      return p
    }
    const tint=tip.clone().multiplyScalar(.65+rng()*.45)
    const width=kind==='fern'?.005:kind==='sedge'?.005+.008*rng():.0037+.004*rng()
    const rows=kind==='fern'?10:coarse?2:kind==='sedge'?7:5
    let prev=-1
    for(let j=0;j<=rows;j++){
      const f=j/rows, p=shape(f)
      const breadth=width*(.8+.19*Math.sin(f*Math.PI))*(1-.98*f*f)
      const across=side.clone().multiplyScalar(breadth)
      across.y=breadth*.56*Math.sin(f*4+a)
      across.applyAxisAngle(d,f*twist-.32)
      const c=base.clone().lerp(tint,.10+.84*f)
      const k=plant.vertex(p.clone().sub(across),c,.0,f)
      plant.vertex(p.clone().add(across),c.clone().multiplyScalar(.69),1.,f)
      if(prev>=0)plant.quad(prev,prev+1,k+1,k)
      prev=k
      if(kind==='fern' && j>0) for(const s of [-1,1]){
        const l=.03+.103*Math.pow(Math.sin(f*2.96),.70)
        const t=p.clone().addScaledVector(side,s*l).addScaledVector(d,.047+.038*f)
        t.y+=.04*(1-f)
        plant.blade(p,t,.015-.007*f,c.clone().multiplyScalar(.92+rng()*.36),.34*s)
      }
    }
    if(kind==='flower' && i<4){
      const crown=shape(1),warm=new T.Color(i%3===1?'#ffbd52':'#fff3c5')
      for(let j=0;j<5;j++){
        const dir=j*tau/5
        plant.blade(crown,crown.clone().add(v(.031*Math.cos(dir),.015,.031*Math.sin(dir))),.013,warm)
      }
    }
  }
  const geo=plant.bake()
  geo.userData.noShadow=true
  geo.userData.omitFromMirror=kind!=='fern'
  geo.userData.sector=0
  return geo
}

/** A few overlapping curled blades and a dropped twig, rather than
 * uniformly spaced yellow diamonds. One instance is one small deposit. */
export function duffDrift(){
  const form=new Sculpture(),rng=random(83148)
  const pale=new T.Color('#c59153')
  for(let i=0;i<7;i++){
    const a=i*2.4+1.4*rng(),b=a+i*.85
    const root=v(Math.cos(b)*.17,0,Math.sin(b)*.17).multiplyScalar(rng())
    const len=.073+.081*rng()
    const tip=root.clone().add(v(Math.cos(a)*len,.008*rng(),Math.sin(a)*len))
    const shade=new T.Color('#65432b').lerp(pale,rng()*.87)
    form.leaf(root,tip,len*(i%3?.195:.075),shade,(rng()-.5)*.74,3)
  }
  const start=v(-.19,.002,.11),mid=v(-.055,.008,.099),end=v(.08,.002,.136)
  form.tube([start,mid,end],[.004,.003,.001],'#5e432d',3)
  for(let j=0;j<14;j++){
    const p=(j<7?start:mid).clone().lerp(j<7?mid:end,(j%7)/7)
    const sign=j%2?-1:1
    const q=p.clone().add(v(.038,.003,sign*(.027+.036*rng())))
    form.blade(p,q,.004,new T.Color('#865026').lerp(pale,rng()),.19*sign)
  }
  const g=form.bake()
  g.name='林床 · 枯枝与卷叶'
  g.userData.noShadow=g.userData.omitFromMirror=true
  return g
}

export function groundLeaves(stage:OutdoorStage) {
  const leaves=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.windTime=stage.uniforms.windClock
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 root = (modelMatrix*instanceMatrix)[3].xz;
      float sway=sin(dot(root,vec2(.79,.56))+1.32*windTime);
      float gust=sin(dot(root,vec2(2.18,1.03))+2.5*windTime);
      transformed.xz+=vec2(.23,.115)*(sway+.31*gust)*position.y*position.y;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal+.69*viewMatrix[1].xyz);
    `)
  }
  return stage.surfaces.apply(leaves,'grass')
}

export function rosette() {
  const plant=new Sculpture(),rnd=random(8979)
  for(let i=0;i<13;i++) {
    const a=i*2.39996, len=.082+rnd()*.15
    const d=v(Math.sin(a),0,Math.cos(a)), side=v(-d.z,0,d.x)
    const color=new T.Color('#305336').lerp(new T.Color('#adca74'),rnd()*.7)
    const height=.05+rnd()*.09
    let old=0
    for(let j=0;j<=4;j++){
      const t=j*.25, leaf=d.clone().multiplyScalar(t*len)
      leaf.y=Math.sin(t*2.13)*height
      const width=(.035+rnd()*.013)*Math.sin(t*Math.PI)+.001
      const c=color.clone().multiplyScalar(.46+.59*t)
      const n=plant.vertex(leaf.clone().addScaledVector(side,-width),c,0,t)
      plant.vertex(leaf.clone().add(v(0,width*.28,0)),c.clone().multiplyScalar(1.19),.5,t)
      plant.vertex(leaf.clone().addScaledVector(side,width),c.clone().multiplyScalar(.9),1,t)
      if(j){plant.quad(old,n,n+1,old+1);plant.quad(old+1,n+1,n+2,old+2)}
      old=n
    }
  }
  const geo=plant.bake()
  geo.userData.noShadow=true
  geo.userData.omitFromMirror=true
  return geo
}

type Field=(x:number,z:number)=>number
export function borderPlants(props:Pick<Props,'add'|'detail'>,leaves:T.Material, ground:Field, mask:Field,
  region:{west:number;east:number;north:number;south:number},seed:number) {
  const rng=random(seed), sedge=meadowGeometry('sedge',seed+1), sprout=rosette()
  const small=meadowGeometry('grass',seed+2)
  props.detail(sedge,{distant:meadowGeometry('sedge',seed+1,true),radius:7,limit:22})
  props.detail(small,{distant:meadowGeometry('grass',seed+2,true),radius:6,limit:18})
  props.detail(sprout,{radius:0,limit:13})
  const width=region.east-region.west, depth=region.south-region.north
  const trials=Math.ceil(width*depth*2.07)
  const tint=new T.Color(),rot=new T.Euler()
  for(let i=0;i<trials;i++){
    const cx=region.west+rng()*width,cz=region.north+rng()*depth
    if(rng()>mask(cx,cz))continue
    const choice=rng()
    const large=choice>.70
    const count=large?3:4
    for(let j=0;j<count;j++){
      const x=cx+(rng()-.5)*.75,z=cz+(rng()-.5)*.75
      if(mask(x,z)<.035)continue
      const size=.32+.63*rng()
      const geom=large?(choice>.87?sprout:sedge):small
      tint.setHSL(.185+.123*rng(),.12+rng()*.16,.66+rng()*.26)
      rot.set(0,rng()*tau,0)
      props.add(geom,leaves,v(x,ground(x,z)-.014,z),[size*1.36,size*(large?1.12:.62),size*1.36],tint,rot)
    }
  }
}
