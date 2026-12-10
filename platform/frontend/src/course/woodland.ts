import * as THREE from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { addWoodlandEdge } from './woodlandEdge'
import decoderScript from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url'
import decoderBinary from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url'

const asset = (name: string) => `${import.meta.env.BASE_URL}cedar-study/${name}`

function point(x: number, y: number, z: number) {
  return new THREE.Vector3(x, y, z)
}

function texturePair(name: string, loader: THREE.TextureLoader, anisotropy: number) {
  return Promise.all([loader.loadAsync(asset(`${name}.jpg`)), loader.loadAsync(asset(`${name}-n.jpg`))])
    .then(([color, normal]) => {
      color.colorSpace = THREE.SRGBColorSpace
      for (const texture of [color, normal]) {
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping
        texture.anisotropy = anisotropy
        texture.flipY = false
      }
      return { color, normal }
    })
}

function dampSurface(color: THREE.Texture<HTMLImageElement>) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(color.image, 0, 0, 256, 256)
  const sample = ctx.getImageData(0, 0, 256, 256)
  for (let i = 0; i < sample.data.length; i += 4) {
    const luma = sample.data[i]! * .21 + sample.data[i+1]! * .72 + sample.data[i+2]! * .07
    const roughness = Math.round(100 + 145 * THREE.MathUtils.smoothstep(luma, 46, 157))
    sample.data[i] = sample.data[i+1] = sample.data[i+2] = roughness
  }
  ctx.putImageData(sample, 0, 0)
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.flipY = false
  return map
}

function atmosphere(scene: THREE.Scene) {
  const sunDirection = point(-.62, .67, -.42).normalize()
  const sky = new THREE.Mesh(new THREE.SphereGeometry(64, 28, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sunDirection: { value: sunDirection } },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 sunDirection;
      varying vec3 direction;
      float cloudNoise(vec2 p) {
        vec2 q = floor(p), t = fract(p);
        t = t*t*(3.0-2.0*t);
        vec4 k = q.x + vec4(0., 1., 57., 58.) + q.y*57.;
        vec4 h = fract(sin(k)*43758.5453);
        return mix(mix(h.x,h.y,t.x), mix(h.z,h.w,t.x), t.y);
      }
      void main() {
        vec3 ray = normalize(direction);
        float height = smoothstep(-0.07, 0.83, ray.y);
        vec3 light = mix(vec3(0.71, 0.74, 0.64), vec3(0.17, 0.38, 0.53), height);
        vec2 cloudPos = ray.xz / max(0.13, ray.y + 0.24) * vec2(2.5, 4.);
        float cloud = 0.59*cloudNoise(cloudPos) + 0.28*cloudNoise(cloudPos*2.13) + 0.13*cloudNoise(cloudPos*4.3);
        light = mix(light, vec3(0.92, 0.88, 0.73), 0.65*smoothstep(0.51, 0.77, cloud)*smoothstep(0.00, 0.20, ray.y));
        float towardSun = max(0.0, dot(ray, sunDirection));
        light += vec3(0.58, 0.39, 0.19) * pow(towardSun, 14.0);
        gl_FragColor = vec4(light, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }))
  sky.position.set(0, 6, -7)
  scene.add(sky)

  const shafts = new THREE.Group()
  shafts.name = 'Slanting light between the trunks'
  const hazeMaterial = new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: new THREE.Color('#ffe9ac') },
      strength: { value: .075 },
    },
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 panel;
      void main() {
        panel = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float strength;
      varying vec2 panel;
      void main() {
        float line = pow(max(0.0, sin(panel.x * 3.14159)), 2.85);
        float taper = smoothstep(0.0, 0.24, panel.y) * (1.0 - smoothstep(0.63, 1.0, panel.y));
        gl_FragColor = vec4(tint, line * taper * strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const beams = [
    { origin: point(-7.8, 9.2, -7.9), end: point(.95, .68, -2.3), width: 1.22, intensity: .16 },
    { origin: point(-8.55, 10, -5.9), end: point(2.45, .29, .2), width: .69, intensity: .09 },
    { origin: point(-9.1, 11.85, -7.4), end: point(-.01, .41, -1), width: .44, intensity: .075 },
    { origin: point(-10.7, 13.11, -15.9), end: point(.03, .76, -6.89), width: 1.84, intensity: .10 },
  ]
  for (const { origin, end, width, intensity } of beams) {
    const axis = origin.clone().sub(end)
    const group = new THREE.Group()
    group.position.copy(origin).add(end).multiplyScalar(.5)
    group.quaternion.setFromUnitVectors(point(0, 1, 0), axis.clone().normalize())
    const material = hazeMaterial.clone()
    material.uniforms.strength.value = intensity
    for (const angle of [0, Math.PI / 3, 2 * Math.PI / 3]) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, axis.length()), material)
      mesh.rotation.y = angle
      group.add(mesh)
    }
    shafts.add(group)
  }
  hazeMaterial.dispose()
  scene.add(shafts)
}

