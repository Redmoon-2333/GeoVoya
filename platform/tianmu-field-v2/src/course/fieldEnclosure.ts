import * as T from 'three'
import { Sculpture } from '../rendering/woodland/sculpture'
import { random } from '../rendering/woodland/trees'
import { fencePosts, fenceRadius, tabletYaw, tabletObstacle, places, terrainY } from './valleyLayout'
import { postCrown } from './fieldReference'

// The reference fixes the visible corners, not the cross sections. The upright neck,
// recessed panel, little supports and freestanding tablet are visible in
// the lesson portrait. Dimensions, rear bays and erosion are illustrative.
type XY = readonly [number, number]
type Row = readonly [number,number,number,number,number]
type Transform = (a:number,b:number,c:number)=>T.Vector3
const datum=postCrown-.94
const [kx,kz]=places.king
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
export { tabletYaw }
const axis=v(Math.sin(tabletYaw),0,Math.cos(tabletYaw))
const foot=v(tabletObstacle.x,0,tabletObstacle.z)
foot.y=terrainY(foot.x,foot.z)
export const tabletFace=foot.clone().addScaledVector(axis,.097)
tabletFace.y+=.537
export const tabletSize=[.331,.733] as const

// A bevel is a band of actual faces, not a bright line in the albedo.
function outline(w:number,d:number,r:number):XY[] {
  const a=w*.5,b=d*.5
  return [[-a+r,b],[a-r,b],[a,b-r],[a,-b+r],[a-r,-b],[-a+r,-b],[-a,-b+r],[-a,b-r]]
}

