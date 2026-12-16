// Habitats in a compressed route, not surveyed planting locations. The
// centreline, obstacle radii and the investigation target never move.
export type Arbor='cedar'|'ginkgo'|'oak'
export function treeForm(x:number,z:number):Arbor{
  // The large survivors stand above a thinner evergreen middle stratum.
  // Isolated riparian and hillside coppices carry fans, not yellow maples.
  if((x===5&&z===23.4)||(x===15.7&&z===11.4)||(x===-19.9&&z===1.2)||(x===-21.9&&z===-20.8))return 'ginkgo'
  if((x===-3.6&&z===19.1)||(x===-22.2&&z===-7.5)||(x===-11.6&&z===-21.4))return 'cedar'
  if(x===5.8&&z===15.7)return 'oak'
  return (x < -8 && (z<0||z>8))||Math.cos(.32*x-.13*z)+.82*Math.sin(z*.53+.19*x)>.57?'cedar':'oak'
}
export function stature(h:number,r:number,form:Arbor){
  // Keep stem widths within the corresponding collision envelopes.
  return form==='cedar'?Math.min(h*1.32,r*22.3):form==='oak'?Math.min(h*.91,7.7):Math.min(h,8.32)
}
