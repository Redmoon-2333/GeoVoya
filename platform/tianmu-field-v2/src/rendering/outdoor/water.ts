import * as T from 'three'
import { seeded } from './noise'
import { planarReflection } from './reflection'
import type { LightUniforms } from './lighting'

export interface WaterOptions {
  /** Plane in world space, with its unit normal facing out of the water. */
  plane: T.Plane
  /** Surface velocity along X/Z in metres per second. */
  flow?: [number,number]
  ripples?: number
  tint?: string
}

// A small periodic height field supplies smooth normals for two downstream wave trains.
function makeRipples() {
  const tau = Math.PI*2, side = 128
  const bytes = new Uint8Array(side * side * 4)
  const rand = seeded(7611)
  const waves = Array.from({length: 16}, (_,i) => ({
    u: Math.round(rand() * (i+4) - i/2 - 1), v: 2 + Math.round(rand() * i),
    phase: rand() * tau, amplitude: .87 / (2+i),
  }))
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    let a = 0, b = 0, c = 0
    for (const wave of waves) {
      const angle = tau * (x * wave.u + y * wave.v) / side + wave.phase
      const slope = Math.cos(angle) * wave.amplitude
      a += slope * wave.u
      b += slope * wave.v
      c += Math.sin(angle) * wave.amplitude
    }
    const n = 4 * (y*side+x)
    bytes[n] = 128 + 126 * Math.tanh(a * .55)
    bytes[n+1] = 128 + 126 * Math.tanh(b * .32)
    bytes[n+2] = 128 + 126 * Math.tanh(c * 1.29)
    bytes[n+3] = 255
  }
  const texture = new T.DataTexture(bytes, side, side)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipMapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}


