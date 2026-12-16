// Keep the angle covered by a 3:2 negative constant when the phone rotates.
// CSS viewfinder = min(85vw, 123dvh) by width × 2/3. Three's NDC is [-1,1]
// on each axis, so crop *fractions* double as the projected half extents.
export function filmViewport(aspect:number){
  if(!Number.isFinite(aspect)||aspect<=0)throw new RangeError('Invalid viewport')
  const height=Math.min(.82,.85*aspect/1.5)
  return {height,width:1.5*height/aspect,zoom:height/.82}
}

type Projection={x:number;y:number;z:number}
export function filmAligned(aspect:number,trunk:Projection,post:Projection,ideal:Projection){
  const frame=filmViewport(aspect)
  const inside=(p:Projection)=>p.z>=-1&&p.z<1&&Math.abs(p.x)<frame.width&&Math.abs(p.y)<frame.height
  // Keep the original 16:10 rubric in the common film plane. Enforce both
  // marks being on the saved image before comparing their separation.
  const x=aspect/(1.6*frame.zoom), y=1/frame.zoom
  if(!inside(trunk)||Math.abs(trunk.x*x)>.25||Math.abs(trunk.y*y)>.34)return 'trunk'
  if(!inside(post)||Math.hypot((post.x-trunk.x-ideal.x)*x,(post.y-trunk.y-ideal.y)*y)>.37)return 'post'
  return 'ok'
}
