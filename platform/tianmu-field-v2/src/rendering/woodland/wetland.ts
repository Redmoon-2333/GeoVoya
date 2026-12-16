import * as T from 'three'
import type { Props } from './batches'
import { random, Sculpture } from './sculpture'
import type { OutdoorStage } from '../outdoor'

const tau = Math.PI * 2
const v = (x:number, y:number, z:number) => new T.Vector3(x,y,z)

/** A single split blade. Polar UVs on the flat part place the vein axes
 * through the leaf's actual petiole, even on a folded or rolled rim. */
export function lilyPad(seed:number, reduced=false){
  const leaf=new Sculpture(),rand=random(seed),phase=tau*rand()
  const centre=leaf.vertex(v(0,-.005,0),new T.Color('#586922'),0,3)
  const segments=reduced?24:62
  const rows=reduced?[.79,1]:[.18,.52,.79,.941,.984,1]
  const base=new T.Color(seed%2?'#356637':'#44552c')
  const top=new T.Color(seed%2?'#89a647':'#94a14a')
  for(const [ring,f] of rows.entries()){
    for(let j=0;j<=segments;j++){
      const a=tau*(.978-.023*(1-f))*j/segments
      const r=f*(.17+.006*Math.sin(a*3+phase)+.003*Math.cos(a*8+2*phase))
      const curl=Math.sin(4*a+phase)*.0068+Math.sin(9*a)*.0031
      const lip=-.004*(1-f)+f*f*(.007+curl)+Math.pow(f,12)*(.004+.003*Math.cos(a*15))
      const point=v(Math.sin(a)*r,lip,Math.cos(a)*r*(1.04-.08*Math.cos(a)))
      const c=base.clone().lerp(top,.24+.73*f).multiplyScalar(.92+.091*Math.cos(a*5))
      if(f>.99)c.lerp(new T.Color('#866333'),.29+.23*Math.sin(a*12))
      const n=leaf.vertex(point,c,f*Math.sin(a),3+f*Math.cos(a))
      if(j){
        if(!ring)leaf.face(centre,n-1,n)
        else leaf.quad(n-segments-2,n-1,n,n-segments-1)
      }
    }
  }
  const g=leaf.bake()
  g.name='睡莲 · 卷缘浮叶'
  g.userData.noShadow=true
  return g
}

export function lilyBlossom(reduced=false){
  const flower=new Sculpture()
  const base=v(0,.006,0)
  flower.tube([v(0,-.032,0),base,v(0,.045,0)],[.008,.016,.014],'#737c36',8)
  for(let i=0;i<25;i++){
    if(reduced && i%3===1)continue
    const a=i*2.39996,axis=v(Math.sin(a),0,Math.cos(a)),side=v(axis.z,0,-axis.x)
    const f=i/24,length=(.117-.075*f)*(.92+.08*Math.cos(i))
    const height=.025+.072*Math.pow(f,.91)+.007*Math.sin(i)
    const body=new T.Color(i<5?'#ac426d':i<14?'#ef82ab':'#fca0a6')
    const rim=new T.Color(i<5?'#f790b1':i<15?'#ffbdc7':'#fff6f4')
    const rows=reduced?4:8,columns=reduced?2:4
    for(let j=0;j<=rows;j++){
      const t=j/rows,spread=Math.sin(t*Math.PI)**.84
      const spine=base.clone().addScaledVector(axis,length*(t*.81+.19*t*t))
      spine.y+=height*(t**1.39+Math.sin(t*Math.PI)*.25)
      const w=.0003+(.028-.012*f)*spread
      for(let k=0;k<=columns;k++){
        const offset=k*2/columns-1
        const p=spine.clone().addScaledVector(side,w*offset)
        p.y+=offset*offset*.39*w+.052*w*offset
        const c=body.clone().lerp(rim,Math.sqrt(t)).multiplyScalar(.67+.42*t+.12*offset*offset)
        const n=flower.vertex(p,c,offset,t+.12)
        if(j&&k)flower.quad(n-columns-2,n-columns-1,n,n-1)
      }
    }
  }
  for(let j=0;j<(reduced?9:29);j++){
    const a=j*2.39996,dir=v(Math.cos(a),0,Math.sin(a))
    const r=.018*Math.sqrt((1+j)/(reduced?9:29))
    const mid=v(0,.045,0).addScaledVector(dir,r*.63)
    const tip=mid.clone().addScaledVector(dir,r*.47)
    tip.y+=.021+.007*Math.sin(a*3)
    flower.tube([mid,tip],[.0016,.002],'#e99735',4)
    if(!reduced)flower.tube([tip,tip.clone().add(v(0,.006,0))],[.0023,.0017],'#ffd65e',5)
  }
  const g=flower.bake()
  g.name='睡莲 · 复瓣花冠'
  return g
}

