import * as T from 'three'

import { bough, random, Sculpture } from '../rendering/woodland/trees'
const tau=Math.PI*2
const up=new T.Vector3(0,1,0)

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
