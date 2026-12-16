import * as T from 'three'

// The print is carried in the player's hand, within the same render as the ridge.
// Position in camera space lets the student sight past its edges when comparing.
export function createTrailPhoto(camera:T.PerspectiveCamera, invalidate:()=>void) {
  const print=new T.Group()
  const paper=new T.Mesh(new T.BoxGeometry(.247,.187,.004),new T.MeshBasicMaterial({color:'#ede2c7',toneMapped:false}))
  const mat=new T.MeshBasicMaterial({color:'#f7f2e4',toneMapped:false})
  const image=new T.Mesh(new T.PlaneGeometry(.227,.155),mat)
  image.position.set(0,.004,.003)
  print.add(paper,image);camera.add(print);print.visible=false;print.scale.setScalar(.68)
  const corners=[[-.124,-.094],[.124,-.094],[-.124,.094],[.124,.094]] as const
  const pos=new T.Vector3()
  let bounds={x0:0,x1:0,y0:0,y1:0}
  let raised=false,blend=0,requested=false,disposed=false
  function equip(on:boolean){
    raised=on
    if(on && !requested){
      requested=true
      new T.TextureLoader().load(import.meta.env.BASE_URL+'art/king-2010.webp',map=>{
        if(disposed){map.dispose();return}
        map.colorSpace=T.SRGBColorSpace;image.scale.x=(.155/.227)*(map.image.width/map.image.height);mat.map=map;mat.needsUpdate=true;invalidate()
      },undefined,()=>{requested=false})
    }
    invalidate()
  }
  function update(dt:number){
    if(!raised && blend===0)return
    const target=Number(raised)
    blend=T.MathUtils.damp(blend,target,9,dt)
    if(Math.abs(blend-target)<.006)blend=target
    print.visible=blend>0
    print.rotation.set(-.1-(1-blend)*.65,.10,-.07)
    const half=.54*Math.tan(camera.fov*Math.PI/360)
    print.position.set(-half*camera.aspect*.75,-.43+blend*.387,-.54)
    print.updateWorldMatrix(true,false)
    bounds={x0:1,x1:0,y0:1,y1:0}
    for(const [x,y] of corners){
      pos.set(x,y,.003).applyMatrix4(print.matrixWorld).project(camera)
      const px=(1+pos.x)/2,py=(1-pos.y)/2
      bounds.x0=Math.min(bounds.x0,px);bounds.x1=Math.max(bounds.x1,px)
      bounds.y0=Math.min(bounds.y0,py);bounds.y1=Math.max(bounds.y1,py)
    }
    if(blend!==target)invalidate()
  }
  return {equip,update,print,covers(x:number,y:number){return print.visible&&x>bounds.x0&&x<bounds.x1&&y>bounds.y0&&y<bounds.y1},
    dispose(){disposed=true;camera.remove(print);paper.geometry.dispose();paper.material.dispose();image.geometry.dispose();mat.map?.dispose();mat.dispose()}}
}
