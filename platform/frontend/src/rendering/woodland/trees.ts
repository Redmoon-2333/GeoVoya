import * as T from 'three'

export type Pt = readonly [number, number, number]
import { seeded as random } from '../outdoor/noise'
export { random }
const tau=Math.PI*2
const up=new T.Vector3(0,1,0)

/** Bake bark, ridge tiles, leaf folds and branches into indexed surfaces.
 * Tint is stored per vertex, allowing a whole grove to use two draw calls. */
export class Sculpture{
  private positions:number[]=[]
  private colors:number[]=[]
  private texcoords:number[]=[]
  private indices:number[]=[]
  vertex(point:T.Vector3,tint:T.Color,u=0,v=0){
    const id=this.positions.length/3
    this.positions.push(point.x,point.y,point.z);this.colors.push(tint.r,tint.g,tint.b)
    this.texcoords.push(u,v);return id
  }
  face(a:number,b:number,c:number){this.indices.push(a,b,c)}
  quad(a:number,b:number,c:number,d:number){this.indices.push(a,b,c,a,c,d)}
  surface(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,tint:T.Color,span=1) {
    const i=this.vertex(a,tint,0,0),j=this.vertex(b,tint,span,0)
    const k=this.vertex(c,tint,span,1),l=this.vertex(d,tint,0,1);this.quad(i,j,k,l)
  }
  tube(path:readonly T.Vector3[],radii:readonly number[],color:string|T.Color,sides=8,bark=0){
    const tint=new T.Color(color),shade=new T.Color()
    let start=0,arc=0
    for(let i=0;i<path.length;i++){
      const centre=path[i]!,r=radii[i]!
      const d=path[Math.min(i+1,path.length-1)]!.clone().sub(path[Math.max(0,i-1)]!).normalize()
      const side=new T.Vector3().crossVectors(d,Math.abs(d.y)>.88?new T.Vector3(0,0,1):up).normalize()
      const facing=new T.Vector3().crossVectors(d,side)
      if(i)arc+=path[i]!.distanceTo(path[i-1]!)
      for(let j=0;j<=sides;j++){
        const a=j/sides*tau
        const grain=.5+.5*Math.sin(7*a+.14*i+1.4*Math.sin(3*a+i*.08))
        const radius=r*(1+bark*(grain-.3)*.36+bark*Math.cos(a*5)*.15/(i+1))
        const v=centre.clone().addScaledVector(side,Math.cos(a)*radius).addScaledVector(facing,Math.sin(a)*radius)
        shade.copy(tint).multiplyScalar(1-bark*.28+grain*bark*.40)
        const n=this.vertex(v,shade,j/sides*Math.max(1,Math.round(radii[0]!*3)),arc*.70)
        if(!i&&!j)start=n
        if(i&&j)this.quad(n-sides-2,n-sides-1,n,n-1)
      }
    }
    const end=start+(path.length-1)*(sides+1)
    const cap=this.vertex(path[path.length-1]!,tint.clone().multiplyScalar(1.12),.5,.5)
    for(let j=0;j<sides;j++)this.face(cap,end+j,end+j+1)
  }
  blade(root:T.Vector3,tip:T.Vector3,width:number,tint:T.Color,turn=0){
    const dir=tip.clone().sub(root),side=new T.Vector3(-dir.z,0,dir.x)
    if(side.lengthSq()<.000001)side.set(1,0,0)
    side.normalize().applyAxisAngle(dir.clone().normalize(),turn).multiplyScalar(width)
    const mid=root.clone().lerp(tip,.56),spine=mid.clone();spine.y+=width*.29
    const i=this.vertex(root,tint.clone().multiplyScalar(.80),.5,0)
    const l=this.vertex(mid.clone().sub(side),tint,.02,.53),m=this.vertex(spine,tint.clone().multiplyScalar(1.09),.5,.55)
    const r=this.vertex(mid.clone().add(side),tint.clone().multiplyScalar(.91),.98,.53)
    const e=this.vertex(tip,tint.clone().multiplyScalar(1.12),.5,1)
    this.face(i,l,m);this.face(i,m,r);this.face(m,l,e);this.face(m,e,r)
  }
  bake(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.texcoords,2))
    geo.setIndex(this.indices);geo.computeVertexNormals();geo.computeBoundingSphere();return geo
  }
}

/** Bend the entire shoot along its midrib and curl down the two outer edges.
 * Unlike a single leaf mesh this maps the complete, perforated fan to the UVs. */
export function bough(crown: Sculpture, root: T.Vector3, end: T.Vector3, width: number, tint: T.Color, turn: number) {
  const axis = end.clone().sub(root)
  const side = new T.Vector3(-axis.z, 0, axis.x).normalize()
  side.applyAxisAngle(axis.clone().normalize(), turn)
  const rows: number[][] = []
  for (let i = 0; i < 3; i++) {
    const f = i / 2
    const hub = root.clone().lerp(end, f)
    hub.y += i === 1 ? width * .16 : 0
    const row = []
    for (let j = -1; j <= 1; j++) {
      const point = hub.clone().addScaledVector(side, j * width * (.82 + .18 * f))
      point.y -= Math.abs(j) * width * (.15 + .20 * f)
      const shade = tint.clone().multiplyScalar(.68 + f * .65 - .10 * Math.abs(j))
      row.push(crown.vertex(point, shade, (j + 1) / 2, f))
    }
    rows.push(row)
  }
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const a = rows[i]!, b = rows[i + 1]!
    crown.quad(a[j]!, a[j + 1]!, b[j + 1]!, b[j]!)
  }
}

