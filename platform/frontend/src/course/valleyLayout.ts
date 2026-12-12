export type PointXZ = readonly [number,number]
export const riverX = (z:number) => -5+.085*z+1.15*Math.sin(z*.12)
export const waterY = (z:number) => .04-z*.014
export const places = {
  gate:[0,25], trailhead:[0,22], fork:[3,13], tea:[11,7], bridge:[riverX(4),4],
  king:[-14,-13], rear:[-16.9,-17.9], view:[-12,-4.8],
} as const satisfies Record<string,PointXZ>
export const neighbour:PointXZ=[-17.1,-15.65]
export const fenceStart:PointXZ=[-16.6,-10.45],fenceEnd:PointXZ=[-11.2,-10.45]
export const crossings=[{z:4,halfWidth:1.4},{z:-8.5,halfWidth:1.2}]
export const bounds={west:-24,east:19,north:-23.5,south:31}
export const paths:PointXZ[][]=[
  [places.gate,places.trailhead,[1.2,18],places.fork,[1,10],[-.8,7],[0,4],places.bridge,[-9,4],[-11.2,.1],places.view],
  [places.fork,[7.8,12.6],places.tea,[8.6,2.6],[4.2,-2.7],[.45,-7.2],[-1.6,-8.5],[riverX(-8.5),-8.5],[-10.5,-8.5],places.view],
  [places.tea,[7.3,7.9],[3,6.1],[0,4]],
  [places.view,[-18.4,-6.6],[-20.4,-11.3],[-20.6,-16.5],places.rear,[-13.7,-18.7],[-9.8,-16.1],[-9.25,-11.1],[-10.5,-8.5]],
]
function smooth(a:number,b:number,v:number){const f=Math.max(0,Math.min(1,(v-a)/(b-a)));return f*f*(3-2*f)}
export function terrainY(x:number,z:number){
  const distance=Math.abs(x-riverX(z))
  const shelf=.74+.026*(25-z)+.16*Math.sin(x*.27+z*.10)+.14*Math.cos(z*.25)
  const outer=Math.max(0,-24-x,x-19,-24-z,z-32)
  return waterY(z)-.48+smooth(.9,3.8,distance)*(shelf+.48)+outer*.19
}
export function deckY(x:number,z:number){
  const reach=Math.min(1,Math.abs(x-riverX(z))/3.55)
  // Interpolate the two abutments so the crest and the walkable surface
  // stay continuous even when the banks differ in elevation.
  const west=riverX(z)-3.55, east=riverX(z)+3.55
  const u=Math.min(1,Math.max(0,(x-west)/(east-west)))
  const bank=terrainY(west,z)*(1-u)+terrainY(east,z)*u
  return bank + (1-reach*reach)*(z>0?.22:-.08)
}
export function walkHeight(x:number,z:number){
  const crossing=crossings.find(c=>Math.abs(c.z-z)<c.halfWidth+.15)
  return crossing && Math.abs(x-riverX(crossing.z))<3.55 ? deckY(x,crossing.z) : terrainY(x,z)
}
export interface ValleyObstacle{x:number;z:number;r:number;height:number}
export const groveTrunks:ValleyObstacle[]=[
  [-3.6,19.1,.47,7],[7,20,.38,6],[9.1,15.5,.48,7],[15.7,11.4,.57,9],[15,-.4,.41,8],
  [3.9,1.9,.37,7],[.2,-1.8,.41,8],[-10.9,11,.52,8],[-16.6,4.6,.47,7],
  [-19.9,1.2,.63,9],[-22.2,-7.5,.48,8],[-21.9,-20.8,.48,8],[-11.6,-21.4,.40,7],
  [3.7,-16,.47,7],[10.8,-12.3,.48,7],[4.4,28.7,.46,8],[-4.1,27.8,.36,7],
  [-7.55,20,.56,8.7],[-8.7,15.4,.48,10.3],[-13.3,21.5,.57,9],[-18.8,14,.5,12],
  [5,23.4,.47,7.8],[14.4,21.5,.48,10.5],[5.8,15.7,.43,6.3],[16.3,4,.42,9.4],
  [-14.3,1.2,.47,7.4],[-20.8,7.9,.49,11.2],[-2.1,-12.1,.45,7.7],[8.5,-6.1,.41,9.2],
  [-5.2,-20.8,.40,6.1],[3.4,-8.3,.41,8.2]
].map(([x,z,r,height])=>({x:x!,z:z!,r:r!,height:height!}))
export const obstacles:ValleyObstacle[]=[
  ...groveTrunks,{x:places.king[0],z:places.king[1],r:.78,height:6.4},
  {x:neighbour[0],z:neighbour[1],r:.49,height:6.8},
  {x:1.2,z:24.7,r:.31,height:1.35},{x:12.9,z:6.4,r:.85,height:1.15},
  {x:11,z:7,r:.31,height:1.68},
  ...[-2.12,2.12].map(x=>({x,z:24.47,r:.17,height:3.16})),
  ...[-1.3,1.3].flatMap(dx=>[-.89,.89].map(dz=>({x:12.65+dx,z:6.48+dz,r:.09,height:2.32}))),
  ...[-1,1].flatMap(side=>Array.from({length:15},(_,i)=>({x:riverX(4)-3.45+i*6.9/14,z:4+side*1.39,r:.13,height:1.80}))),
  ...Array.from({length:12},(_,i)=>({x:fenceStart[0]+(fenceEnd[0]-fenceStart[0])*i/11,z:fenceStart[1],r:.23,height:.98}))
]
export function canStand(x:number,z:number,r=.28){
  if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.west+r||x>bounds.east-r||z<bounds.north+r||z>bounds.south-r)return false
  if(Math.abs(x-riverX(z))<2.11+r && !crossings.some(c=>Math.abs(z-c.z)<c.halfWidth-r))return false
  return !obstacles.some(o=>(x-o.x)**2+(z-o.z)**2<(r+o.r)**2)
}
