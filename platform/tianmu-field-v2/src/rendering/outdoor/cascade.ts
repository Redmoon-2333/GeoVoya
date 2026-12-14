import * as T from 'three'
import type { OutdoorStage } from './index'
import { seeded } from './noise'

export interface CascadeStrip {
  /** Lip to plunge pool, in the parent group's coordinates. */
  path: T.Vector3[]
  width: number
  /** Indices of path points at which the flow meets a ledge or pool. */
  impacts: number[]
  speed?: number
}

// Model a narrow flow over rocks. Each cross section follows the path, with
// velocity set by the head above the last step. This lets short falls and
// streams use the same texture field and light as the main body of water.
export function createCascade(stage:OutdoorStage,strips:CascadeStrip[],seed=47) {
  const random=seeded(seed),group=new T.Group()
  const positions:number[]=[],flow:number[]=[],faces:number[]=[],jet:number[]=[],drops:number[]=[]
  const up=new T.Vector3(0,1,0)
  for(const strip of strips) {
    if(strip.path.length<2 || !(strip.width>0))throw new Error('A cascade needs a path and positive width.')
    const cross=new T.Vector3(1,0,0)
    const offset=positions.length/3,phase=random()*19,cols=6
    const entry=strip.speed??1.7
    let time=0,head=strip.path[0]!.y
    for(const [i,p] of strip.path.entries()) {
      const prev=strip.path[Math.max(0,i-1)]!,next=strip.path[Math.min(strip.path.length-1,i+1)]!
      const along=next.clone().sub(prev).normalize()
      if(Math.abs(along.y)<.995)cross.crossVectors(up,along).normalize()
      const speed=Math.sqrt(entry*entry+2*9.81*Math.max(0,head-p.y))
      time+=p.distanceTo(prev)/speed
      const impact=Math.max(0,...strip.impacts.map(k=>1-T.MathUtils.smoothstep(p.distanceTo(strip.path[k]!),.02,.43)))
      const span=strip.width*(1+impact*.28+.14*Math.sin(time*7+phase))
      for(let j=0;j<=cols;j++) {
        const s=j/cols
        const a=p.clone().addScaledVector(cross,(s-.5)*span)
        a.y+=.019*Math.sin(j*2.21+phase+time*9)
        positions.push(a.x,a.y,a.z)
        flow.push(phase+time,s,impact,speed)
        const n=offset+i*(cols+1)+j
        if(i&&j)faces.push(n-cols-2,n-1,n-cols-1,n-1,n,n-cols-1)
      }
      if(strip.impacts.includes(i)) {
        head=p.y
        const count=Math.ceil(58*span)
        for(let j=0;j<count;j++) {
          const a=p.clone().addScaledVector(cross,(random()-.5)*span)
          const velocity=along.clone().multiplyScalar(.37+.53*random()).addScaledVector(cross,(random()-.5)*1.55)
          const peak=(.56+1.4*random())*Math.min(1,speed*.31)
          drops.push(a.x,a.y,a.z)
          jet.push(velocity.x,peak,velocity.z,random())
        }
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('stream',new T.Float32BufferAttribute(flow,4))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,lights:true,
    uniforms:{...T.UniformsUtils.merge([T.UniformsLib.lights]),...stage.uniforms},
    vertexShader:/* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>
      attribute vec4 stream;
      varying vec4 flow;
      varying vec3 point;
      void main(){
        flow=stream;
        vec4 worldPosition=modelMatrix*vec4(position,1.);
        vec3 transformedNormal=normalize(normalMatrix*normal);
        point=worldPosition.xyz;
        #include <shadowmap_vertex>
        gl_Position=projectionMatrix*viewMatrix*worldPosition;
      }`,
    fragmentShader:/* glsl */ `
      #include <common>
      #include <packing>
      #include <shadowmap_pars_fragment>
      uniform sampler2D weather;
      uniform float elapsed,lightPower,cloud;
      uniform vec3 sunTint,skyTint,hazeTint;
      varying vec4 flow;
      varying vec3 point;
      void main(){
        float lit=1.;
        #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
          vec3 sc=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
          if(all(greaterThan(sc.xy,vec2(.0)))&&all(lessThan(sc.xy,vec2(1.))))
            lit=texture(directionalShadowMap[0],sc-vec3(0.,0.,.00053));
        #endif
        float t=(flow.x-elapsed)*.49;
        vec2 q=vec2(flow.y*.38+flow.x*.034,t);
        vec4 strands=texture2D(weather,q);
        vec4 broken=texture2D(weather,q*vec2(2.31,1.78)+strands.rg*.11);
        float rip=texture2D(weather,point.xz*vec2(.87,.32)+vec2(0.,t)).b;
        float white=smoothstep(.35,.77,strands.r*.54+broken.b*.46+.23*flow.z+.015*flow.w);
        float boundary=smoothstep(-.028,.19,min(flow.y,1.-flow.y)+.33*(broken.r-.5));
        vec3 light=skyTint*.33+hazeTint*.32+sunTint*lightPower*.105*lit;
        vec3 foam=mix(vec3(.052,.17,.156),light*(.62+.33*rip+.05*cloud),white);
        float alpha=boundary*(.28+.52*white+.14*flow.z);
        gl_FragColor=vec4(foam,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const stream=new T.Mesh(geometry,material)
  stream.receiveShadow=true
  stream.renderOrder=1
  group.add(stream)
  if(drops.length) {
    const particles=new T.BufferGeometry()
    particles.setAttribute('position',new T.Float32BufferAttribute(drops,3))
    particles.setAttribute('jet',new T.Float32BufferAttribute(jet,4))
    const spray=new T.Points(particles,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:stage.uniforms,
      vertexShader:/* glsl */ `
        attribute vec4 jet;
        uniform float elapsed;
        varying float visibility;
        void main(){
          float lifetime=max(.13,2.*jet.y/9.81);
          float t=fract(jet.w+elapsed/lifetime);
          float age=t*lifetime;
          vec3 p=position+jet.xyz*age-vec3(0.,4.905*age*age,0.);
          vec4 view=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp((27.+jet.w*15.)/max(1.,-view.z),1.,10.);
          visibility=.47*sin(t*3.14159)*(1.-smoothstep(13.,32.,-view.z));
        }`,
      fragmentShader:/* glsl */ `
        varying float visibility;
        uniform vec3 skyTint,sunTint;
        void main(){
          float a=visibility*(1.-smoothstep(.0,.47,distance(gl_PointCoord,vec2(.5))));
          gl_FragColor=vec4(skyTint*.55+sunTint*.39,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }))
    spray.renderOrder=2
    group.add(spray)
  }
  return group
}
