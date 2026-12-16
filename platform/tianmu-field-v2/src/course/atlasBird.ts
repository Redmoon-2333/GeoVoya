import * as T from 'three'

// A field messenger with long blue tail feathers and a small brass message tube.
export function createFieldBird({ directionalFlight = false } = {}) {
  const group = new T.Group()
  group.name = '小目 · 山行信使'
  const body = new T.Group()
  group.add(body)
  const ink = new T.MeshStandardMaterial({color:'#273735', roughness:.82})
  const teal = new T.MeshStandardMaterial({color:'#346b70', roughness:.75})
  const blue = new T.MeshStandardMaterial({color:'#577f88', roughness:.71})
  const cream = new T.MeshStandardMaterial({color:'#ebd9b1', roughness:.91})
  const lacquer = new T.MeshStandardMaterial({color:'#b95737', roughness:.55})
  const brass = new T.MeshStandardMaterial({color:'#c49850', roughness:.49, metalness:.38})
  const sphere = new T.SphereGeometry(1,14,10)
  function oval(parent:T.Group, material:T.Material, x:number,y:number,z:number, w:number,h:number,d:number) {
    const part = new T.Mesh(sphere,material)
    part.position.set(x,y,z)
    part.scale.set(w,h,d)
    parent.add(part)
    return part
  }
  const torso=oval(body, teal,0,.65,0,.255,.29,.45)
  torso.rotation.x=.22
  oval(body,cream,0,.58,.17,.22,.245,.30)
  oval(body,ink,0,.91,.24,.216,.232,.22)
  oval(body,cream,0,1.078,.19,.155,.06,.153)
  const nib = new T.Mesh(new T.ConeGeometry(.088,.34,7),lacquer)
  nib.position.set(0,.918,.555)
  nib.rotation.x=Math.PI/2
  body.add(nib)
  const feet = new T.Group()
  feet.position.set(0,.44,0)
  body.add(feet)
  for(const side of [-1,1]) {
    oval(body,brass,side*.197,.96,.30,.023,.054,.055)
    oval(body,ink,side*.211,.96,.30,.019,.038,.041)
    oval(body,cream,side*.226,.972,.319,.008,.010,.009)
    oval(feet,lacquer,side*.081,-.12,.04,.022,.13,.019)
    oval(feet,lacquer,side*.082,-.227,.088,.047,.018,.088)
  }
  const tail = new T.Group()
  tail.position.set(0,.67,-.30)
  tail.rotation.x=-.27
  body.add(tail)
  for(let i=-2;i<=2;i++){
    const length=.62-.075*Math.abs(i)
    const feather=oval(tail,i%2===0?teal:blue,i*.055,0,-length*.67,.056,.038,length)
    feather.rotation.y=i*.045
    oval(tail,cream,i*.077,.006,-length*1.59,.041,.035,.070)
  }
  const wing = (side:number) => {
    const joint=new T.Group()
    joint.position.set(side*.19,.77,.14)
    body.add(joint)
    const shoulder=oval(joint,blue,side*.045,-.058,-.14,.072,.16,.29)
    shoulder.rotation.x=-.18
    for(let i=0;i<4;i++){
      const feather=oval(joint,i%2?teal:ink,side*(.056+i*.007),-.077+i*.034,-.26-i*.031,.042,.049,.23)
      feather.rotation.x=-.18-i*.055
    }
    return joint
  }
  const left=wing(-1),right=wing(1)
  if (directionalFlight) {
    left.rotation.order = right.rotation.order = 'ZYX'
    group.rotation.y = -.55
  }
  const tube=new T.Mesh(new T.CylinderGeometry(.048,.048,.23,10),brass)
  tube.position.set(.225,.49,.09);tube.rotation.z=.7
  body.add(tube)
  const from=new T.Vector3(),to=new T.Vector3()
  let time=0,flight=1,duration=1,placed=false
  function moveTo(x:number,y:number,z:number,instant=false) {
    const first=!placed
    placed=true
    from.copy(group.position)
    to.set(x,y,z)
    duration=T.MathUtils.clamp(from.distanceTo(to)*.08,.7,2.2)
    if(first||instant) {group.position.copy(to);flight=1}
    else flight=0
  }
  function tick(delta:number) {
    time+=delta
    flight=Math.min(1,flight+delta/duration)
    const airborne=Math.sin(Math.PI*flight)
    if(flight<1) {
      const t=flight*flight*(3-2*flight)
      group.position.lerpVectors(from,to,t)
      group.position.y+=airborne*2.4
    } else group.position.copy(to)
    const restingYaw=-.55+Math.sin(time*.55)*.075
    body.position.y=Math.sin(time*1.7)*.011
    if(directionalFlight)feet.position.y=.44-body.position.y*(1-airborne)
    const beat=airborne*(.65+.55*Math.sin(time*19))
    if (directionalFlight) {
      const spread = T.MathUtils.smoothstep(airborne,0,.32)
      const yaw = flight < .92 ? Math.atan2(to.x-from.x,to.z-from.z) : restingYaw
      const turn = yaw - group.rotation.y
      group.rotation.y += Math.atan2(Math.sin(turn),Math.cos(turn)) * (1-Math.exp(-delta*10))
      body.rotation.x = spread * (.19 - .35*Math.cos(flight*Math.PI))
      feet.rotation.x = .95*spread
      // Open the folded feathers laterally at take-off before beating the wings.
      const sweep = spread*(1.23+.09*Math.sin(time*21))
      const flap = spread*(.17+.86*Math.sin(time*21))
      left.rotation.y=sweep;right.rotation.y=-sweep
      left.rotation.z=-flap;right.rotation.z=flap
      left.scale.z=right.scale.z=1+.45*spread
    } else {
      group.rotation.y=restingYaw
      left.rotation.z=-beat;right.rotation.z=beat
    }
    tail.rotation.x=-.27+airborne*.2+Math.sin(time*1.2)*.023
  }
  return {group,moveTo,tick}
}
