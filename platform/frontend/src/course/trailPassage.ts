import * as T from 'three'
import type { PassageFrame, PassageKind } from './expeditionContinuity'

const colors: Record<PassageKind, [number, string, string]> = {
  mist: [0, '#819c99', '#c3d4ce'],
  cedar: [1, '#322b24', '#7e6750'],
  eave: [2, '#493227', '#937354'],
  slate: [3, '#465753', '#80918a'],
}

export function makeTrailPassage() {
  const scene = new T.Scene()
  const camera = new T.Camera()
  const geometry = new T.PlaneGeometry(2, 2)
  const material = new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: {
      uProgress: { value: 0 }, uKind: { value: 0 },
      uShade: { value: new T.Color() }, uEdge: { value: new T.Color() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uProgress, uKind;
      uniform vec3 uShade, uEdge;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(89.9, 187.6))) * 37391.13); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1)), f.x), f.y);
      }
      void main() {
        vec2 uv = vUv;
        float p = uProgress;
        float fabric = noise(uv * vec2(9., 11.) + p * .8);
        float alpha;
        vec3 color;
        if (uKind < .5) {
          float arrival = smoothstep(.04, .45, p);
          float departure = 1. - smoothstep(.55, .98, p);
          float amount = arrival * departure;
          float curls = noise(uv * vec2(6., 2.8) + vec2(p * -2., p)) + .35 * fabric;
          alpha = smoothstep(.03, .95, amount * (1.16 + .42 * curls));
          color = mix(uShade, uEdge, .31 + .38 * curls);
        } else {
          float front = 1.28 - smoothstep(.06, .48, p) * 1.56;
          float back = 1.26 - smoothstep(.52, .99, p) * 1.55;
          vec2 grainUv = vec2(uv.x + p * 1.62, uv.y);
          float grain = uKind > 2.5 ? noise(grainUv * vec2(19., 15.)) : noise(grainUv * vec2(65., 3.6));
          float noiseEdge = (noise(vec2(.3, uv.y * 6.4)) - .5) * .075;
          float angle = (uv.y - .48) * (uKind > 1.5 && uKind < 2.5 ? .23 : -.13);
          float x = uv.x + noiseEdge + angle;
          alpha = smoothstep(front - .04, front + .055, x) * (1. - smoothstep(back - .045, back + .055, x));
          float rim = max(0., 1. - abs(x - front) * 9.) + max(0., 1. - abs(x - back) * 9.);
          color = mix(uShade, uEdge, .17 + grain * .44 + rim * .25 + fabric * .075);
        }
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }
    `,
  })
  const plane = new T.Mesh(geometry, material)
  plane.frustumCulled = false
  scene.add(plane)
  function draw(renderer: T.WebGLRenderer, frame: PassageFrame) {
    const [kind, shade, edge] = colors[frame.kind]
    material.uniforms.uProgress!.value = frame.progress
    material.uniforms.uKind!.value = kind
    material.uniforms.uShade!.value.set(shade)
    material.uniforms.uEdge!.value.set(edge)
    const clear = renderer.autoClear
    renderer.autoClear = false
    renderer.render(scene, camera)
    renderer.autoClear = clear
  }
  function dispose() { geometry.dispose(); material.dispose() }
  return { draw, dispose }
}

const position = new T.Vector3(), rotation = new T.Quaternion()

export function renderTrailView(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera, frame?: PassageFrame) {
  if (!frame) {
    renderer.render(scene, camera)
    return
  }
  position.copy(camera.position)
  rotation.copy(camera.quaternion)
  camera.translateX(frame.sway)
  camera.translateY(frame.lift)
  camera.translateZ(frame.dolly)
  camera.rotateY(-frame.sway * .08)
  camera.updateMatrixWorld()
  renderer.render(scene, camera)
  camera.position.copy(position)
  camera.quaternion.copy(rotation)
  camera.updateMatrixWorld()
}
