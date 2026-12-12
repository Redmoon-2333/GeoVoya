import * as T from 'three'
import { Props } from '../rendering/woodland/batches'
import { forestMaps, granite, type MapLibrary } from '../rendering/woodland/palette'
import { forestKit, disposeWoodland } from '../rendering/woodland/forest'
import { riverRock } from '../rendering/woodland/stone'
import { borderPlants, groundLeaves, meadowGeometry } from '../rendering/woodland/floor'
import { random, understorey, Sculpture } from '../rendering/woodland/trees'
import type { OutdoorStage } from '../rendering/outdoor'
import { pavilion } from './pavilion'

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const tau=Math.PI*2
const {smoothstep}=T.MathUtils

// A raised, translated basin with a level water surface. Neither the camera
// nor the lighting receives any of the learning map's paths or place names.
export const offset=v(129,24.5,-83)
export function pondArea() {
  return {
    bounds:new T.Box3(v(-20,-2,-21).add(offset),v(20,15,18).add(offset)),
    environmentUrl:'/cedar-study/light.hdr',groundLevel:offset.y+.45,
  }
}

function margin(x:number,z:number) {
  const a=Math.atan2(x,z)
  return Math.hypot(x,z)-9.21+.71*Math.sin(3*a+.6)+.74*Math.sin(5*a)+.32*Math.cos(9*a)
    +2.8*Math.exp(-(((x-6.6)/2.57)**2+(z/2.82)**2))
}

function ground(x:number,z:number) {
  const d=margin(x,z),r=Math.hypot(x,z)
  const undulation=.27*Math.sin(.73*x+.38*z)+.15*Math.sin(1.52*z-.4*x)+.094*Math.cos(x*1.09-z*2.3)
  const a=Math.atan2(x,z)
  const ridges=(base:number,amplitude:number,freq:number)=>
    base+amplitude*(Math.cos(freq*a+Math.sin(a*9))+.4*Math.sin(21*a)+.18*Math.sin(46*a+.6)+.1*Math.cos(85*a))
  const hill=(c:number,w:number,h:number)=>h*Math.exp(-(((r-c)/w)**2))
  return -.98+1.72*smoothstep(d+undulation,-2.56,2.1)+undulation*.48+
    .42*Math.sin(x*.41+z*.35)*smoothstep(d,1.1,4)+
    hill(21,5,ridges(2.8,1.61,5))+hill(42,10,ridges(7.3,3.6,4))+hill(76,14,ridges(23,9.8,8))
}