export function stoneEnclosure(coarse=false){
  const form=new Sculpture(),rand=random(46719)
  const ash=new T.Color('#bcc3c0'),smoke=new T.Color('#828b88')
  const skirt=new T.Color('#ada794'),peat=new T.Color('#655f42')
  const moss=new T.Color('#616934'),gold=new T.Color('#9d7953')
  let slabs=0
  const crowns:T.Vector3[]=[], below:number[]=[]
  // Box-project on the dominant face. A single diagonal world projection
  // collapses into parallel streaks on bays running perpendicular to it.
  let uvAxis=0,phase=0
  const ab=new T.Vector3(),ac=new T.Vector3()
  function project(a:T.Vector3,b:T.Vector3,c:T.Vector3){
    ab.subVectors(b,a);ac.subVectors(c,a)
    const normal=ab.cross(ac)
    const x=Math.abs(normal.x),y=Math.abs(normal.y),z=Math.abs(normal.z)
    uvAxis=y>x&&y>z?1:x>z?0:2
  }
  function vertex(p:T.Vector3,tint:T.Color){
    // World-stable variation keeps the mouldings related to the rest of
    // the stone, while a height band darkens the damp foot of each pier.
    const y=p.y-datum,wet=1-T.MathUtils.smoothstep(y,-.06,.29)
    const streak=.5+.25*Math.cos(p.x*21+p.z*12)+.25*Math.sin(p.x*5-p.z*44)
    const c=tint.clone().lerp(moss,wet*streak*.38)
      .multiplyScalar((.96+.08*rand())*(1-wet*(.09+streak*.20)))
    const u=uvAxis===0?p.z:p.x,v=uvAxis===1?p.z:p.y
    return form.vertex(p,c,u*1.08+phase,v*1.08-phase*.61)
  }
  // Local x points along the panel, y up and z towards the path.
  function frame(x:number,z:number,ux:number,uz:number):Transform{
    return (a,b,c)=>v(x+ux*a-uz*c,datum+b,z+uz*a+ux*c)
  }
  function strip(a:T.Vector3[],b:T.Vector3[],ca:T.Color,cb:T.Color){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      project(a[i]!,a[j]!,b[j]!)
      form.quad(vertex(a[i]!,ca),vertex(a[j]!,ca),vertex(b[j]!,cb),vertex(b[i]!,cb))
    }
  }
  function cap(ring:T.Vector3[],tint:T.Color){
    project(ring[0]!,ring[1]!,ring[2]!)
    const first=vertex(ring[0]!,tint)
    let last=vertex(ring[1]!,tint)
    for(let i=2;i<ring.length;i++){
      const p=vertex(ring[i]!,tint)
      form.face(first,last,p);last=p
    }
  }
  function solid(at:Transform,rows:Row[],tint:T.Color,ground=false){
    phase+=.481
    let last:T.Vector3[]|undefined,shade=tint
    for(const [i,[h,w,d,bevel,brightness]] of rows.entries()){
      const ring=outline(w,d,bevel).map(([x,z])=>at(x,h,z))
      if(ground&&!i)for(const p of ring){
        // Anchor the actual perimeter below grade, including the low side.
        p.y=Math.min(p.y,terrainY(p.x,p.z)-.046)
        below.push(p.y-terrainY(p.x,p.z))
      }
      const c=tint.clone().multiplyScalar(brightness)
      if(last)strip(last,ring,shade,c)
      else if(!ground)cap([...ring].reverse(),c)
      last=ring;shade=c
    }
    cap(last!,shade)
  }
  // Recessed stop chamfers on both faces of each infill; a small arris
  // by the post leaves the straight central part unbroken at a distance.
  function panel(at:Transform,w:number){
    phase+=.327
    slabs++
    const side=[[0,.049,.008,.77],[.009,.056,.014,1.05],
      [.032,.056,.019,1],[.035,.050,.019,.48],
      [.041,.050,.019,.71],[.045,.054,.019,1]] as const
    const depth=coarse?[side[0]!,side[1]!]:side
    const rims:T.Vector3[][]=[]
    for(const sign of [1,-1]){
      // x/y on the two faces run in opposite directions. Inward rings
      // wind towards the centre; the exposed side always faces the path.
      let last:T.Vector3[]|undefined,shade=ash
      for(const [inset,z,r,light] of depth){
        const ring=outline(w-2*inset,.304-2*inset,r).map(([x,y])=>at(x*sign,.401-y,sign*z))
        const tone=smoke.clone().lerp(ash,.42).multiplyScalar(light)
        if(!last)rims.push(ring)
        else strip(last,ring,shade,tone)
        shade=tone;last=ring
      }
      cap(last!,shade)
    }
    const a=rims[0]!,b=rims[1]!
    strip(b.map((_,i)=>b[(9-i)%8]!),a,smoke,smoke)
  }
  for(const [i,[x,z]] of fencePosts.entries()){
    const [x1,z1]=fencePosts[(i+1)%fencePosts.length]!
    const span=Math.hypot(x1-x,z1-z),tx=(x1-x)/span,tz=(z1-z)/span
    const along=frame((x+x1)*.5,(z+z1)*.5,tx,tz)
    const pier=frame(x,z,(z-kz)/fenceRadius,-(x-kx)/fenceRadius)
    const base=terrainY(x,z)-datum
    const socket=.17
    // A continuous plinth is bedded below the low side of the slope.
    solid(along,[[Math.min(-.08,base-.04),span+.014,.272,.013,.60],
      [socket-.017,span+.014,.272,.013,.91],[socket,span+.006,.244,.013,1.07]],skirt,true)
    solid(pier,[[Math.min(base-.056,.10),.178,.178,.010,.66],
      [.75,.154,.154,.008,.97],[.775,.144,.144,.008,1],
      [.785,.125,.125,.007,.57],[.803,.125,.125,.007,.49],
      [.82,.152,.152,.009,.95],[.932,.147,.147,.008,1.05],
      [.94,.131,.131,.008,1.17]],ash,true)
    crowns.push(pier(0,.94,0))
    solid(along,[[.666,span-.119,.097,.006,.68],[.681,span-.119,.113,.006,.89],
      [.738,span-.119,.113,.006,1.0],[.748,span-.119,.093,.006,1.11]],ash)
    // Middle stone mullion runs through the joint between TWO panels.
    // Its shoulders physically meet the underside of the handrail.
    solid(along,[[.156,.122,.139,.008,.64],[.583,.105,.125,.008,.94],
      [.611,.125,.126,.010,.87],[.649,.215,.125,.012,.82],[.672,.222,.118,.009,.64]],ash)
    for(const s of [-1,1]){
      panel((a,b,c)=>along(a+s*(span*.25-.006),b,c),span*.5-.113)
      if(!coarse){
        const arc=Array.from({length:10},(_,k)=>{
          const t=k/9*1.64*Math.PI
          const r=.021+.0038*k
          return along(s*(.106+.035*k/9+Math.cos(t)*r),.61+Math.sin(t)*r,.027)
        })
        form.tube(arc,arc.map((_,k)=>.011+.001*k),smoke,5)
      }
    }
  }
  const plaque=frame(foot.x,foot.z,axis.z,-axis.x)
  const origin=foot.y-datum
  solid(plaque,[[origin-.082,.582,.367,.025,.63],[origin+.086,.582,.367,.025,.91],
    [origin+.117,.528,.312,.017,1.1]],peat,true)
  solid(plaque,[[origin+.101,.409,.195,.017,.73],[origin+.15,.407,.191,.016,.96],
    [origin+.913,.407,.191,.017,1.02],[origin+.945,.364,.172,.019,1.12]],gold)
  // The recessed centre ends just below the collar; no unlit floating label.
  const front=(x:number,y:number,z:number)=>plaque(x,origin+.537+y,z)
  const edges:Row[]=[[.398,.81,.022,.092,.72],[.377,.786,.020,.105,1.24],
    [.351,.757,.018,.105,.91],[.336,.746,.016,.098,.45],[.322,.724,.014,.096,.56]]
  let outer:T.Vector3[]|undefined,shade=gold
  for(const [w,h,r,z,k] of edges){
    const ring=outline(w,h,r).map(([u,v])=>front(u,-v,z))
    const tone=gold.clone().multiplyScalar(k)
    if(outer)strip(outer,ring,shade,tone)
    outer=ring;shade=tone
  }
  const geometry=form.bake()
  geometry.name='老大树王 · 石栏与刻碑'
  return {geometry,crowns,below,slabs}
}
