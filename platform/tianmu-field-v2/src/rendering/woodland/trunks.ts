import * as T from 'three'
import { Sculpture, random } from './sculpture'

const tau=Math.PI*2
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const dir=(a:number)=>v(Math.cos(a),0,Math.sin(a))
const {smoothstep}=T.MathUtils

export interface TrunkShape {
  seed:number
  /** Centreline parameter is a fraction of trunk height, including negative values at the root collar. */
  centre:(u:number)=>T.Vector3
  height:number
  radius:number
  bark:string
  // Broadleaves lack the peeling bands of the conifer stem.
  cortex?:'oak'|'ginkgo'|'cedar'
  ivy?:Sculpture
  broken?:boolean
  coarse?:boolean
}

function furrows(seed:number){
  const rng=random(seed*903+337)
  const n=6+Math.floor(3*rng())
  return Array.from({length:n},(_,i)=>({
    a:(i+rng()*.66)*tau/n, strength:.56+rng()*.61, roll:rng()-.5,
    run:2.69+1.52*rng(),
  }))
}

type Skin=(angle:number,t:number)=>T.Vector3

/** Old limb sockets follow the actual trunk relief. The outer lip tucks
 * into the bark, then the wood curls around a sunken ring or splinter. */
function wounds(wood:Sculpture,profile:TrunkShape,skin:Skin){
  const {bark,seed,height,radius}=profile
  const rng=random(seed+809)
  const tint=new T.Color(bark),nut=new T.Color('#573328')
  const dry=new T.Color('#e2b67c')
  const sides=16
  const buds=profile.cortex==='oak'?1:profile.cortex==='ginkgo'?3:profile.cortex==='cedar'?4:7
  for(let j=0;j<buds;j++){
    const t=profile.broken?.14+j*.093+rng()*.062:.091+.30*rng()
    const a=j*2.399+seed*.272
    const d=dir(a),r=radius*(.137+.12*rng())*(profile.cortex?.67:1)
    const snapped=rng()>.69&&!profile.broken,tip=snapped?1.93:.26
    const scale=.91+rng()*.31+(profile.broken?.46:0)
    const strata=[
      [1.72,1.98,-.38],[1.21,1.56,.29],[.95,1.12,.51],
      [.71,.82,.42+tip*.51],[.62,.67,.27+tip],[.37,.41,.14+tip],
    ] as const
    for(const [k,[width,h,z]] of strata.entries()){
      for(let i=0;i<sides;i++){
        const b=i*tau/sides
        const rough=1+.11*Math.sin(5*b+seed)+.06*Math.cos(3*b+j)
        const angle=a+Math.cos(b)*width*r*rough/radius
        const u=t+(Math.sin(b)*h*scale*rough+z*.38)*r/height
        const breakage=snapped&&k>3?.18*Math.sin(b*5.0)+.22*Math.cos(2*b+j):0
        const p=skin(angle,u).addScaledVector(d,(z+breakage)*r)
        const c=tint.clone().multiplyScalar(.88+.39*rough-.19*k)
        if(k>2)c.lerp(snapped&&k>3?dry:nut,.80)
        const index=wood.vertex(p,c,angle/tau,u*height*.42)
        const next=i===sides-1?index-sides+1:index+1
        if(k)wood.quad(index-sides,next-sides,next,index)
      }
    }
    const centre=skin(a,t+tip*.38*r/height).addScaledVector(d,(tip-.06)*r)
    const n=wood.vertex(centre,snapped?tint:nut,a/tau,t*height*.42)
    for(let i=0;i<sides;i++)wood.face(n,n-sides+i,n-sides+(i+1)%sides)
  }
}

/** Standing snag with a continuous hollow rim, dead limbs and splinters.
 * Base is a local contact point. The ground may slope on either side. */
