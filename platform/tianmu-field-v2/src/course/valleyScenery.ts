import * as T from 'three'

import { bough, random, Sculpture } from '../rendering/woodland/trees'
import { registeredTrunk } from './fieldCedar'
import { buttresses, carveBole } from '../rendering/woodland/trunks'
const up=new T.Vector3(0,1,0)

/** The green branch belongs to the neighbouring tree. Its polyline is
 * continuous all the way to the independent trunk, including on the rear side. */
export function kingAndNeighbour(king:T.Vector3,other:T.Vector3,ground:(x:number,z:number)=>number,coarse=false){
  const wood=new Sculpture(),crown=new Sculpture()
  const skin=registeredTrunk(wood,king,coarse)
  const living='#d5c097',v=(x:number,y:number,z:number)=>other.clone().add(new T.Vector3(x,y,z))
  const leader=(u:number)=>v(-.54*u+.14*Math.sin(4.1*u),8.32*u,-.53*u+.13*Math.sin(3.5*u))
  carveBole(wood,{centre:leader,radius:.398,height:8.32,seed:423,bark:living,coarse})
  buttresses(wood,other,.398,423,ground,living,coarse)
  const rnd=random(924)
  function sprays(base: T.Vector3, axis: T.Vector3, size: number) {
    const dir = axis.clone().normalize(), side = new T.Vector3(-dir.z, 0, dir.x).normalize()
    const olive = new T.Color('#efd884'), pine = new T.Color('#80a076')
    const tip = base.clone().addScaledVector(dir, size * .92)
    wood.tube([base, tip], [.035 * size, .009 * size], living, coarse?3:6)
    for (let j = 0; j < 6; j++) {
      const s = j % 2 ? 1 : -1, f = (j + .5) / 6
      const root = base.clone().lerp(tip, f)
      const end = root.clone().addScaledVector(dir, (.15 + .22 * rnd()) * size)
        .addScaledVector(side, s * (1 - f * .60) * size * .39)
      end.y += (.18 - rnd() * .29) * size
      if(!coarse)wood.tube([root, end], [.018 * size, .004 * size], living, 5)
      for (let k = 0; k < 3; k++) {
        const start = root.clone().lerp(end, k / 3)
        const shoot = start.clone().addScaledVector(dir, size * (.49 + .35 * rnd()))
          .addScaledVector(side, (k % 2 ? 1 : -1) * size * (.21 + .27 * rnd()))
        shoot.y += (.60 * rnd() - .43) * size
        const tint = pine.clone().lerp(olive, .23 + .37 * rnd()).multiplyScalar(.8 + rnd() * .53)
        const roll=s*1.7*(rnd()-.34)
        if(!coarse||k!==1)bough(crown,start,shoot,(coarse?.435:.39)*size,tint,roll,coarse)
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
    const base = leader(y/8.32)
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
  return {wood:skin(wood.bake()),leaves:crown.bake()}
}