function terrain(stage:OutdoorStage,maps:MapLibrary) {
  // Dense close to the shore, coarser at the horizon.
  const n=192
  const g=new T.PlaneGeometry(2,2,n,n).rotateX(-Math.PI/2)
  const p=g.getAttribute('position'), uv=g.getAttribute('uv'), colors=[]
  function toLocal(t:number) {return t*17.5+Math.sign(t)*Math.pow(Math.abs(t),5)*82}
  const low=new T.Color('#625d4c'), green=new T.Color('#54743a'), grey=new T.Color('#335542')
  for(let i=0;i<p.count;i++) {
    const x=toLocal(p.getX(i)),z=toLocal(p.getZ(i)), y=ground(x,z)
    p.setXYZ(i,x,y,z)
    const color=low.clone().lerp(green,smoothstep(y,-.04,.66)).lerp(grey,smoothstep(y,1.17,5.6))
    color.multiplyScalar((1+.17*Math.sin(x*1.34+z*.8)+.24*Math.cos(z*1.3))*3.38)
    colors.push(...color.toArray())
    uv.setXY(i,.29*x,.29*z)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const soil=new T.MeshStandardMaterial({roughness:.88,vertexColors:true})
  maps.map('cedar-study/ground.jpg',soil)
  maps.map('cedar-study/ground-n.jpg',soil,true)
  const mesh=new T.Mesh(g,stage.surfaces.apply(soil,'soil'))
  mesh.receiveShadow=mesh.castShadow=true
  return mesh
}

function lake(stage:OutdoorStage) {
  const g=new T.PlaneGeometry(24,24,96,96).rotateX(-Math.PI/2)
  const data=[],p=g.getAttribute('position')
  for(let i=0;i<p.count;i++) data.push(Math.max(0,-ground(p.getX(i),p.getZ(i))),0)
  g.setAttribute('shore',new T.Float32BufferAttribute(data,2))
  return stage.addWater(g,{
    plane:new T.Plane(v(0,1,0),-offset.y),flow:[-.021,.034],ripples:.36,tint:'#17534b',
  })
}

function waterLilies(props:Props,stage:OutdoorStage) {
  const plant=new Sculpture(),rnd=random(1596)
  const centre=plant.vertex(v(0,0,0),new T.Color('#39491c'))
  // Thin folded rims, radial veins and a slit towards the stalk.
  const parts=42
  for(let ring=0;ring<4;ring++){
    for(let j=0;j<=parts;j++) {
      const a=tau*.978*j/parts,f=[.20,.72,.93,1][ring]!
      const r=f*(.154+.009*Math.sin(a*3)+.005*Math.cos(a*8))
      const lip=f*f*(.012+.009*Math.sin(a*4)+.004*Math.sin(a*9))
      const stem=new T.Color('#638037').lerp(new T.Color('#bbd266'),.56*f)
      stem.multiplyScalar((j%3===0?1.11:.89)*(ring===2?.97:ring===3?.71:1))
      const n=plant.vertex(v(r*Math.sin(a),lip,r*Math.cos(a)),stem)
      if(j) {
        if(!ring)plant.face(centre,n-1,n)
        else plant.quad(n-parts-2,n-1,n,n-parts-1)
      }
    }
  }
  const bud=new Sculpture()
  for(let i=0;i<19;i++) {
    const a=i*2.39996,r=.098-i*.004
    const axis=v(Math.sin(a),0,Math.cos(a)),across=v(axis.z,0,-axis.x)
    const pink=new T.Color(i<8?'#ef75a3':i<16?'#ffb7be':'#ff901e')
    const tip=new T.Color(i<16?'#fff7e5':'#ffdd65')
    for(let j=0;j<=5;j++){
      const t=j/5, c=pink.clone().lerp(tip,t)
      const centre=axis.clone().multiplyScalar(r*(t*.61+.39*t*t))
      centre.y=.008+(.042+i*.0045)*Math.pow(t,1.51)
      const w=(.027-.00052*i)*Math.sin(t*Math.PI)+.0002
      const n=bud.vertex(centre.clone().addScaledVector(across,w),c)
      bud.vertex(centre.clone().add(v(0,-.32*w,0)),c.clone().multiplyScalar(.82))
      bud.vertex(centre.clone().addScaledVector(across,-w),c)
      if(j){bud.quad(n-3,n,n+1,n-2);bud.quad(n-2,n+1,n+2,n-1)}
    }
  }
  const pad=plant.bake(),petals=bud.bake()
  pad.userData.noShadow=true
  const mat=stage.surfaces.apply(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),'leaves')
  for(const [x,z] of [[-4,3.7],[2.66,3.45],[-5.6,.3],[3.7,-4.1],[1.46,6.24]]) {
    for(let j=0;j<18;j++){
      const r=.39*Math.sqrt(j), a=j*2.399+.21*rnd(), s=.66+.69*rnd()
      const p=v(x+r*Math.cos(a),.007+rnd()*.007,z+r*Math.sin(a)*.58)
      if(margin(p.x,p.z)>-.48)continue
      props.add(pad,mat,p,[s,s,s],j%2?'#d0e6bf':'#e7efb6',new T.Euler(0,tau*rnd(),0))
      if(j===3||j===7||j===13)props.add(petals,mat,p,[s,s,s],'#ffffff')
    }
  }
}

