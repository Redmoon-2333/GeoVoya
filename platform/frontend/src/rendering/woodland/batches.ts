import * as T from 'three'
import type { Pt } from './trees'

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
export class Props{
  private batches=new Map<T.BufferGeometry,Map<T.Material,Map<string,Array<{matrix:T.Matrix4;tint:T.Color}>>>>()
  private obj=new T.Object3D()
  readonly box=new T.BoxGeometry(1,1,1)
  readonly tube=new T.CylinderGeometry(.50,.50,1,12)
  readonly cone=new T.ConeGeometry(.5,1,16)
  readonly ball=new T.SphereGeometry(.5,12,8)
  readonly stone=new T.IcosahedronGeometry(.51,1)
  constructor(private group:T.Group){}
  add(g:T.BufferGeometry,m:T.Material,p:T.Vector3,scale:Pt,tint:string|T.Color,orientation?:T.Quaternion|T.Euler){
    this.obj.position.copy(p);this.obj.scale.set(...scale);this.obj.quaternion.identity()
    if(orientation instanceof T.Quaternion)this.obj.quaternion.copy(orientation)
    if(orientation instanceof T.Euler)this.obj.rotation.copy(orientation)
    this.obj.updateMatrix()
    let materials=this.batches.get(g);if(!materials){materials=new Map();this.batches.set(g,materials)}
    let regions=materials.get(m);if(!regions){regions=new Map();materials.set(m,regions)}
    const size=g.userData.sector as number|undefined
    const key=size?Math.floor(p.x/size)+','+Math.floor(p.z/size):''
    let batch=regions.get(key);if(!batch){batch=[];regions.set(key,batch)}
    batch.push({matrix:this.obj.matrix.clone(),tint:new T.Color(tint)})
  }
  beam(a:T.Vector3,b:T.Vector3,width:number,thick:number,mat:T.Material,color:string,round=false){
    const direction=b.clone().sub(a),len=direction.length()
    this.add(round?this.tube:this.box,mat,a.clone().lerp(b,.5),[width,len,thick],color,new T.Quaternion().setFromUnitVectors(v(0,1,0),direction.normalize()))
  }
  finish(){
    for(const [g,materials] of this.batches)for(const [m,regions] of materials)for(const items of regions.values()){
      const mesh=new T.InstancedMesh(g,m,items.length)
      items.forEach(({matrix,tint},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint)})
      mesh.castShadow=!g.userData.noShadow&&items.length<280;mesh.receiveShadow=true;this.group.add(mesh)
    }
    this.batches.clear()
  }
}
