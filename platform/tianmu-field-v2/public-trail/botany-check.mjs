import * as T from 'three'
import { replaceTeachingTree } from './botany.ts'
import assert from 'node:assert/strict'
const shapes=[
  ['tree',0,'whole-tree'],['tree',0,'mixed'],['branch',7,'litter'],['branch',0,'wood'],['branch',3,'joint'],
  ['ginkgo',0,'leaf'],['root',5,'basal-union'],['bamboo',0,'stand'],['bamboo',4,'shoot'],
]
const report=[]
for(const [kind,n,id] of shapes){
  const model=new T.Group(),detail=new T.Group()
  model.add(detail)
  assert(replaceTeachingTree(kind,n,model,id))
  assert.equal(detail.children.length,1)
  const prop=detail.children[0],g=prop.geometry,vertices=g.attributes.position.count
  for(const name of ['position','normal','color']){
    const a=g.attributes[name]
    assert.equal(a.count,vertices)
    assert(a.array.every(Number.isFinite),name+' not finite')
  }
  assert(g.index.array.every(i=>i<vertices))
  const triangles=g.index.count/3
  assert(triangles<30000)
  g.computeBoundingBox()
  const b=g.boundingBox.getSize(new T.Vector3())
  if(id==='basal-union')assert(g.boundingBox.containsPoint(model.userData.inspectAnchor))
  if(id==='whole-tree')assert(b.y>b.x&&b.y>b.z)
  if(id==='stand')assert(b.y>b.x)
  assert(prop.userData.privateGeometry&&prop.userData.privateMaterial)
  report.push({id,vertices,triangles,span:b.toArray().map(x=>Number(x.toFixed(2)))})
  prop.geometry.dispose();prop.material.dispose()
}
for(const [kind,n,id] of [['tree',4,'king'],['tree',4,'trunk-base'],['branch',7,'neighbour'],['sample',6,'seed'],['root',4,'rhizome']]){
  assert.equal(replaceTeachingTree(kind,n,new T.Group(),id),false)
}
console.log(JSON.stringify(report))
