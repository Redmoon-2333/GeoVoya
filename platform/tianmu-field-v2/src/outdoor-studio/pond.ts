import * as T from 'three'
import { Props } from '../rendering/woodland/batches'
import { forestMaps, leafLitter, type MapLibrary } from '../rendering/woodland/palette'
import { forestKit, disposeWoodland } from '../rendering/woodland/forest'
import { bedRotation, washGravel } from '../rendering/woodland/stone'
import { specimens } from '../rendering/woodland/specimens'
import { herbBeds } from '../rendering/woodland/habitat'
import { botanicalLeaves } from '../rendering/woodland/foliage'
import { borderPlants, groundLeaves, meadowGeometry } from '../rendering/woodland/floor'
import { lilyBeds } from '../rendering/woodland/wetland'
import { random, understorey } from '../rendering/woodland/trees'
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
    environmentUrl:import.meta.env.BASE_URL+'cedar-study/light.hdr',groundLevel:offset.y+.45,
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
  leafLitter(soil,maps)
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

export function buildPond(scene:T.Scene,stage:OutdoorStage) {
  const group=new T.Group()
  group.name='松影潭'
  group.position.copy(offset)
  scene.add(group)
  const props=new Props(group),maps=forestMaps()
  const models=specimens(group,props,maps,stage)
  const water=lake(stage)
  group.add(terrain(stage,maps),water)
  const {realTree,backdrop,broadLeaves ,finishRoots}=forestKit(stage,props,maps,ground)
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
    realTree(x,z,h,i,undefined,r>12)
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
  const {stone:rock,stones,ferns,frond}=models
  for(let i=0;i<234;i++){
    const a=tau*rnd(),r=7.6+rnd()*5.8,x=r*Math.sin(a),z=r*Math.cos(a)
    if(x>3.46&&Math.abs(z)<1.11 || z>5&&Math.abs(x-.94)<1.88)continue
    const b=(.38+1.88*rnd())*(1+.35*Math.sin(4*a))
    const h=b*(.44+rnd()*.57)
    props.add(stones[i%stones.length]!,rock,v(x,ground(x,z)-.09*h,z),[b,h,.56*b+.71*rnd()],
      i%3?'#bcc3b1':'#9eabb3',bedRotation(ground,x,z,b,new T.Euler((rnd()-.5)*.36,rnd()*tau,.13*Math.sin(a*13))))
  }
  const gravel=new T.MeshStandardMaterial({vertexColors:true,roughness:.86})
  maps.map('cedar-study/slate.jpg',gravel)
  maps.map('cedar-study/slate-n.jpg',gravel,true)
  stage.surfaces.apply(gravel,'rock')
  washGravel(props,gravel,ground,()=>0,t=>{
    const x=Math.cos(t*tau),z=Math.sin(t*tau)
    return [x*4.6,z*4.6,x*12,z*12]
  },98,7671)
  const grass=groundLeaves(stage)
  borderPlants(props,grass,ground,(x,z)=>smoothstep(ground(x,z),-.12,.18)*(1-smoothstep(margin(x,z),1,6)),
    {west:-16,east:16,north:-16,south:16},771)
  herbBeds(props,botanicalLeaves(stage),ground,(x,z)=>{
    if(x>3.46&&Math.abs(z)<1.11||z>5&&Math.abs(x-.94)<1.88)return 0
    return smoothstep(ground(x,z),-.02,.25)*(1-smoothstep(margin(x,z),1.85,4.15))
  },{west:-14,east:14,north:-14,south:14},507)
  const flowers=meadowGeometry('flower',7)
  for(let i=0;i<347;i++){
    const a=i*2.39996,r=8+.7*Math.sin(a*5)+rnd()*4
    const x=r*Math.sin(a),z=r*Math.cos(a),y=ground(x,z)
    if(y<-.05)continue
    const s=.43+rnd()*.93
    props.add(i%4?ferns[(i+Math.floor(i/4))%4]!:flowers,i%4?frond:grass,v(x,y-.012,z),
      [s,s*1.17,s],'#efffcf',new T.Euler(0,a,0))
  }
  pavilion(stage,group,props,maps)
  lilyBeds(props,stage,[[-4,3.7],[2.66,3.45],[-5.6,.3],[3.7,-4.1],[1.46,6.24]],
    ()=>0,(x,z)=>-ground(x,z))
  finishRoots()
  props.finish(stage)
  return {ready:Promise.all([maps.ready,models.ready]),dispose(){models.dispose();disposeWoodland(group,maps,water)}}
}
