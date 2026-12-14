import * as T from 'three'
import { random, Sculpture } from '../rendering/woodland/trees'

const tau=2*Math.PI
type Ring={y:number;points:T.Vector3[]}
type Surface=(angle:number,y:number,lift?:number)=>T.Vector3

// Interpolate the actual loft rather than an ideal cylinder. The entire
// structure shares the same local frame as the contour, including its lean.
export function barkSurface(rings:Ring[],sides:number,facing:T.Vector3,right:T.Vector3): Surface {
  return (a,h,offset=0)=>{
    let j=0
    while(j<rings.length-2&&rings[j+1]!.y<h)j++
    const x=T.MathUtils.euclideanModulo(a/tau,1)*sides
    const k=Math.floor(x),s=x-k
    const sample=(row:Ring)=>row.points[k]!.clone().lerp(row.points[k+1]!,s)
    const below=rings[j]!,above=rings[j+1]!
    const p=sample(below).lerp(sample(above),T.MathUtils.clamp((h-below.y)/(above.y-below.y),0,1))
    return p.addScaledVector(facing,Math.cos(a)*offset).addScaledVector(right,Math.sin(a)*offset)
  }
}

// Spread oblique ribs out of the *same* rings as the trunk. No independent
// root tube, hard shoulder seam, hidden opening or intersection at the soil.
// Angle, reach, knee height, angular width and bend. Individual values and
// rear ridges are teaching geometry, not measured root lengths.
export const rootRibs=[
  [-.18,.82,1.81,.177,-.13],[.42,.41,1.12,.138,.15],[.94,.76,1.47,.22,-.17],
  [1.62,.337,.96,.149,.10],[2.29,.91,1.83,.198,.16],[2.97,.48,1.15,.21,-.06],
  [3.4,.77,1.60,.15,.11],[4.36,.55,1.52,.168,-.12],[5.23,.9,2.11,.237,.21],
] as const
export function rootFlare(a:number,h:number){
  if(h>=2.11)return 0
  let lift=.105*(1-T.MathUtils.smoothstep(h,0,1.38))
  for(const [bearing,length,rise,width,sweep] of rootRibs){
    if(h>rise)continue
    const t=Math.max(0,h/rise)
    const angle=a-bearing-sweep*(Math.sqrt(t)+.13*Math.sin(9*t))
    const spread=width*(1+.36*t)
    const rib=Math.exp((Math.cos(angle)-1)/(spread*spread))
    const rate=(1-t)**2.63
    lift+=length*rib*rate
  }
  return lift
}

// Rounded callus around a recessed broken twig. Locations on the visible
// face follow the portrait. The cavity ends against a dark, inset cap.
export function weatheredShell(wood:Sculpture,surface:Surface){
  const rng=random(7725)
  for(const [a,h,r] of [[-.16,3.65,.136],[-.45,2.53,.085],[.89,1.87,.091],
    [-.58,5.2,.122],[.07,6.62,.095],[.37,4.74,.065],[.92,8.91,.166],
    [-.108,8.02,.115],[.12,10.18,.153],[1.53,3.52,.082],[2.58,1.92,.11],
    [3.12,4.31,.128],[3.67,2.35,.064],[4.42,5.48,.127]] as const){
    let previous:number[]=[]
    const n=13
    for(const [size,push,c] of [[1.47,-.023,'#dfdac9'],[1,.012,'#e3d8b9'],
      [.71,.032,'#f1dfc9'],[.45,.044,'#b4a084'],[.26,.008,'#635244']] as const){
      const ring:number[]=[]
      for(let i=0;i<n;i++){
        const b=i*tau/n, r0=r*size*(1+.09*Math.sin(4*b+h)+.06*Math.sin(7*b))
        const t=a+Math.cos(b)*r0*1.03
        const q=surface(t,h+Math.sin(b)*r0*1.35+.024*Math.cos(b),push*(.68+.33*Math.sin(2*b+h)))
        ring.push(wood.vertex(q,new T.Color(c).multiplyScalar(.82+.45*rng()),.5+.25*size*Math.cos(b),.5+.25*size*Math.sin(b)))
      }
      if(previous.length)for(let i=0;i<n;i++){
        const j=(i+1)%n
        wood.quad(previous[i]!,previous[j]!,ring[j]!,ring[i]!)
      }
      previous=ring
    }
    const core=wood.vertex(surface(a,h,.005),new T.Color('#594230'),.5,.5)
    for(let i=0;i<n;i++)wood.face(previous[i]!,previous[(i+1)%n]!,core)
  }
  // Narrow longitudinal ribbons. Their lips curl away from the core and
  // taper into the existing bark rather than ending as floating decals.
  const lip=[[-1,-.017,.62],[-.79,.023,1.48],[-.59,.028,1.16],
    [-.41,.007,.29],[.16,.006,.40],[.45,.014,.66],[.72,.038,1.29],[1,-.017,.78]]
  for(const [side,low,high,wide] of [[.51,.55,3.85,.071],[.27,2.21,5.37,.058],
    [.38,5.8,9.61,.147],[.16,6.35,9.28,.092],[-.24,1.07,2.47,.061],
    [-.74,.77,4.37,.063],[.82,1.2,2.06,.048],[1.71,1.13,3.08,.069],
    [2.57,1.33,4.46,.093],[3.74,.55,5.94,.055],[4.63,2.33,3.96,.074]] as const){
    const rows=Math.ceil((high-low)*8)
    for(let j=0;j<=rows;j++){
      const s=j/rows,h=T.MathUtils.lerp(low,high,s)
      const edge=Math.sin(Math.PI*s)**.5
      const bend=side+.058*Math.sin(h*1.97+side*4)+.015*Math.sin(h*9.11)
      for(const [k,[u,depth,dye]] of lip.entries()){
        const a=bend+u!*wide*(.9+.3*rng())*(.08+.92*edge)
        const p=surface(a,h,depth!*edge-.009*(1-edge))
        const c=new T.Color('#f2c79a').multiplyScalar(dye!*(.83+.5*rng()))
        const id=wood.vertex(p,c,.067*k,h*.37)
        if(j&&k)wood.quad(id-lip.length-1,id-lip.length,id,id-1)
      }
    }
  }
}
