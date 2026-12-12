import * as T from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { random } from './valleyScenery'

export const sunlight = new T.Vector3(-.55, .72, -.67).normalize()

function createSky() {
  const material = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { sunDir: { value: sunlight }, time: { value: 0 } },
    vertexShader: `
      varying vec3 dir;
      void main() {
        dir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 dir;
      uniform vec3 sunDir;
      uniform float time;

      float hash(vec2 p) {
        vec3 v = fract(p.xyx * vec3(.1031, .11369, .13787));
        v += dot(v, v.yzx + 19.19);
        return fract((v.x + v.y) * v.z);
      }
      float noise(vec2 p) {
        vec2 cell = floor(p), t = smoothstep(vec2(0.), vec2(1.), fract(p));
        return mix(mix(hash(cell), hash(cell+vec2(1,0)), t.x),
          mix(hash(cell+vec2(0,1)), hash(cell+1.), t.x), t.y);
      }
      void main() {
        vec3 d = normalize(dir);
        float sun = max(0., dot(d, sunDir));
        float horizon = smoothstep(.0, .75, d.y);
        vec3 air = mix(vec3(1.0,1.25,1.18), vec3(.10,.45,.82), horizon);
        vec2 p = d.xz / max(.06, d.y+.08) * vec2(.91,1.6);
        p.x += time * .002;
        float clouds = .54*noise(p) + .25*noise(p*2.6) + .13*noise(p*6.) + .08*noise(p*15.);
        air = mix(air, vec3(1.5,1.58,1.45), smoothstep(.44,.75,clouds)*smoothstep(.01,.26,d.y));
        air += vec3(1.,.76,.38) * (.37*pow(sun,6.) + 1.86*pow(sun,65.) + 6.*pow(sun,720.) + 15.*smoothstep(.99973,.99984,sun));
        gl_FragColor = vec4(air,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(175, 36, 18), material)
  dome.frustumCulled = false
  dome.renderOrder = 5
  return dome
}

// Pollen drifts in world coordinates. A point crossing the lens fades before it becomes a blot.
function pollen() {
  const rng = random(87112)
  const geo = new T.BufferGeometry()
  const p = [], phase = []
  for (let i = 0; i < 1850; i++) {
    p.push(rng()*52-28, rng()*8+.1, rng()*61-26)
    phase.push(rng()*6.28)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('phase', new T.Float32BufferAttribute(phase, 1))
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      uniform float time;
      attribute float phase;
      varying float intensity;
      void main() {
        vec3 p = position;
        float a = phase + time*.51;
        p += vec3(sin(a*.7+p.y), cos(a)*.46, sin(a*.72+p.x)*.38);
        vec4 eye = modelViewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*eye;
        gl_PointSize = clamp((20.+8.*sin(phase)) / max(1.,-eye.z), 1., 8.);
        intensity = (.25+.70*pow(abs(cos(a)),5.0)) * smoothstep(.55,2.,-eye.z) * (1.-smoothstep(6.,16.,-eye.z));
      }`,
    fragmentShader: `
      varying float intensity;
      void main() {
        float r = distance(gl_PointCoord,vec2(.5));
        gl_FragColor = vec4(1.,.84,.41,(1.-smoothstep(.06,.5,r))*intensity*.8);
      }`,
  })
  const dots = new T.Points(geo, material)
  dots.renderOrder = 8
  return dots
}

// A shadow-only proxy for the high overstorey above the play area. Its gaps
// break sunlight into patches at two scales without an extra layer of leaf meshes.
function overstorey() {
  const rng = random(6827)
  const mask = document.createElement('canvas')
  mask.width = mask.height = 1024
  const ctx = mask.getContext('2d')!
  ctx.fillStyle = '#fff'
  for (let i = 0; i < 148; i++) {
    const x = rng()*1024, y = rng()*1024
    const radius = 24+rng()*60
    for (let k = 0; k < 65; k++) {
      const a = rng()*6.283, dist = radius * Math.sqrt(rng())
      const cx = x+Math.cos(a)*dist, cy = y+Math.sin(a)*dist
      ctx.beginPath()
      ctx.ellipse(cx, cy, 6+rng()*13, 2+rng()*7, a, 0, Math.PI*2)
      ctx.fill()
    }
  }
  const texture = new T.CanvasTexture(mask)
  const m = new T.MeshBasicMaterial({
    map: texture, alphaTest: .48, colorWrite: false, depthWrite: false, side: T.DoubleSide,
  })
  const proxy = new T.Mesh(new T.PlaneGeometry(76, 80), m)
  proxy.name = '上层枝叶 · 投影'
  proxy.rotation.x = -Math.PI/2
  proxy.position.set(-10, 13, -8)
  proxy.castShadow = true
  return proxy
}

export function createDawn(scene: T.Scene, group: T.Group, manager: T.LoadingManager) {
  const sun = new T.DirectionalLight('#ffe1ac', 4.9)
  sun.name = '杉林晨光'
  sun.target.position.set(-2.5, 2.2, 3)
  sun.position.copy(sun.target.position).addScaledVector(sunlight, 78)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -37, right: 37, top: 34, bottom: -34, near: .5, far: 144 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = .026
  sun.shadow.bias = -.00014
  sun.shadow.radius = 1.65
  const sky = createSky()
  const dust = pollen()
  const ambient = new T.HemisphereLight('#c1e0ff', '#85917a', 1.04)
  const bounce = new T.DirectionalLight('#b5e3fb', .34)
  bounce.position.set(12, 10, 24)
  group.add(sun, sun.target, ambient, bounce, sky, dust, overstorey())
  let disposed = false
  const previous = scene.environment, intensity = scene.environmentIntensity
  const forest = new HDRLoader(manager).load('/cedar-study/light.hdr', texture => {
    if (disposed) { texture.dispose(); return }
    texture.mapping = T.EquirectangularReflectionMapping
    scene.environment = texture
    scene.environmentIntensity = .235
  })
  return {
    sun,
    update(t: number) {
      sky.material.uniforms.time!.value = t
      dust.material.uniforms.time!.value = t
    },
    dispose() {
      disposed = true
      scene.environment = previous
      scene.environmentIntensity = intensity
      forest.dispose()
      sun.shadow.dispose()
      dust.geometry.dispose()
      dust.material.dispose()
    },
  }
}