export function agedCedar(wood:Sculpture,base:T.Vector3,ground:(x:number,z:number)=>number,coarse=false){
  const old=new T.Color('#a9a699')
  const t=(x:number,y:number,z:number)=>base.clone().add(new T.Vector3(x,y,z))
  const trunk=(u:number)=>t(.21*Math.sin(2.7*u)+.043*Math.sin(u*8.5),9.05*u,-.205*u)
  carveBole(wood,{centre:trunk,height:9.05,radius:.81,broken:true,coarse,seed:187,bark:'#f9e3c6'})
  buttresses(wood,base,.69,187,ground,'#baac8c',coarse)
  for(const [y,a,len] of [[3.30,2.2,1.75],[5.80,-.75,1.38],[6.73,1.1,1.04],[7.66,-2.15,.73]] as const){
    const d=new T.Vector3(Math.cos(a),0,Math.sin(a)),start=t(d.x*.45,y,d.z*.45),mid=start.clone().addScaledVector(d,len*.59)
    mid.y+=.21;const end=mid.clone().addScaledVector(d,len*.41);end.y+=.40
    const knob=start.clone().lerp(mid,.53).add(new T.Vector3(-.09*d.z,.108,.09*d.x))
    const elbow=mid.clone().lerp(end,.59).add(new T.Vector3(.058*d.z,-.084,-.058*d.x))
    wood.tube([start,knob,mid,elbow,end],[.262,.205,.143,.111,.066],old,coarse?7:16,.53)
    if(coarse)continue
    for(let n=0;n<5;n++){
      const roll=n*2.4
      const strand=end.clone().add(new T.Vector3(-d.z*.047*Math.sin(roll),.05*Math.cos(roll),d.x*.047*Math.sin(roll)))
      const tip=strand.clone().addScaledVector(d,.041+.143*Math.sin(roll+2.1)**2)
      tip.y+=.021+.043*Math.sin(roll)
      wood.tube([strand,tip],[.026,.006],'#ecc697',5,.32)
    }
  }
}

/** Long, loose scales of fibrous bark. Each edge is sampled from the
 * irregular bole, so the open lip never spans a hollow as a flat decal.
 * A second, dark edge makes the gap visible from an oblique angle. */
function peeling(wood:Sculpture,profile:TrunkShape,skin:Skin,turns:number){
  const rng=random(profile.seed+775),{broken,height,radius}=profile
  const cambium=new T.Color(broken?'#d19969':'#a07a57')
  const rind=new T.Color(profile.bark)
  const bands=broken?96:11,rows=broken?11:6
  for(let i=0;i<bands;i++){
    const a=rng()*tau
    const begin=.016+rng()*(broken?.80:.36)
    const length=Math.min(.967-begin,(.25+1.22*rng())*(broken?1.44:.54)/height)
    const breadth=(.028+.055*rng())*(broken?1:.49)
    const lift=(.01+.023*rng())*(broken?1:.5)
    const drift=(rng()-.5)*.135,turn=rng()<.5?1:-1,phase=rng()*tau
    const sun=rng()>.74
    for(let j=0;j<=rows;j++){
      const f=j/rows
      const u=begin+length*f
      const angle=a+drift*f+.0096*Math.sin(4.5*f+phase)
      const open=Math.pow(Math.sin(Math.PI*f),.67)*(.78+.24*rng())
      const spread=breadth*open/(radius*(1-.41*u))
      const rise=lift*open*(.44+f)
      for(let k=0;k<4;k++){
        const side=k===0?-.47:k===1?.02:.56
        const b=angle+turn*side*spread
        const depth=k===0?-.012:k===1?rise*.71:k===2?rise:-.008
        const p=skin(b,u).addScaledVector(dir(b),depth-.002)
        const tone=rind.clone().lerp(cambium,sun?.34:.12)
        tone.multiplyScalar(k===1?1.17:k===2?1.43:k===3?.24:.61)
        const n=wood.vertex(p,tone,b/tau*turns+.008,u*height*.42+.026)
        if(j&&k)wood.quad(n-5,n-1,n,n-4)
      }
    }
  }
}

/** Trailing leaves form small groups at the damp foot of a few boles. */
function climbers(wood:Sculpture,leaves:Sculpture,profile:TrunkShape,skin:Skin){
  const rng=random(801+profile.seed)
  for(let vine=0;vine<2;vine++){
    const path:T.Vector3[]=[],sizes:number[]=[]
    const height=1.01+.88*rng(),start=rng()*1.12+vine*Math.PI
    const n=Math.ceil(height*14)
    for(let i=0;i<=n;i++){
      const a=start+.34*Math.sin(i*.45+vine)+i*.093
      const d=dir(a),t=i/n
      const p=skin(a,(t*height-.036)/profile.height).addScaledVector(d,.005)
      path.push(p)
      sizes.push(.0061-.0032*t)
      if(i<2||rng()<.19)continue
      const side=i%2?1:-1
      const s=(.67+.61*rng())*(1-.36*t)
      const base=p.clone().addScaledVector(d,.018)
      const tip=base.clone().addScaledVector(d,.045*s).addScaledVector(v(-d.z,0,d.x),side*.081*s)
      tip.y+=s*(rng()*.066-.083)
      const c=new T.Color('#365b32').lerp(new T.Color('#a6b854'),rng()*.65+.15*t)
      leaves.leaf(p,tip,.036*s,c,side*(.66+rng()*.42),4)
    }
    wood.tube(path,sizes,'#79663d',4)
  }
}

