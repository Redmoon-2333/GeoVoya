import * as T from 'three'

export type Pt = readonly [number, number, number]
export const pt = (v:Pt) => new T.Vector3(...v)
export function random(seed:number){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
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
function bough(crown: Sculpture, root: T.Vector3, end: T.Vector3, width: number, tint: T.Color, turn: number) {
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

/** The green branch belongs to the neighbouring tree. Its polyline is
 * continuous all the way to the independent trunk, including on the rear side. */
export function kingAndNeighbour(king:T.Vector3,other:T.Vector3,ground:(x:number,z:number)=>number){
  const wood=new Sculpture(),crown=new Sculpture(),old=new T.Color('#a9a699')
  const t=(x:number,y:number,z:number)=>king.clone().add(new T.Vector3(x,y,z))
  const rings=76,layers=52,row=rings+1,dark=new T.Color('#8c8170'),silver=new T.Color('#f2e9d8'),shade=new T.Color()
  const lichen = new T.Color('#99a45a')
  for(let j=0;j<=layers;j++)for(let i=0;i<=rings;i++){
    const u=j/layers,a=i/rings*tau
    const flute=.5+.5*Math.sin(a*13+u*2.2+Math.sin(a*4.0-u*.7))
    const butt=Math.max(0,Math.cos(a*6.0+Math.sin(a*3)*.67))**2.3*Math.exp(-u*15)
    const r=(.83-.39*u+.31*Math.exp(-6*u)+.53*butt+.058*flute+.041*Math.sin(a*4+u*1.6))
    const y=-.39+u*9.37+u**12*(.49*Math.sin(a*3)+.24*Math.sin(a*9))
    const p=t(r*Math.cos(a)+.20*Math.sin(u*2.7),y,r*Math.sin(a)-.20*u)
    shade.copy(dark).lerp(silver,.14+.55*flute+.18*u).multiplyScalar(.87+.14*Math.sin(a-.4))
    const patch = Math.sin(a * 6 + u * 25) * .26 + Math.sin(a * 16 - u * 52) * .16
    shade.lerp(lichen, T.MathUtils.clamp(1.04 - 4.5 * u + patch, 0, .77))
    const n=wood.vertex(p,shade,i/rings*4,(y+.5)*.62)
    if(j&&i)wood.quad(n-row-1,n-1,n,n-row)
  }
  // The broken crown exposes heartwood through its irregular ring of bark.
  const end=wood.vertex(t(.09,8.63,-.21),new T.Color('#7c715b'),.5,.5)
  for(let j=0;j<rings;j++)wood.face(end,layers*row+j+1,layers*row+j)
  for(const [y,a,len] of [[3.30,2.2,1.75],[5.80,-.75,1.38],[6.73,1.1,1.04],[7.66,-2.15,.73]] as const){
    const d=new T.Vector3(Math.cos(a),0,Math.sin(a)),start=t(d.x*.45,y,d.z*.45),mid=start.clone().addScaledVector(d,len*.59)
    mid.y+=.21;const end=mid.clone().addScaledVector(d,len*.41);end.y+=.40
    wood.tube([start,mid,end],[.23,.155,.07],old,12,.6)
  }
  for(let i=0;i<8;i++){
    const a=i*tau/8+.21*Math.sin(i),d=new T.Vector3(Math.cos(a),0,Math.sin(a))
    const tip=king.clone().addScaledVector(d,1.62+(i%3)*.36);tip.y=ground(tip.x,tip.z)-.06
    const mid=king.clone().lerp(tip,.62);mid.y=ground(mid.x,mid.z)+.13
    wood.tube([t(d.x*.58,.61,d.z*.58),mid,tip],[.275,.18,.025],'#a6a38b',10,.67)
  }
  const living='#9c9378',v=(x:number,y:number,z:number)=>other.clone().add(new T.Vector3(x,y,z))
  wood.tube([v(0,-.15,0),v(.10,1.4,.05),v(.02,3.5,-.09),v(-.26,5.6,-.25),v(-.38,7,-.40),v(-.54,8.3,-.53)],[.51,.39,.33,.26,.13,.035],living,16,.56)
  const rnd=random(924)
  function sprays(base: T.Vector3, axis: T.Vector3, size: number) {
    const dir = axis.clone().normalize(), side = new T.Vector3(-dir.z, 0, dir.x).normalize()
    const olive = new T.Color('#efd884'), pine = new T.Color('#80a076')
    const tip = base.clone().addScaledVector(dir, size * .92)
    wood.tube([base, tip], [.035 * size, .009 * size], living, 6)
    for (let j = 0; j < 6; j++) {
      const s = j % 2 ? 1 : -1, f = (j + .5) / 6
      const root = base.clone().lerp(tip, f)
      const end = root.clone().addScaledVector(dir, (.15 + .22 * rnd()) * size)
        .addScaledVector(side, s * (1 - f * .60) * size * .39)
      end.y += (.18 - rnd() * .29) * size
      wood.tube([root, end], [.018 * size, .004 * size], living, 5)
      for (let k = 0; k < 3; k++) {
        const start = root.clone().lerp(end, k / 3)
        const shoot = start.clone().addScaledVector(dir, size * (.49 + .35 * rnd()))
          .addScaledVector(side, (k % 2 ? 1 : -1) * size * (.21 + .27 * rnd()))
        shoot.y += (.60 * rnd() - .43) * size
        const tint = pine.clone().lerp(olive, .23 + .37 * rnd()).multiplyScalar(.8 + rnd() * .53)
        bough(crown, start, shoot, .39 * size, tint, s * 1.7 * (rnd() - .34))
      }
    }
  }
  const reach=[v(.05,3.10,.0),v(.75,3.68,.32),v(1.52,4.52,.73),v(2.42,5.16,1.16),v(3.04,5.28,1.29)]
  wood.tube(reach,[.245,.196,.14,.087,.018],living,13,.55)
  for(let i=1;i<reach.length;i++){
    const a=reach[i]!,branch=a.clone().add(new T.Vector3(i%2?.68:-.64,.65,.28))
    wood.tube([a,branch],[.083-.012*i,.021],living,7,.25)
    sprays(branch,new T.Vector3(i%2?.91:-.86,.23,.095),.94+(i%2)*.32)
  }
  // The neighbour's leader bends into the light. Branches follow its lean,
  // so every needle cluster stays attached to an actual woody fork at the top.
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39996, t = i / 22
    const y = 4.44 + t * 3.86, r = 1.68 * (1 - t) ** .62 + .16
    const d = new T.Vector3(Math.cos(a), 0, Math.sin(a))
    const base = v(-.12 - .42 * t, y, -.17 - .36 * t)
    const mid = base.clone().addScaledVector(d, r * .52)
    const end = base.clone().addScaledVector(d, r)
    mid.y += -.19 + t * .28
    end.y += .22 + t * .13
    wood.tube([base, mid, end], [.096 - .062 * t, .046 - .021 * t, .013], living, 7, .30)
    const axis = new T.Vector3(d.x, .38 * t - .04, d.z)
    sprays(end, axis, .71 + .45 * (1 - t))
    for (const s of [-1, 1]) {
      const twig = axis.clone().applyAxisAngle(up, s * .69)
      const bud = mid.clone().addScaledVector(twig, .34)
      wood.tube([mid, bud], [.041, .014], living, 5)
      sprays(bud, twig, .67 + .33 * (1 - t))
    }
  }
  return {wood:wood.bake(),leaves:crown.bake()}
}
