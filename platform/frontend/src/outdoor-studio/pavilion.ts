import * as T from 'three'
import { Sculpture } from '../rendering/woodland/trees'
import { joinery, lanternBounce, type MapLibrary } from '../rendering/woodland/palette'
import type { Props } from '../rendering/woodland/batches'
import type { OutdoorStage } from '../rendering/outdoor'

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const step=Math.PI/3
const edge=(i:number,r:number,y:number) => v(-2.32+r*Math.sin((i-.5)*step),y,-4.4+r*Math.cos((i-.5)*step))
const side=(i:number,u:number,r:number,y:number) => edge(i,r,y).lerp(edge(i+1,r,y),u)

// Laid in courses from the crown. Ribs follow the eave curve instead of
// radiating along a straight cone. Separate ridge caps catch a glancing sun.
function tiledRoof() {
  const roof=new Sculpture()
  const clay=new T.Color('#37494c'),rim=new T.Color('#5d706e')
  const panel=(i:number,u:number,t:number,dy=0) => {
    const lip=Math.pow(Math.abs(u*2-1),2.6)
    const y=3.39+1.84*Math.max(0,1-t)**2.3+.41*lip*t**3.7+dy
    return side(i,u,.09+3.04*t,y)
  }
  const rows=17, cols=23
  for(let i=0;i<6;i++){
    for(let j=0;j<=rows;j++) {
      const t=j/rows
      for(let k=0;k<=cols;k++){
        const u=k/cols
        const p=panel(i,u,t)
        const color=clay.clone().lerp(rim,.16+.16*Math.sin(j*2.3+u*.3))
        const n=roof.vertex(p,color,u*1.8,t*2.65)
        if(j&&k)roof.quad(n-cols-2,n-1,n,n-cols-1)
        if(j===rows&&k) {
          const a=panel(i,(k-1)/cols,t)
          roof.surface(a,p,p.clone().add(v(0,-.12,0)),a.clone().add(v(0,-.12,0)),rim)
          roof.surface(a.clone().add(v(0,-.12,0)),p.clone().add(v(0,-.12,0)),
            panel(i,u,.94,-.16),panel(i,(k-1)/cols,.94,-.16),clay)
        }
      }
    }
    for(let k=0;k<cols;k++) {
      const ridge=k===0
      const path=Array.from({length:rows+1},(_,j)=>panel(i,k/cols,.035+.97*j/rows,ridge?.053:.012))
      if(ridge)path.push(panel(i,0,1.051,.105),panel(i,0,1.077,.216))
      const radii=path.map((_,j)=>ridge?.089:.009+.024*j/rows)
      roof.tube(path,radii,ridge?'#5a6e67':'#455857',ridge?10:6)
      if(!ridge) {
        const p=path[rows]!
        roof.tube([p.clone().add(v(0,-.077,0)),p.clone().add(v(0,-.032,0))],[.039,.049],'#798781',7)
      }
    }
  }
  return roof.bake()
}

