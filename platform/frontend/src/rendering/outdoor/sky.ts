import * as T from 'three'
import { seeded } from './noise'
import type { LightUniforms } from './lighting'

export function createSky(shared: LightUniforms) {
  const material = new T.ShaderMaterial({
    uniforms: shared, side: T.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 dir;
      void main() {
        dir = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 dir;
      uniform vec3 sunDir, sunTint, skyTint, horizonTint;
      uniform float cloud, windClock;
      uniform sampler2D weather;
      void main() {
        vec3 d = normalize(dir);
        float up = max(0.,d.y);
        float sun = max(0., dot(d, sunDir));
        float horizon = exp(-4.35*up);
        vec3 sky = mix(skyTint * .86, horizonTint * 1.34, horizon);
        sky += skyTint * (.22+.35*pow(sun,3.)) * (1.-horizon);
        vec2 uv = d.xz / max(.045,up+.12) * vec2(.078,.14);
        uv.x += windClock * .00072;
        vec3 field = texture2D(weather, uv).rgb;
        float fine = texture2D(weather, uv*3.9+field.r*.04).r;
        float clump = .56*field.b + .28*field.r + .16*fine;
        float vapor = smoothstep(.68-cloud*.34, .78-cloud*.30, clump) * smoothstep(.0,.18,up);
        vec3 clouds = mix(skyTint, horizonTint, .6) * (1.34 + fine*.68);
        float corona = pow(sun,49.);
        clouds += sunTint * (1.0-vapor)*corona*2.2;
        sky = mix(sky, clouds, vapor*.89);
        float disk = 9. * smoothstep(.99980,.99991,sun);
        float halo = .28*pow(sun,6.) + 1.05*corona + 1.77*pow(sun,650.);
        sky += sunTint * (halo + disk) * (1.-.7*vapor) * (1.-.72*cloud);
        gl_FragColor = vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(1,32,16),material)
  dome.frustumCulled = false
  dome.renderOrder = 5
  return dome
}

export function motes(shared: LightUniforms, bounds: T.Box3) {
  const rng = seeded(87112)
  const geo = new T.BufferGeometry()
  const size = bounds.getSize(new T.Vector3())
  const count = Math.min(3900,Math.ceil(size.x*size.z*.79))
  const p = [], phase = []
  for (let i = 0; i < count; i++) {
    p.push(bounds.min.x+rng()*size.x, shared.groundBase.value+rng()*Math.min(9,size.y), bounds.min.z+rng()*size.z)
    phase.push(rng()*6.28)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('phase', new T.Float32BufferAttribute(phase, 1))
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: shared,
    vertexShader: `
      uniform float windClock, cloud;
      uniform vec3 sunDir;
      attribute float phase;
      varying float intensity;
      void main() {
        vec3 p = position;
        float a = phase + windClock*.53;
        p += vec3(sin(a*.7+p.y), cos(a)*.46, sin(a*.72+p.x)*.38);
        vec4 eye = modelViewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*eye;
        gl_PointSize = clamp((16.+8.*sin(phase)) / max(1.,-eye.z), 1., 7.);
        intensity = (.23+.7*pow(abs(cos(a)),5.0)) * smoothstep(.8,2.2,-eye.z) * (1.-smoothstep(6.,17.,-eye.z));
        intensity *= (.6+.65*max(0.,dot(normalize(p-cameraPosition),sunDir))) * (1.-.93*cloud);
      }`,
    fragmentShader: `
      uniform vec3 sunTint;
      varying float intensity;
      void main() {
        float r = distance(gl_PointCoord,vec2(.5));
        gl_FragColor = vec4(sunTint*1.4,(1.-smoothstep(.08,.5,r))*intensity);
      }`,
  })
  const dots = new T.Points(geo,material)
  dots.renderOrder = 8
  return dots
}

/** Optional high leaf shadows. The plane follows the light vector so the patch
 * covers exactly the requested clearing at every solar elevation. */
export function upperCanopy(bounds:T.Box3) {
  const rng = seeded(6827)
  const mask = document.createElement('canvas')
  mask.width = mask.height = 1024
  const ctx = mask.getContext('2d')!
  ctx.fillStyle = '#fff'
  for (let i = 0; i < 118; i++) {
    const x = rng()*1024, y = rng()*1024
    const radius = 23+rng()*68
    for (let k = 0; k < 65; k++) {
      const a = rng()*6.283, dist = radius * Math.sqrt(rng())
      ctx.beginPath()
      ctx.ellipse(x+Math.cos(a)*dist,y+Math.sin(a)*dist,4+rng()*13,1.5+rng()*7,a,0,Math.PI*2)
      ctx.fill()
    }
  }
  const map = new T.CanvasTexture(mask)
  const mat = new T.MeshBasicMaterial({map,alphaTest:.47,colorWrite:false,depthWrite:false,side:T.DoubleSide})
  const size = bounds.getSize(new T.Vector3())
  const proxy = new T.Mesh(new T.PlaneGeometry(size.x*1.24, size.z*1.16), mat)
  proxy.name='Upper canopy • shadow proxy'
  proxy.rotation.x = -Math.PI/2
  proxy.castShadow = true
  return proxy
}
