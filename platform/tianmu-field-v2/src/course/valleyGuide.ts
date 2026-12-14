import { canStand, paths, walkHeight, type PointXZ } from './valleyLayout'

type Node = { at:PointXZ; links:Map<Node,number> }
const gap=(a:PointXZ,b:PointXZ)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const between=(a:PointXZ,b:PointXZ,t:number):PointXZ=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]

// Every shortcut must clear the same solids as the actual walker. Prefer
// comfortable clearance except for the first step away from a wall.
function clear(a:PointXZ,b:PointXZ) {
  const steps=Math.max(1,Math.ceil(gap(a,b)/.065))
  let last=walkHeight(...a)
  for(let i=1;i<=steps;i++){
    const p=between(a,b,i/steps)
    if(!canStand(...p,Math.min(.34,.28+i*.005)))return false
    const height=walkHeight(...p)
    if(Math.abs(height-last)>.055)return false
    last=height
  }
  return true
}

// Use the actual trail network, not straight bearings across water. A little
// subdivision lets players rejoin midway without turning back to a landmark.
const nodes=new Map<string,Node>()
function node(at:PointXZ) {
  const key=at.join(',')
  const n=nodes.get(key)??{at,links:new Map<Node,number>()}
  nodes.set(key,n)
  return n
}
for(const path of paths){
  let previous=node(path[0]!)
  for(let k=1;k<path.length;k++){
    const a=path[k-1]!,b=path[k]!,count=Math.ceil(gap(a,b)/1.4)
    for(let i=1;i<=count;i++){
      const next=node(i===count?b:between(a,b,i/count))
      if(clear(previous.at,next.at)){
        const length=gap(previous.at,next.at)
        previous.links.set(next,length)
        next.links.set(previous,length)
      }
      previous=next
    }
  }
}

type Route={cost:number;next?:Node}
const cache=new Map<Node,Map<Node,Route>>()
function routesTo(target:Node){
  let routes=cache.get(target)
  if(routes)return routes
  routes=new Map([[target,{cost:0}]])
  const pending=new Set([target])
  while(pending.size){
    let nearest=target,best=Infinity
    for(const n of pending){
      const {cost}=routes.get(n)!
      if(cost<best){best=cost;nearest=n}
    }
    pending.delete(nearest)
    for(const [other,length] of nearest.links){
      if(best+length>=(routes.get(other)?.cost??Infinity))continue
      routes.set(other,{cost:best+length,next:nearest})
      pending.add(other)
    }
  }
  cache.set(target,routes)
  return routes
}

// Dijkstra's successor chain is shared with the live beacon. Never draw a
// direct line to a distant objective through the creek or through the fence.
export function guideRoute(pose:{x:number;z:number},target:PointXZ,firstOnly=false):PointXZ[]{
  const start:PointXZ=[pose.x,pose.z], end=nodes.get(target.join(','))
  if(!end || !canStand(...start) || !canStand(...target))return []
  if(gap(start,target)<=6 && clear(start,target))return [target]
  const routes=routesTo(end)
  let entry:Node|undefined,best=Infinity
  for(const [n,route] of routes){
    const d=gap(start,n.at)
    // Weight the short off-trail leg to keep the beacon on the actual path.
    if(d>10 || route.cost+d*1.6>=best || !clear(start,n.at))continue
    best=route.cost+d*1.6
    entry=n
  }
  if(!entry)return []
  let next=routes.get(entry)?.next
  while(next && gap(start,next.at)<=5.2 && clear(start,next.at)){
    entry=next
    next=routes.get(entry)?.next
  }
  const d=gap(start,entry.at)
  const route:PointXZ[]=[d>6 ? between(start,entry.at,5/d) : entry.at]
  if(firstOnly)return route
  if(d>6)route.push(entry.at)
  // All edges were validated at construction. Unreachable, cyclic or
  // truncated routes must never appear as a suggested shortcut on the map.
  for(let i=0;entry!==end && i<nodes.size;i++){
    const successor:Node|undefined=routes.get(entry)?.next
    if(!successor)return []
    route.push(successor.at)
    entry=successor
  }
  return entry===end ? route : []
}
export function nextGuideWaypoint(pose:{x:number;z:number},target:PointXZ):PointXZ|null{
  return guideRoute(pose,target,true)[0]??null
}