export function pavilion(stage:OutdoorStage, group:T.Group, props:Props, maps:MapLibrary) {
  const {wood,slate}=joinery(maps.map)
  stage.surfaces.apply(slate,'tile')
  const timber='#875637',chestnut='#683e2d',trim='#ad7245'
  const brass=new T.MeshStandardMaterial({color:'#d7a259',metalness:.58,roughness:.39})
  const granite=new T.MeshStandardMaterial({roughness:.76})
  maps.map('cedar-study/slate.jpg',granite)
  maps.map('cedar-study/slate-n.jpg',granite,true)
  stage.surfaces.apply(granite,'rock')
  const frame=new T.CylinderGeometry(.5,.5,1,6)
  frame.rotateY(Math.PI/6)
  const slab=(y:number,size:number,h:number,mat:T.Material,c:string)=>
    props.add(frame,mat,edge(0,0,y),[size,h,size],c)
  slab(.38,5.04,.38,granite,'#94938b')
  slab(.602,5.26,.085,granite,'#d4d1be')
  slab(.69,5.02,.118,wood,chestnut)
  slab(.775,5.18,.061,wood,trim)

  const centres:T.Vector3[]=[]
  const paper=new T.MeshStandardMaterial({color:'#f28b37',roughness:.83,emissive:'#ff982f',emissiveIntensity:1.38})
  paper.onBeforeCompile=shader=>{
    shader.uniforms.lampPower=stage.uniforms.lampPower
    shader.vertexShader='varying float vPaper;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPaper=uv.y;')
    shader.fragmentShader='uniform float lampPower; varying float vPaper;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float glow = 1.-smoothstep(.0,.52,abs(vPaper-.5));
      float rib = smoothstep(.65,.92,cos(vPaper*75.40));
      totalEmissiveRadiance*=lampPower*(.47+.84*glow-.31*rib);
      diffuseColor.rgb*=.9-.4*rib;`)
  }
  const lantern=new T.LatheGeometry(Array.from({length:25},(_,i)=>{
    const t=i/24
    return new T.Vector2(.073+.085*Math.sin(t*Math.PI)**.52+.009*(i%2),.42*(t-.5))
  }),18)
  for(let i=0;i<6;i++) {
    const rotate=new T.Euler(0,step*(i-.5),0)
    props.add(props.tube,granite,edge(i,2.14,-.36),[.46,1.42,.46],'#bab8ad')
    props.add(props.tube,granite,edge(i,2.12,.907),[.35,.224,.35],'#cac6ba')
    props.add(props.tube,wood,edge(i,2.12,2.203),[.188,2.41,.188],chestnut)
    for(const y of [1.055,1.137,2.87,3.012])
      props.add(props.tube,brass,edge(i,2.12,y),[.212,.027,.212],'#e9c992')
    const span=(r:number,y:number,w:number,h:number,color:string) =>
      props.add(props.box,wood,side(i,.5,r,y),[r+.046,h,w],color,new T.Euler(0,i*step,0))
    span(2.135,3.006,.19,.143,timber)
    span(2.135,3.214,.18,.093,trim)
    for(let j=0;j<=12;j++){
      const p=side(i,.09+j*.067,2.14,3.12)
      props.add(props.box,wood,p,[.061,.138,.082],j%2?trim:chestnut,rotate)
    }
    for(const s of [-1,1]) {
      props.beam(edge(i,2.12,2.56),side(i,s>0?.24:-.24,2.12,3.02),.068,.095,wood,trim)
      const a=edge(i,2.16,3.063).add(v(s*.27,0,0).applyEuler(rotate))
      const b=edge(i,2.52,3.368).add(v(s*.27,0,0).applyEuler(rotate))
      props.beam(a,b,.092,.123,wood,timber)
    }
    for(let j=0;j<3;j++)
      props.add(props.box,wood,edge(i,2.13+j*.114,3.09+j*.114),[.37+j*.21,.112,.44],j===1?trim:chestnut,rotate)
    props.beam(edge(i,2.06,3.245),edge(i,3.07,3.666),.155,.172,wood,chestnut)
    props.beam(edge(i,2.16,3.32),edge(i,.05,4.95),.114,.132,wood,timber)
    for(let k=1;k<15;k++) {
      const u=k/15
      const curl=.41*Math.pow(Math.abs(u*2-1),2.6)
      props.beam(side(i,u,1.99,3.35),side(i,u,3.06,3.26+curl),.068,.077,wood,k%2?timber:trim)
    }
    if(i!==1) {
      span(2.12,1.29,.395,.093,timber)
      span(2.34,1.618,.098,.088,trim)
      span(2.27,1.398,.075,.068,chestnut)
      for(let j=1;j<11;j++)
        props.beam(side(i,j/11,2.27,1.398),side(i,j/11,2.34,1.65),.042,.04,wood,timber)
      for(const t of [.23,.77])
        props.beam(side(i,t,2.1,.8),side(i,t,2.1,1.27),.10,.11,wood,chestnut)
    }
    const light=edge(i,2.66,2.871)
    centres.push(light)
    props.beam(edge(i,2.66,3.58),light,.014,.014,brass,'#ffffff',true)
    props.add(lantern,paper,light,[1,1,1],'#fff7e3')
    for(const d of [-.21,.21])
      props.add(props.tube,brass,light.clone().add(v(0,d,0)),[.21,.044,.21],'#87441e')
    props.add(props.tube,wood,light.clone().add(v(0,-.322,0)),[.036,.186,.036],'#a83016')
    props.add(props.ball,brass,edge(i,3.38,3.99),[.091,.115,.091],'#fff9bf')
  }
  const cap=new T.Mesh(tiledRoof(),slate)
  cap.castShadow=cap.receiveShadow=true
  group.add(cap)
  for(const [y,s,h] of [[5.16,.62,.196],[5.34,.389,.16],[5.55,.253,.34],[5.74,.115,.23]])
    props.add(props.ball,brass,edge(0,0,y!),[s!,h!,s!],'#ffe2a5')
  // Short, stepped timber approach on the open side.
  for(let j=0;j<31;j++) {
    const r=2.31+j*.234, dir=new T.Euler(0,Math.PI/3,0)
    const p=edge(1.5,r,.752-.022*j)
    props.add(props.box,wood,p,[1.49,.128,.226],j%3?timber:trim,dir)
    if(j%5!==0)continue
    for(const s of [-1,1]){
      const a=p.clone().add(v(s*.625,0,0).applyEuler(dir))
      props.beam(a.clone().add(v(0,-1.52,0)),a.clone().add(v(0,.58,0)),.115,.115,wood,chestnut,true)
      props.add(props.ball,brass,a.clone().add(v(0,.60,0)),[.135,.095,.135],'#ffffff')
      if(j!==30){
        const b=a.clone().add(v(0,-.11,1.17).applyEuler(dir))
        for(const h of [-.13,.458])
          props.beam(a.clone().add(v(0,h,0)),b.clone().add(v(0,h,0)),.084,.091,wood,timber)
      }
    }
  }
  lanternBounce(wood,stage,centres)
  stage.surfaces.apply(wood,'timber')
}