function floatingLeaves(stage:OutdoorStage){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.69})
  m.name='睡莲 · 蜡质叶面'
  m.onBeforeCompile=shader=>{
    shader.uniforms.breeze=stage.uniforms.windClock
    shader.vertexShader='uniform float breeze; varying vec2 plantUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      plantUV=uv;
      vec2 centre=(modelMatrix*instanceMatrix)[3].xz;
      float phase=dot(centre,vec2(.82,1.31))+breeze*.94;
      transformed.y+=.0025*sin(phase)+.018*cos(phase)*position.x;
      transformed.x+=.0023*cos(phase*.71);
      `)
    shader.fragmentShader='varying vec2 plantUV;\n'+shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(plantUV.y>1.6){
        vec2 pad=plantUV-vec2(0.,3.);
        float r=length(pad);
        float angle=atan(pad.y,pad.x+.00001);
        float ribs=abs(fract(2.86*angle+.05*sin(7.0*r+angle))-.5);
        float split=abs(fract(19.*r+2.9*ribs)-.5);
        float soft=min(.49,1.5*fwidth(r));
        float vein=(1.-smoothstep(.008,.035+soft,ribs))*(1.-smoothstep(.73,.995,r));
        float fine=(1.-smoothstep(.012,.066+soft,split))*(1.-smoothstep(.03,.083,soft));
        float spot=texture2D(weather,pad*.31+surfacePoint.xz*.19).r;
        diffuseColor.rgb*=.72+.49*spot+.14*fine+.19*vein;
        diffuseColor.rgb+=vec3(.04,.049,.011)*vein;
        roughnessFactor=clamp(.53-.22*spot+.16*vein-.19*wetness,.22,.76);
      }else if(plantUV.y>.1){
        diffuseColor.rgb*=.965+.053*sin(plantUV.x*22.0+plantUV.y*1.8);
      }
      `)
  }
  return stage.surfaces.apply(m,'leaves')
}

/** Each bloom emerges from the water on its own stalk beside a floating
 * pad. Depth is in metres, positive below the waterline. */
export function lilyBeds(props:Props,stage:OutdoorStage,centres:readonly (readonly [number,number])[],
  water:(x:number,z:number)=>number,depth:(x:number,z:number)=>number,seed=1596) {
  const rnd=random(seed), material=floatingLeaves(stage)
  const leaves=[seed,seed+1].map(k=>props.detail(lilyPad(k),{radius:5,distant:lilyPad(k,true)}))
  const petals=props.detail(lilyBlossom(),{radius:6,distant:lilyBlossom(true)})
  for(const [x,z] of centres){
    for(let j=0;j<18;j++){
      const r=.39*Math.sqrt(j),a=j*2.399+.21*rnd(),s=.66+.69*rnd()
      const u=x+r*Math.cos(a),w=z+r*Math.sin(a)*.58
      const p=v(u,water(u,w)+.011+rnd()*.007,w)
      if(depth(u,w)<.11)continue
      const orientation=new T.Euler(0,tau*rnd(),0)
      props.add(leaves[j%2]!,material,p,[s,s,s],j%2?'#cee4b4':'#f1e9be',orientation)
      if(j===3||j===7||j===13){
        const stem=p.clone().add(v(0,0,.171*s).applyEuler(orientation))
        if(depth(stem.x,stem.z)<.08)continue
        stem.y=water(stem.x,stem.z)+.009
        const height=s*(j===3?.91:j===7?1.16:.76)
        props.add(petals,material,stem,[s,height,s],j===7?'#ffeddb':'#ffffff',orientation)
      }
    }
  }
}
