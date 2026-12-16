import { fencePosts, neighbour, places, terrainY } from './valleyLayout'

/** Y in this file is a local height above the walkable terrain. Observation
 * targets belong to the teaching walk, not GPS or field camera coordinates. */
export type FieldPoint=readonly [number,number,number]
const [kx,kz]=places.king,[vx,vz]=places.view
export const photoEye:FieldPoint=[vx,1.58,vz]
export const kingMark:FieldPoint=[kx-.265,3.3,kz+.36]
const [nx,nz]=neighbour,ny=terrainY(nx,nz)
export const tracePoints:FieldPoint[]=[[3.04,5.28,1.29],[2.42,5.16,1.16],[1.52,4.52,.73],[.75,3.68,.32],[.05,3.1,0]]
  .map(([x,y,z])=>[nx+x!,ny+y!+.04-terrainY(nx+x!,nz+z!-.15),nz+z!-.15])
const [px,pz]=fencePosts[3]!
export const postCrown=terrainY(kx,kz)+.94
export const railMark:FieldPoint=[px,postCrown-terrainY(px,pz),pz]