export function buildPond(scene:T.Scene,stage:OutdoorStage) {
  const group=new T.Group()
  group.name='松影潭'
  group.position.copy(offset)
  scene.add(group)
  const props=new Props(group),maps=forestMaps()
  const water=lake(stage)
  group.add(terrain(stage,maps),water)
  const {realTree,backdrop,broadLeaves}=forestKit(stage,props,maps,ground)
  const rnd=random(55588), tint=new T.Color()
  for(let i=0;i<3360;i++){
    const a=rnd()*tau,r=19+Math.pow(rnd(),1.23)*65,h=2.77+5.7*rnd()
    const x=Math.sin(a)*r,z=Math.cos(a)*r
    if(z<0&&Math.abs(x+.19*r)<.61*r&&r<33)continue
    tint.setHSL(.29+.14*rnd(),.14+rnd()*.14,.69+.22*rnd())
    backdrop(x,z,h,h*(.54+.21*rnd()),rnd()*.9,tint,rnd()*Math.PI)
  }
  const scrub=understorey()
  for(let i=0;i<99;i++){
    const a=i*2.39996,r=10.9+8.5*rnd(),x=Math.sin(a)*r,z=Math.cos(a)*r
    if(margin(x,z)<.4 || (z>6&&Math.abs(x)<2.6))continue
    const h=(6.4+6.7*rnd())*(.65+.35*smoothstep(r,10,14))
    if(z<0&&Math.abs(x+.19*r)<.65*r)continue
    realTree(x,z,h,i)
  }
  const amber=new T.Color().setRGB(3.48,.74,.42)
  realTree(-8.12,-5.95,6.72,13,amber)
  realTree(6.72,-5.82,5.79,31,new T.Color().setRGB(4.68,1.28,.59))
  realTree(7.19,3.34,8.45,36)
  realTree(-5.88,6.34,8.6,2)
  for(let i=0;i<268;i++) {
    const a=tau*rnd(),r=9+6.4*rnd(),x=r*Math.sin(a),z=r*Math.cos(a)
    if(ground(x,z)<.16)continue
    const size=.64+1.23*rnd()
    props.add(scrub,broadLeaves,v(x,ground(x,z)-.04,z),[size,size,size],
      new T.Color().setHSL(.19+.15*rnd(),.28,.71+.26*rnd()),new T.Euler(0,rnd()*tau,0))
  }
  const rock=granite(stage,maps),stones=[riverRock(36,false,true),riverRock(823,true,true),riverRock(341,true,true)]
  for(let i=0;i<234;i++){
    const a=tau*rnd(),r=7.6+rnd()*5.8,x=r*Math.sin(a),z=r*Math.cos(a)
    if(x>3.46&&Math.abs(z)<1.11 || z>5&&Math.abs(x-.94)<1.88)continue
    const b=(.38+1.88*rnd())*(1+.35*Math.sin(4*a))
    const h=b*(.44+rnd()*.57)
    props.add(stones[i%3]!,rock,v(x,ground(x,z)-.06,z),[b,h,.56*b+.71*rnd()],
      i%3?'#bcc3b1':'#9eabb3',new T.Euler((rnd()-.5)*.36,rnd()*tau,.15*Math.sin(a*13)))
  }
  const grass=groundLeaves(stage)
  borderPlants(props,grass,ground,(x,z)=>smoothstep(ground(x,z),-.12,.18)*(1-smoothstep(margin(x,z),1,6)),
    {west:-16,east:16,north:-16,south:16},771)
  const fern=meadowGeometry('fern',77),flowers=meadowGeometry('flower',7)
  for(let i=0;i<347;i++){
    const a=i*2.39996,r=8+.7*Math.sin(a*5)+rnd()*4
    const x=r*Math.sin(a),z=r*Math.cos(a),y=ground(x,z)
    if(y<-.05)continue
    const s=.43+rnd()*.93
    props.add(i%4?fern:flowers,grass,v(x,y-.012,z),[s,s,s],'#efffcf',new T.Euler(0,a,0))
  }
  pavilion(stage,group,props,maps)
  waterLilies(props,stage)
  props.finish()
  return {ready:maps.ready,dispose(){disposeWoodland(group,maps,water)}}
}