export function createWater(renderer:T.WebGLRenderer, scene:T.Scene,camera:T.PerspectiveCamera,
  geometry:T.BufferGeometry,options:WaterOptions,shared:LightUniforms) {
  const plane=options.plane.clone().normalize()
  const n=plane.normal
  shared.surfacePlane.value.set(n.x,n.y,n.z,plane.constant)
  const waves=makeRipples()
  // World X/Z, start time, amplitude. A short ring buffer bounds the cost
  // even if a pointer, an animal or drops from an eave fire in quick succession.
  const events=Array.from({length:4},()=>new T.Vector4(0,0,-10,0))
  let cursor=0,elapsed=0
  const material=new T.ShaderMaterial({
    lights:true, transparent:true, depthWrite:true,
    defines:geometry.hasAttribute('shore')?{USE_SHORE:1}:{},
    uniforms:{
      ...T.UniformsUtils.merge([T.UniformsLib.lights]), ...shared,
      impacts:{value:events}, waves:{value:waves}, time:{value:0}, current:{value:new T.Vector2(...(options.flow ?? [0,.33]))},
      amplitude:{value:options.ripples??1}, riverTone:{value:new T.Color(options.tint ?? '#186659')},
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>
      #ifdef USE_SHORE
        attribute vec2 shore;
      #endif
      varying vec2 shoreline;
      varying vec3 river;
      varying vec4 projected;
      uniform mat4 projector;
      void main() {
        #ifdef USE_SHORE
          shoreline=shore;
        #else
          shoreline=vec2(.92,0.);
        #endif
        vec4 worldPosition=modelMatrix*vec4(position,1.);
        river = worldPosition.xyz;
        projected = projector*worldPosition;
        vec3 transformedNormal=normalize(normalMatrix*normal);
        #include <shadowmap_vertex>
        gl_Position=projectionMatrix*viewMatrix*worldPosition;
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <shadowmap_pars_fragment>
      varying vec2 shoreline;
      varying vec3 river;
      varying vec4 projected;
      uniform float time, amplitude, lightPower, wetness, hazeAmount, cloud;
      uniform vec4 impacts[4];
      uniform vec3 hazeTint;
      uniform vec2 current;
      uniform vec3 sunDir, sunTint, skyTint, horizonTint, riverTone;
      uniform vec4 surfacePlane;
      uniform sampler2D waves, mirror;
      uniform bool reflectedScene;
      // The wave front travels in metres. Use its radial derivative for
      // reflection distortion, with a soft, decaying capillary wake.
      vec3 ring(vec2 radius,float age,float strength) {
        float d=length(radius);
        float delta=d-1.09*age;
        if(delta>.16||delta<-.36)return vec3(0.);
        float envelope=(1.-smoothstep(.0,.31,abs(delta+.075)))
          *smoothstep(.0,.14,age)*(1.-smoothstep(.28,2.06,age))*strength;
        float rise=cos(delta*43.)*envelope;
        return vec3(radius/max(.001,d)*rise*.093,max(0.,rise)*.115);
      }
      vec3 drip(vec2 p){
        // Each cell gets a different impact time and centre. Keep the wave
        // inside its cell by the time it reaches the perimeter.
        vec2 id=floor(p);
        vec3 h=fract(id.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        vec3 rnd=fract((h.xxy+h.yzz)*h.zyx);
        vec2 radial=fract(p)-(.27+.46*rnd.xy);
        float age=fract(.31*time+rnd.z);
        float phase=length(radial)-age*.66;
        float power=smoothstep(.0,.044,age)*(1.-smoothstep(.09,.36,age))*
            (1.-smoothstep(.015,.074,abs(phase+.021)));
        float ripple=power*cos(phase*143.);
        return vec3(radial/max(.001,length(radial))*ripple*.069,max(0.,ripple)*.085);
      }
      void main(){
        vec2 w=river.xz;
        vec2 flow=w-current*time;
        vec3 a=texture2D(waves,mat2(.18,.067,-.073,.19)*flow+time*vec2(.012,.017)).rgb-.5;
        vec3 b=texture2D(waves,mat2(.34,-.21,.17,.43)*flow+a.xy*.058+time*vec2(.012,-.041)).rgb-.5;
        vec3 c=texture2D(waves,vec2(.93,1.47)*flow+b.xy*.088+vec2(.03,.013)*time).rgb-.5;
        float depth=smoothstep(.0,.54,shoreline.x);
        float rapids=shoreline.y;
        float farField=smoothstep(5.,26.,distance(river,cameraPosition));
        vec2 tilt=(a.xy*.065 + b.xy*.049 + c.xy*.030)*(1.+rapids*.88)*amplitude;
        tilt *= 1.-.62*farField;
        vec3 rings=vec3(0.);
        for(int i=0;i<4;i++) {
          float age=time-impacts[i].z;
          if(age>=0. && age<2.06)
            rings+=ring(w-impacts[i].xy-age*current,age,impacts[i].w);
        }
        float rain=smoothstep(.6,.98,wetness)*smoothstep(.57,.88,cloud);
        if(rain>.01 && farField<.85) rings+=drip(w*.616)*rain*(1.-farField);
        tilt+=rings.xy;
        vec3 N=normalize(surfacePlane.xyz+vec3(tilt.x,0.,tilt.y));
        vec3 V=normalize(cameraPosition-river);
        vec3 R=reflect(-V,N);
        float nv=clamp(dot(N,V),0.,1.);
        float fresnel=.035+.965*pow(1.-nv,4.);
        float alignment=max(0.,dot(R,sunDir));
        float sunlight=1.;
        #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
          vec3 sc=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;
          if(all(greaterThan(sc.xy,vec2(.0)))&&all(lessThan(sc.xy,vec2(1.))))
            sunlight=texture(directionalShadowMap[0],sc-vec3(0.,0.,.00043));
        #endif
        float sky=smoothstep(.02,.8,R.y);
        vec3 reflection=mix(horizonTint,skyTint,sky) * (.092+.31*sky+.052*a.x);
        if(reflectedScene && projected.w>.001) {
          vec2 base=projected.xy/projected.w*.5+.5;
          vec2 offset=(mat3(viewMatrix)*vec3(tilt.x,0.,tilt.y)).xy;
          vec2 uv=base+offset*.155 + vec2(tilt.y,tilt.x)*.092;
          vec2 edge=smoothstep(vec2(.0),vec2(.032),min(base,1.-base));
          vec3 objectColor=texture2D(mirror,clamp(uv,.002,.998)).rgb;
          float veil = (1.-exp(-.115*hazeAmount))*(.48+.38*farField+.14*(1.-sky));
          reflection=mix(reflection,mix(objectColor,hazeTint*.48,veil),edge.x*edge.y);
        }
        // Absorption increases with optical path length, leaving the true
        // submerged stones visible through a thin sheet near the bank.
        vec3 bed=mix(vec3(.056,.13,.076),riverTone,depth);
        float key=sunlight*lightPower/6.;
        bed*=(.46+.49*key+.25*a.z+.09*b.z);
        float sparkle=smoothstep(.58,.91,b.y+.84*c.x+.39*a.y)*smoothstep(-.25,.19,c.z);
        sparkle*=amplitude*(1.-farField);
        float glint=pow(alignment,184.)*.42+pow(alignment,770.)*2.6;
        vec3 water=mix(bed,reflection,min(.94,.24+.64*fresnel+.18*(1.-nv)));
        water += sunTint*(glint+sparkle*(.22+.46*fresnel))*key;
        water += rings.z*(skyTint*.55+key*sunTint);
        float rim=1.-smoothstep(.015,.17,shoreline.x+.062*b.z);
        float crest=smoothstep(.24,.51,b.z+.68*c.z);
        float foam=(.58*rapids+.20*rim)*(.033+crest*(.38+smoothstep(.13,.41,a.z+.19*b.z)*.52));
        water=mix(water,vec3(.63,.76,.70)*(.69+.47*key),foam);
        float coverage=clamp(.22+.39*depth+.36*sqrt(fresnel)+foam+sparkle*.24,.0,.985);
        gl_FragColor=vec4(water,coverage);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geometry,material)
  mesh.receiveShadow=true
  mesh.renderOrder=-1
  const reflection=planarReflection(renderer,scene,camera,mesh,plane)
  Object.assign(material.uniforms,reflection.uniforms)
  return {
    mesh,material,reflection,
    update(dt:number) {
      elapsed+=dt
      material.uniforms.time!.value=elapsed
    },
    ripple(point:T.Vector3,strength:number) {
      events[cursor]!.set(point.x,point.z,elapsed,T.MathUtils.clamp(strength,0,2))
      cursor=(cursor+1)%events.length
    },
    dispose() {mesh.removeFromParent();reflection.dispose();material.dispose();waves.dispose()},
  }
}
export type WaterSurface=ReturnType<typeof createWater>
