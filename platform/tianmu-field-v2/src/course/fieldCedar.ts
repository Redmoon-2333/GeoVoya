import * as T from 'three'
import { Sculpture } from '../rendering/woodland/sculpture'
import { fenceYaw, places, terrainY } from './valleyLayout'
import { barkSurface,rootFlare,rootRibs,weatheredShell } from './fieldWeathering'

/** Relative trunk outline on a 4160 × 2080 chart: row, left edge, right edge.
 * This is a teaching model, not a surveyed distance. */
export const trunkProfile=[
  [1357,991,1159],
  [1278,1006,1145],
  [1163,1003,1152],
  [1081,1011,1140],
  [961,1016,1138],
  [848,1018,1139],
  [744,1024,1135],
  [654,1018,1124],
  [580,1033,1122],
  [480,1045,1114],
  [405,1061,1113],
  [341,1080,1118],
  [315,1093,1113],
] as const

const {lerp,smoothstep}=T.MathUtils
const d=Math.hypot(places.view[0]-places.king[0],places.view[1]-places.king[1])
const rad=Math.PI/2080
const right=new T.Vector3(Math.cos(fenceYaw),0,-Math.sin(fenceYaw))
const front=new T.Vector3(Math.sin(fenceYaw),0,Math.cos(fenceYaw))
export const scan={distance:d,eye:4.19,centre:1075,horizon:1040,width:4160}

export function chartPoint(origin:T.Vector3,u:number,v:number,depth=0) {
  const a=(u-scan.centre)*rad,range=d-depth
  const p=origin.clone().addScaledVector(right,Math.tan(a)*range).addScaledVector(front,depth)
  p.y+=scan.eye+range*Math.tan((scan.horizon-v)*rad)/Math.cos(a)
  return p
}

// Visible limbs are traced in the chart. The last component of each knot
// is assigned depth; it is intentionally not presented as triangulated data.
const limbs:number[][][]=[
  [[1077,849,0],[1135,851,.20],[1192,847,.35],[1275,861,.3]],
  [[1076,849,0],[1066,817,.28],[1031,798,.42],[995,791,.49]],
  [[1076,650,0],[1020,660,.08],[986,698,.14],[975,738,.18]],
  [[1076,654,0],[1133,648,.13],[1189,674,.31],[1274,728,.51]],
  [[1076,578,0],[1031,575,.12],[983,550,.25],[938,527,.41]],
  [[1077,561,0],[1130,547,.14],[1217,542,.23],[1312,556,.35]],
  [[1078,495,0],[1023,488,.09],[977,476,.21],[934,476,.32]],
  [[1078,482,0],[1129,489,.16],[1187,500,.31],[1242,511,.39]],
  [[1081,426,0],[1032,456,.18],[961,482,.29],[920,514,.46]],
  [[1083,421,0],[1147,418,.12],[1217,442,.27],[1265,475,.32]],
  [[1094,379,0],[1054,375,.06],[994,383,.16],[946,396,.27]],
  [[1094,377,0],[1156,373,.07],[1240,389,.12],[1325,425,.27]],
  [[1095,361,0],[1154,354,.11],[1227,373,.12],[1270,394,.19]],
  [[1098,337,0],[1150,331,.08],[1211,359,.1],[1240,382,.18]],
  [[1101,323,0],[1106,309,.06],[1144,293,.09],[1224,279,.08]],
  [[1101,318,0],[1077,294,0],[1036,286,-.04],[1009,270,-.1]],
]