/** Elliptical cambium around an irregular centreline, with longitudinal
 * flutes, exposed reddish sapwood and an optional splintered, hollow crown. */
export function carveBole(wood:Sculpture, profile:TrunkShape) {
  const {radius,seed,height,centre,coarse,broken}=profile
  const grooves=furrows(seed)
  const tint=new T.Color(profile.bark), shade=tint.clone()
  const scar=new T.Color(broken?'#dd8e57':'#c79058')
  const dark=new T.Color('#4c3625'),bleached=new T.Color('#d7eee9')
  const phase=(seed*1.127)%tau
  const sides=broken?(coarse?34:118):coarse?12:36
  const rows=broken?(coarse?24:78):coarse?10:23
  const turns=Math.max(1,Math.round(radius*tau*1.21))
  const tear=(a:number)=>.43*Math.sin(3*a+phase)+.26*Math.sin(a*8.0)+.17*Math.cos(a*17+1)
    +.19*Math.pow(Math.max(0,Math.sin(a*13+.24)),8)+.089*Math.sin(a*29+.71)
  const rim:T.Vector3[]=[],skin:T.Vector3[]=[]
  const sections=Array.from({length:rows+1},(_,j)=>j===0?-.069:Math.pow((j-1)/(rows-1),1.54))
  const stride=sides+1
  for(const [j,u] of sections.entries()){
    const y=u*height, collar=Math.exp(-Math.max(y,0)/(radius*1.48))
    const t=Math.max(u,0)
    const size=broken?1-.445*t+.31*collar:Math.max(.05,1-.62*t-.347*t**2+.45*collar)
    const mid=centre(u)
    for(let i=0;i<=sides;i++){
      const a=i*tau/sides
      const grain=a+.057*Math.sin(4*a+phase+u*3)+.11*u
      const split=grain*12+phase+.65*Math.sin(7*a+u*3)
      const flute=Math.sin(split)*.57+.29*Math.cos(19*a-1.22*u)+.14*Math.sin(a*36+.2*y)
      let swell=0
      for(const root of grooves){
        const align=Math.max(0,Math.cos(a-root.a-root.roll*.15*t))
        swell+=root.strength*align**33
      }
      const ridge=.51*swell*Math.exp(-Math.max(0,y)/(radius*2.38))
      const seam=.5+.5*Math.cos(a*7+phase+u*2+Math.sin(a*4.0+u*.35)*.34)
      const peel=Math.pow(seam,12)*smoothstep(Math.sin(u*10+phase+Math.cos(3*a)),.21,.80)
      const crack=Math.max(0,Math.cos(a*9+phase+u*.52+.07*Math.sin(y*3.2)))**33
      // Local field references cedar-12 / cedar-16 show long, discontinuous
      // fissures beside lifted plates. Carve into the surface itself: sockets
      // and scales below use this same displaced skin. Not a measured tree.
      const opening=broken?smoothstep(y,.09,.89)*(1-smoothstep(y,2.75,4.8)):0
      const splitAngle=a-1.27-.048*Math.sin(2.6*y)-.016*Math.sin(9.7*y)
      const cleft=opening*Math.max(0,1-Math.abs(splitAngle)/(.05+.082*opening))**2
      const flake=broken?smoothstep(y,.42,1.31)*(1-smoothstep(y,3.4,5.37))*
        (1-smoothstep(Math.abs(a-.81+.05*Math.cos(y*1.9)),.019,.102)):0
      const rough=profile.cortex==='oak'?.37:profile.cortex==='ginkgo'?1.27:1
      const radiusAt=radius*(size*(1+.066*Math.sin(a*4+phase+u*1.8)+rough*(.062*flute-.068*peel-.04*crack))+ridge-.19*cleft-.029*flake)
      const p=mid.clone().addScaledVector(dir(a),radiusAt)
      p.x=mid.x+(p.x-mid.x)*1.036
      if(!coarse)skin.push(p)
      if(broken)p.y+=t**13*tear(a)
      shade.copy(tint).multiplyScalar(.97+.16*flute+.07*Math.sin(a*3+phase)+.07*swell)
      shade.lerp(scar,peel*(broken?.87:profile.cortex==='oak'?.06:.32)).lerp(dark,crack*(broken?.75:profile.cortex==='ginkgo'?.61:.28))
      if(profile.cortex==='ginkgo')shade.multiplyScalar(.97+.19*flute-.08*crack)
      if(broken){
        shade.lerp(scar,flake*.94).multiplyScalar(1+.81*flake-.94*Math.sqrt(cleft))
        const exposure=smoothstep(t,.23,.93)
        const silver=.40+.29*Math.sin(phase+13*a+.64*y)+.18*Math.sin(7*a+.91*y)
        shade.lerp(bleached,exposure*silver).multiplyScalar(1+.30*t)
      }
      const index=wood.vertex(p,shade,i/sides*turns+.021*Math.sin(y*.79+phase+3*a),.42*y)
      if(i===sides)wood.seam(index-sides,index)
      if(i&&j)wood.quad(index-stride-1,index-1,index,index-stride)
      if(j===rows)rim.push(p)
    }
  }
  if(!coarse){
    const sample:Skin=(a,t)=>{
      const x=T.MathUtils.euclideanModulo(a/tau,1)*sides
      const y=1+Math.pow(T.MathUtils.clamp(t,0,.999),1/1.54)*(rows-1)
      const index=Math.floor(y)*stride+Math.floor(x)
      const section=(i:number)=>skin[i]!.clone().lerp(skin[i+1]!,x%1)
      return section(index).lerp(section(index+stride),y%1)
    }
    wounds(wood,profile,sample)
    if(!profile.cortex||profile.cortex==='cedar')peeling(wood,profile,sample,turns)
    if(profile.ivy)climbers(wood,profile.ivy,profile,sample)
  }
  if(!broken)return
  // The exposed end grain descends inside a split wall. Sight lines into
  // the break no longer reveal a single pinched triangle fan spanning the rim.
  const axis=centre(1), count=rim.length
  let root=0
  for(let row=0;row<=3;row++){
    for(let i=0;i<count;i++){
      const a=i*tau/sides,p=rim[i]!.clone()
      const r=[0,.16,.25,.71][row]!
      p.x+=r*(axis.x-p.x)
      p.z+=r*(axis.z-p.z)
      p.y-=[0,.047,.43,1.28][row]!
      const c=new T.Color(['#cf9864','#b17945','#503522','#24160f'][row]!)
      const n=wood.vertex(p,c.multiplyScalar(.93+.14*Math.sin(a*8)),i/sides*2,row*.205)
      if(i&&row)wood.quad(n-count-1,n-1,n,n-count)
      if(row===3&&!i)root=n
    }
  }
  const cap=wood.vertex(axis.clone().add(v(0,-1.64,0)),dark)
  for(let i=0;i<sides;i++)wood.face(cap,root+i+1,root+i)
}