function lightSet(scene: THREE.Scene, wide: boolean) {
  const key = new THREE.DirectionalLight('#ffda9d', 2.42)
  key.position.set(wide ? -12 : -10, wide ? 15 : 11, wide ? -8 : -6.8)
  key.target.position.set(wide ? 3.9 : .3, .54, wide ? -2.6 : .22)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  const shadow = key.shadow.camera
  shadow.left = shadow.bottom = wide ? -17 : -9
  shadow.right = wide ? 17 : 9
  shadow.top = wide ? 17 : 10
  shadow.near = .9
  shadow.far = wide ? 49 : 33
  shadow.updateProjectionMatrix()
  key.shadow.bias = -.00019
  key.shadow.normalBias = .025
  const fill = new THREE.HemisphereLight('#c7ddeb', '#655a3f', .68)
  const front = new THREE.DirectionalLight('#b9d6e1', .32)
  front.position.set(4.5, 4, 9)
  const lamps = [[-1.68, 2.30, -.76, 9.8], [-3.91, 2.34, -2.46, 8.7]]
  if (wide) lamps.push([-2.43, 2.16, 3.83, 5.5], [2.58, 3.90, -10.78, 6.6], [-.56, 2.24, 9.92, 7.0])
  scene.add(key, key.target, fill, front)
  for (const [x, y, z, power] of lamps) {
    const lamp = new THREE.PointLight('#ffab58', power, 4.3)
    lamp.position.set(x, y - .17, z + .10)
    scene.add(lamp)
  }
}

export function createWoodlandRenderer(canvas?: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  return renderer
}

export async function loadWoodland(renderer: THREE.WebGLRenderer, scene: THREE.Scene, file: string, ground?: (x: number, z: number) => number) {
  const wide = !!ground
  scene.background = new THREE.Color('#637a70')
  scene.fog = new THREE.FogExp2('#9eafa4', wide ? .033 : .047)
  lightSet(scene, wide)
  atmosphere(scene)
  if (ground) addWoodlandEdge(scene, ground)
  const loader = new THREE.TextureLoader()
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const draco = new DRACOLoader().setDecoderPath({ js: decoderScript, wasm: decoderBinary }).setWorkerLimit(3)
  const [forest, light, soil, bark, slate, wood] = await Promise.all([
    new GLTFLoader().setDRACOLoader(draco).loadAsync(asset(file)),
    new HDRLoader().loadAsync(asset('light.hdr')),
    texturePair('ground', loader, aniso),
    texturePair('bark', loader, aniso),
    texturePair('slate', loader, aniso),
    texturePair('wood', loader, aniso),
  ]).finally(() => draco.dispose())
  light.mapping = THREE.EquirectangularReflectionMapping
  scene.environment = light
  scene.environmentIntensity = .39
  scene.environmentRotation.y = Math.PI * .55
  const set = forest.scene
  const slateRoughness = dampSurface(slate.color)
  const woodRoughness = dampSurface(wood.color)
  scene.traverse(object => {
    if (!(object instanceof THREE.Mesh) || object.material.name !== 'Field station cypress') return
    object.material.map = wood.color
    object.material.normalMap = wood.normal
    object.material.normalScale.setScalar(.43)
    object.material.roughnessMap = woodRoughness
  })
  set.name = wide ? 'Tianmu woodland · shared expedition grounds' : 'Cedar Study · one continuous hillside'
  set.traverse((model) => {
    if (!(model instanceof THREE.Mesh)) return
    model.castShadow = true
    model.receiveShadow = true
    for (const material of Array.isArray(model.material) ? model.material : [model.material]) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue
      const name = material.name
      if (wide && name.startsWith('Distant weathered ridge')) model.visible = false
      const surface = name.startsWith('Study soil') || name.startsWith('Moss') ? soil :
        name.startsWith('Study bark') ? bark : name.startsWith('Study slate') ? slate :
          name.startsWith('Cypress') ? wood : undefined
      if (surface && model.geometry.hasAttribute('uv')) {
        material.map = surface.color
        material.normalMap = surface.normal
        material.normalScale.setScalar(surface === bark ? 1.04 : .82)
        if (name.startsWith('Study soil')) model.castShadow = false
      }
      if (surface === slate || surface === wood) {
        material.roughnessMap = surface === slate ? slateRoughness : woodRoughness
        material.roughness = surface === slate ? .76 : .84
      }
      if (name.startsWith('Cypress')) material.color.lerp(new THREE.Color('#c2ab8c'), .30)
      if (name.startsWith('Moss')) material.color.lerp(new THREE.Color('#a4af64'), .38)
      if (/Cedar sprays|Fern|Fallen leaves|Fired slate|Distant weathered ridge|Bamboo ·|Ginkgo fans/.test(name)) material.side = THREE.DoubleSide
      if (/Fallen leaves|Pencil marks/.test(name)) model.castShadow = false
      if (name.startsWith('Oiled lamp')) material.emissiveIntensity = 1.65
    }
  })
  scene.add(set)
  renderer.shadowMap.needsUpdate = true

  return set
}