/** Smooth sections behind the outline; use the shared procedural bark material. */
export function registeredTrunk(wood:Sculpture,origin:T.Vector3,coarse:boolean) {
  const sides=coarse?36:84
  const sections:{y:number;points:T.Vector3[]}[]=[]
  const tint=new T.Color().setRGB(1.04,1.21,1.28)
  let ring=0
  for(let j=0;j<trunkProfile.length-1;j++){
    const a=trunkProfile[j]!,b=trunkProfile[j+1]!
    const n=j===0?(coarse?5:15):(coarse?2:7)
    for(let i=0;i<n+(j===trunkProfile.length-2?1:0);i++){
      const t=i/n
      const value=(k:number)=>lerp(a[k]!,b[k]!,t)
      const row=value(0),u=.5*(value(1)+value(2))
      const centre=chartPoint(origin,u,row)
      const r=d*Math.sin((value(2)-value(1))*.5*rad)
      const h=centre.y-origin.y
      const grey=tint.clone().lerp(new T.Color().setRGB(1.34,1.74,2.33),smoothstep(h,1,8))
      const section:T.Vector3[]=[]; sections.push({y:h,points:section})
      for(let k=0;k<=sides;k++){
        const a=k/sides*Math.PI*2,forward=Math.cos(a),lateral=Math.sin(a)
        const groove=Math.sin(17*a+.14*h+.7*Math.sin(a*4+h*.31))
        const split=(.5+.5*Math.cos(11*a+.13*h))**9
        // Flare predominantly towards the viewer, not laterally through
        // the photographed silhouette. Against each edge the remaining
        // angular clearance is r / (|sin(a)| + cos(a)*r/d) minus radius.
        const core=r*(1+.032*groove-.066*split+.014*Math.sin(9*a+h*.55))
        const tangent=r/Math.max(.15,Math.abs(lateral)+forward*r/d)
        const limit=Math.max(.001,tangent-core)
        const buttress=h>=2.11?0:limit*Math.tanh(rootFlare(a,h)/limit)
        const radius=Math.min(core+buttress,tangent*(1+.006*groove))
        const p=centre.clone().addScaledVector(right,radius*lateral).addScaledVector(front,radius*forward)
        if(h<.82)p.y+=(terrainY(p.x,p.z)-origin.y)*(1-smoothstep(h,0,.82))
        if(row<350)p.y+=.26*Math.sin(7*a)*smoothstep(350-row,0,35)
        section.push(p)
        const lichen=1-smoothstep(h+.215*Math.sin(8*a+.3)+.18*groove-.23*buttress,.05,1.28)
        const grain=.19*Math.sin(4*a+.37*h)+.071*Math.sin(17*a+.53*h)
        const silver=.65+.22*Math.sin(7*a+.44*h+.55*Math.cos(2*h))+.26*forward
        const c=grey.clone().lerp(new T.Color('#9ca95d'),lichen*.86)
          .multiplyScalar((1.12+.21*groove-.44*split)*(.70+.47*silver))
        const id=wood.vertex(p,c,k/sides*5+.027*Math.sin(8*a+h*.91),h*.217+grain-buttress*.27)
        if(k===sides)wood.seam(id-sides,id)
        if(k&&ring)wood.quad(id-sides-2,id-sides-1,id,id-1)
      }
      ring++
    }
  }
  const skin=barkSurface(sections,sides,front,right)
  const rootTips=rootRibs.map(([a])=>{
    const k=Math.round(T.MathUtils.euclideanModulo(a/(2*Math.PI),1)*sides)
    const {x,y,z}=sections[0]!.points[k]!
    return [x,y-terrainY(x,z),z]
  })
  if(!coarse)weatheredShell(wood,skin)
  for(const [index,path] of limbs.entries()){
    const p=path.map(([x,y,z])=>chartPoint(origin,x!,y!,z!))
    const size=index<6?.176:.122
    if(coarse){wood.tube(p,[size,size*.68,size*.31,.011],'#d6c3ac',4,.37);continue}
    // Keep the marked joints. Real broken branches leave a knuckle at
    // the fork and an uneven, splintered tip instead of a long cone.
    const points=[p[0]!]
    for(let i=1;i<p.length;i++){
      const elbow=p[i-1]!.clone().lerp(p[i]!,.6)
      elbow.y+=Math.sin(index*3.47+i*1.32)*.068
      points.push(elbow.addScaledVector(front,.058*Math.sin(i*7.18+index)),p[i]!)
    }
    wood.tube(points,[1.05,1.27,.87,.52,.43,.23,.115].map(x=>x*size),'#e2d3bf',8,.58)
    for(const i of [2,4]){
      const foot=points[i]!,tip=points[i+1]!.clone().addScaledVector(front,(index+i)%3?.29:-.32)
      tip.y+=(index%2?.28:-.23)*(i===4?.67:1)
      const joint=foot.clone().lerp(tip,.59);joint.y+=.048
      wood.tube([foot,joint,tip],[size*.31,size*.18,size*.036],'#c2ae94',6,.46)
      const fork=joint.clone().lerp(tip,.81).addScaledVector(right,Math.sin(index+1)*.096)
      fork.y-=.078
      wood.tube([joint,fork],[.019,.006],'#c9b699',4)
    }
  }
  return (geometry:T.BufferGeometry)=>{
    geometry.userData.rootTips=rootTips
    geometry.userData.profileRings=ring
    geometry.userData.profileSides=sides
    return geometry
  }
}