/** Ground-dependent roots are authored separately from the reusable bole so
 * their tapered ends can follow a sloping bank without floating in mid-air. */
export function buttresses(wood:Sculpture, origin:T.Vector3, radius:number,seed:number,
  ground:(x:number,z:number)=>number, tint:string, coarse=false, yaw=0) {
  const rng=random(seed+118)
  const color=new T.Color(tint)
  const sign=(scale=1)=>(rng()-.5)*scale
  for(const root of furrows(seed)){
    const d=dir(root.a-yaw),side=v(-d.z,0,d.x)
    const w=radius*(.75+root.strength*.42)
    const reach=radius*root.run
    const pt=(t:number,lift:number,offset=0)=>{
      const p=origin.clone().addScaledVector(d,reach*t)
        .addScaledVector(side,(root.roll*t*t+.066*Math.sin(7*t))*radius+offset)
      const soil=ground(p.x,p.z)
      p.y=T.MathUtils.lerp(origin.y,soil,smoothstep(t,.17,.61))+lift*w
      return p
    }
    const high=pt(.074,2.25), joint=pt(.46,.46), lower=pt(.72,.12)
    const end=pt(1,-.23)
    const tone=color.clone().multiplyScalar(.78+.22*root.strength)
    if(coarse){
      wood.tube([high,joint,lower,end],[.18*w,.50*w,.26*w,.06*w],tone,6,.22)
      continue
    }
    wood.tube([high,pt(.239,1.38),pt(.345,.81),joint,pt(.59,.23),lower,pt(.862,.068),end],
      [.14,.38,.51,.51,.34,.235,.14,.033].map(s=>s*w),tone,radius>.48?14:9,.45)
    const turn=root.roll>0?-1:1
    const offset=turn*radius*(.96+sign(.68))
    const fork=pt(.76,.075,offset*.68)
    wood.tube([joint,pt(.62,.23,offset*.33),fork,pt(.86,-.043,offset),pt(1,-.11,offset*1.53)],
      [.26,.208,.152,.106,.025].map(s=>s*w),tone,7,.41)
    wood.tube([lower,pt(.88,.068,-offset*.52),pt(.99,-.072,-offset*.85)],
      [.137*w,.08*w,.018*w],tone,6,.38)
  }
}