export function understorey() {
  const leaves = new Sculpture(), rnd = random(813)
  for (let i = 0; i < 15; i++) {
    const angle = i * 2.39996
    const radius = .96 - i * .037
    const dir = new T.Vector3(Math.cos(angle), 0, Math.sin(angle))
    const base = dir.clone().multiplyScalar(.08)
    base.y = -.09
    const end = dir.clone().multiplyScalar(radius)
    end.y = .23 + i * .036 + rnd() * .27
    const shade = new T.Color('#80aa7b').lerp(new T.Color('#cdd490'), i / 17)
    bough(leaves, base, end, .45 + rnd() * .11, shade, (rnd() - .5) * 1.27)
  }
  return leaves.bake()
}

export function woodlandTree(broad: boolean, seed: number) {
  const rnd = random(seed), wood = new Sculpture(), crown = new Sculpture()
  const height = broad ? 5.7 : 7.9
  const lateral = (a: number) => new T.Vector3(Math.cos(a), 0, Math.sin(a))
  const bend = rnd() * tau
  const stem = (t: number) => new T.Vector3(
    t * .28 * Math.sin(t * 4 + bend), height * t, t * .20 * Math.cos(t * 5 + bend)
  )
  const bark = broad ? '#c7bda1' : '#ada185'
  const levels = [-.058, .015, .084, .21, .39, .54, .69, .82, .96]
  wood.tube(levels.map(stem), [.40, .35, .26, .22, .18, .135, .088, .05, .009], bark, 12, .73)
  // Flared roots are buried at both ends, including where the bank slopes.
  for (let i = 0; i < 6; i++) {
    const dir = lateral(i * tau / 6 + rnd() * .33)
    const toe = dir.clone().multiplyScalar(.71 + .41 * rnd())
    toe.y = -.28
    const shoulder = dir.clone().multiplyScalar(.4)
    shoulder.y = .155 + rnd() * .07
    wood.tube([stem(.080), shoulder, toe], [.174, .12, .021], bark, 6, .57)
  }

  if (broad) {
    // A cloud of leafy shoots grows from each branch fork. Each terminal
    // shoot starts directly on the twig supporting it, including the underside.
    for (let j = 0; j < 15; j++) {
      const t = j / 15
      const dir = lateral(j * 2.39996 + rnd() * .32)
      const side = new T.Vector3(-dir.z, 0, dir.x)
      const reach = (2.01 - .86 * t) * (.84 + .36 * rnd())
      const start = stem(.21 + t * .61)
      const fork = start.clone().addScaledVector(dir, reach * .48)
      fork.y += .54 + .47 * rnd()
      const top = fork.clone().addScaledVector(dir, reach * .45).addScaledVector(side, (rnd() - .5) * .48)
      top.y += .38 + .42 * rnd() - t * .14
      wood.tube([start, fork, top], [.106 - .05 * t, .063 - t * .027, .015], bark, 7, .44)
      for (let k = 0; k < 5; k++) {
        const a = k * 2.39996 + j
        const sprig = lateral(a)
        const base = fork.clone().lerp(top, .24 + .18 * k)
        const tip = base.clone().addScaledVector(sprig, .45 + .47 * rnd())
        tip.y += .24 + .31 * rnd()
        wood.tube([base, tip], [.028, .008], bark, 4)
        for (let n = 0; n < 3; n++) {
          const frond = base.clone().lerp(tip, .28 + .23 * n)
          const end = frond.clone().addScaledVector(lateral(a + (n - 1) * 1.56), .77 + rnd() * .48)
          end.y += (n === 2 ? -.49 : .10) + rnd() * .45
          const tone = new T.Color('#95bd97').lerp(new T.Color('#f8d681'), .10 + rnd() * .32 + t * .32)
          const light = .58 + .45 * t + .31 * rnd()
          bough(crown, frond, end, .48 + rnd() * .20, tone.multiplyScalar(light), (rnd() - .5) * 2.38)
        }
      }
    }
  } else {
    const baseColor = new T.Color(seed === 23 ? '#719e87' : '#92aa80')
    const highlight = new T.Color('#ffe69e')
    for (let j = 0; j < 38; j++) {
      const t = j / 38
      const dir = lateral(j * 2.39996 + rnd() * .27)
      const perp = new T.Vector3(-dir.z, 0, dir.x)
      const radius = (2.12 * (1 - t) ** .69 + .12) * (.84 + rnd() * .30)
      const start = stem(.33 + t * .62)
      const mid = start.clone().addScaledVector(dir, radius * .49).addScaledVector(perp, .12 * rnd())
      mid.y -= .28 * (1 - t) - .11 * t
      const end = start.clone().addScaledVector(dir, radius)
      end.y += .20 * t + .14 * rnd()
      wood.tube([start, mid, end], [.063 * (1 - .56 * t), .031, .009], bark, 5, .19)
      for (let k = 0; k < 5; k++) {
        const f = .14 + .18 * k
        const base = f < .5 ? start.clone().lerp(mid, f * 2) : mid.clone().lerp(end, f * 2 - 1)
        for (const side of [-1, 1]) {
          const len = (.62 + .62 * (1 - t)) * (.74 + .36 * rnd())
          const tip = base.clone().addScaledVector(dir, len * (.51 + .38 * f))
            .addScaledVector(perp, len * (.82 - .49 * f) * side)
          tip.y += len * (.64 * t - .57 + .43 * rnd())
          const tint = baseColor.clone().lerp(highlight, .03 + .12 * rnd() + .15 * f + .16 * t)
          const light = .54 + .30 * rnd() + .34 * f + .38 * t
          bough(crown, base, tip, .44 * len, tint.multiplyScalar(light), side * (.23 + rnd() * .85))
        }
      }
    }
  }
  return {wood: wood.bake(), leaves: crown.bake()}
}
