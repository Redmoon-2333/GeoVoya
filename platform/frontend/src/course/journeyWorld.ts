import * as THREE from 'three'
import { barkTexture, buildForestPassage } from './forestPassage'
import type { ForestAnchor } from './journeyObservation'

const fog = new THREE.Color('#9ab4a9')
const trailX = (z: number) => 3.1 * Math.sin(z * .14) + 2.4 * Math.sin(z * .045)
const hill = (x: number, z: number, cx: number, cz: number, width: number, depth: number, height: number) =>
  height * Math.exp(-(((x - cx) / width) ** 2 + ((z - cz) / depth) ** 2))

function ground(x: number, z: number) {
  const distance = x - trailX(z)
  const edge = THREE.MathUtils.clamp((Math.abs(distance) - 2.4) / 15, 0, 1)
  const valley = edge * edge * (3 - 2 * edge)
  return Math.max(0, -z) * .054 + .43 * Math.sin(z * .17) + valley * (
    hill(x, z, -29, -22, 24, 23, 20) + hill(x, z, 32, -43, 28, 28, 24)
    + hill(x, z, -39, -83, 30, 34, 39) + hill(x, z, 36, -117, 28, 35, 38)
    + hill(x, z, 2, -144, 55, 32, 34) + 1.1 * Math.sin(x * .24 + z * .18)
  )
}

const viewpoints = [
  // Each entry is a camera position relative to the path, height, station, and look-ahead.
  [-7, 24, 34, 65], [4, 25, 16, 44], [-1, 5, 6, 13], [.3, 2.15, -8, 9],
  [3.4, 2.8, -17, 12], [-6, 7.5, -26, 22], [20, 12, -35, 7], [7, 5, -44, 13],
  [-1.8, 2, -51, 9], [.4, 2.55, -60, 10], [3.4, 2.25, -70, 9], [-2, 3.4, -80, 8], [12, 22, -92, 30],
] as const

function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function groundGrain() {
  const canvas = document.createElement('canvas')
  const size = 192
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return undefined
  const pixel = context.createImageData(size, size), random = randomFrom(209)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4
      const fields = Math.sin(x / 4.1 + Math.cos(y / 8)) * Math.cos(y / 4.4 + Math.sin(x / 10))
      const value = 203 + fields * 18 + random() * 30
      pixel.data.set([value, value + 3, value - 7, 255], i)
    }
  }
  context.putImageData(pixel, 0, 0)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(12, 12)
  map.anisotropy = 4
  return map
}

function buildGround() {
  const geometry = new THREE.PlaneGeometry(208, 202, 156, 156)
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, 0, -53)
  const vertices = geometry.attributes.position!
  const color = new THREE.Color()
  const palette = [new THREE.Color('#24392a'), new THREE.Color('#547050'), new THREE.Color('#827c63')]
  const colors: number[] = []
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = vertices.getZ(i)
    vertices.setY(i, ground(x, z))
    const detail = Math.sin(x * .67 + z * .43) * Math.sin(z * .19 - x * .09)
    color.copy(palette[0]!).lerp(palette[1]!, .47 + detail * .19)
    if (Math.abs(x - trailX(z)) < 1.25) color.lerp(palette[2]!, .82)
    colors.push(color.r, color.g, color.b)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, map: groundGrain(), roughness: 1 }))
}

function addMountainWalls(scene: THREE.Scene) {
  const colors = ['#435e4d', '#557667', '#6b8b7c']
  for (let layer = 0; layer < colors.length; layer++) {
    const terrain = new THREE.PlaneGeometry(230, 90, 109, 40)
    terrain.rotateX(-Math.PI / 2)
    const points = terrain.attributes.position!
    const base = -143 - layer * 18
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i)
      const z = points.getZ(i) + base
      const shift = (x + 12 * layer) * .054
      const spine = 21 + 12 * Math.sin(shift + .8) + 8 * Math.cos(shift * 1.5 - .4) + 3.7 * Math.sin(shift * 4.1) + 1.4 * Math.sin(shift * 9.3)
      const summit = Math.exp(-(((z - base - 1.4 * Math.sin(x / 9)) / 22) ** 2))
      points.setXYZ(i, x, spine * summit + 8 + Math.sin(x / 8 + z / 21) * 2.7 * summit, z)
    }
    terrain.computeVertexNormals()
    scene.add(new THREE.Mesh(terrain, new THREE.MeshStandardMaterial({ color: colors[layer]!, roughness: 1 })))
  }
}

function makeInstances(geometry: THREE.BufferGeometry, count: number) {
  return new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), count)
}

function evergreenGeometry() {
  const outline = [[0, -.53], [.35, -.51], [.77, -.43], [1, -.36], [.76, -.25], [.59, -.13], [.41, .14], [.25, .34], [.07, .5], [0, .53]]
    .map(([radius, height]) => new THREE.Vector2(radius, height))
  const crown = new THREE.LatheGeometry(outline, 9)
  const vertices = crown.attributes.position!
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i)
    const angular = Math.atan2(z, x)
    const texture = 1 + Math.cos(angular * 5) * .14 * Math.sqrt(x * x + z * z)
    vertices.setXYZ(i, x * texture, y + Math.cos(angular * 5) * x * .06, z * texture)
  }
  crown.computeVertexNormals()
  return crown
}

function populateForest(scene: THREE.Scene) {
  const random = randomFrom(8413)
  const transform = new THREE.Object3D()
  const color = new THREE.Color()
  const treeCount = 390
  const trunks = makeInstances(new THREE.CylinderGeometry(.19, .42, 1, 7), treeCount)
  const needles = makeInstances(evergreenGeometry(), treeCount * 3)
  const boughs = makeInstances(new THREE.IcosahedronGeometry(1, 1), 48)
  const trunksColor = ['#403931', '#554436', '#645445']
  const needlesColor = ['#122f28', '#234635', '#416047', '#526949', '#877e48']
  const near = [[-10.8, 15], [9.4, 11], [-3.8, 3], [2.8, -3], [-2.7, -9], [2.7, -14], [-3.5, -53], [2.9, -81]]
  for (let i = 0; i < treeCount; i++) {
    const location = near[i]
    const z = location?.[1] ?? (26 - random() * 161)
    const side = location?.[0] ?? (i % 2 ? -1 : 1) * ((z > 4 ? 8 : 2.9) + random() ** 1.45 * 63)
    const x = trailX(z) + side, floor = ground(x, z)
    const h = location ? 10.5 + i % 3 : 2.7 + random() * 7.7
    const w = .65 + h * .065
    const turn = random() * Math.PI * 2
    transform.position.set(x, floor + h * .37, z)
    transform.scale.set(w, h * .98, w)
    transform.rotation.set((random() - .5) * .1, turn, (random() - .5) * .12)
    transform.updateMatrix()
    trunks.setMatrixAt(i, transform.matrix)
    trunks.setColorAt(i, color.set(trunksColor[i % trunksColor.length]!))
    for (let layer = 0; layer < 3; layer++) {
      const crown = h * (.29 - layer * .04)
      transform.position.set(x, floor + h * (.59 + layer * .16), z)
      transform.scale.set(crown, h * (.47 - layer * .055), crown * .88)
      transform.rotation.y = turn + layer * .62
      transform.updateMatrix()
      needles.setMatrixAt(i * 3 + layer, transform.matrix)
      needles.setColorAt(i * 3 + layer, color.set(needlesColor[(i + layer) % needlesColor.length]!))
    }
  }
  for (let i = 0; i < boughs.count; i++) {
    const z = 14 - random() * 102
    const x = trailX(z) + (i % 2 ? -1 : 1) * (1.7 + random() * 6)
    transform.position.set(x, ground(x, z) - .06, z)
    transform.scale.set(.42 + random(), .24 + random() * .6, .45 + random())
    transform.rotation.set(0, random() * Math.PI, 0)
    transform.updateMatrix()
    boughs.setMatrixAt(i, transform.matrix)
    boughs.setColorAt(i, color.set(needlesColor[i % 4]!))
  }
  const forest = new THREE.Group()
  forest.add(trunks, needles, boughs)
  scene.add(forest)
  return forest
}

function makeTrail(scene: THREE.Scene) {
  const random = randomFrom(701)
  const transform = new THREE.Object3D()
  const color = new THREE.Color()
  const limestone = new THREE.Color('#a89c82')
  const stripVertices: number[] = [], stripIndices: number[] = []
  for (let i = 0; i <= 164; i++) {
    const z = 24 - i * .72
    const center = trailX(z)
    for (const side of [-1, 1]) {
      const x = center + side * (1.02 + .14 * Math.sin(z * 1.13))
      stripVertices.push(x, ground(x, z) + .032, z)
    }
    const a = i * 2
    if (i) stripIndices.push(a - 2, a - 1, a, a - 1, a + 1, a)
  }
  const strip = new THREE.BufferGeometry()
  strip.setAttribute('position', new THREE.Float32BufferAttribute(stripVertices, 3))
  strip.setIndex(stripIndices)
  strip.computeVertexNormals()
  scene.add(new THREE.Mesh(strip, new THREE.MeshStandardMaterial({ color: '#817b64', roughness: 1 })))
  const stone = makeInstances(new THREE.BoxGeometry(1, 1, 1), 69)
  for (let i = 0; i < stone.count; i++) {
    const z = 18 - i * .61, x = trailX(z)
    transform.position.set(x, ground(x, z) + .02, z)
    transform.scale.set(1.9 + random() * .4, .17 + random() * .12, .38 + random() * .28)
    transform.rotation.set(0, Math.atan2(trailX(z - .3) - x, -.3) + (random() - .5) * .18, 0)
    transform.updateMatrix()
    stone.setMatrixAt(i, transform.matrix)
    stone.setColorAt(i, color.set('#8b8874').lerp(limestone, random()))
  }
  scene.add(stone)

  const wood = new THREE.MeshStandardMaterial({ color: '#594537', roughness: 1 })
  const tiles = new THREE.MeshStandardMaterial({ color: '#445654', roughness: .86 })
  const shelter = new THREE.Group()
  const z = -18.5, x = trailX(z) + 3.8
  shelter.position.set(x, ground(x, z), z)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(.21, 2.8, .21), wood)
      post.position.set(side * 2, 1.4, end * 1.12)
      shelter.add(post)
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.9, .23, 1.85), tiles)
    roof.position.set(0, 3.06, side * .85)
    roof.rotation.x = side * .37
    shelter.add(roof)
  }
  scene.add(shelter)
}

function makeStudyLandmarks(scene: THREE.Scene) {
  const transform = new THREE.Object3D()
  const tea = makeInstances(new THREE.IcosahedronGeometry(1, 0), 104)
  const teaColors = [new THREE.Color('#426746'), new THREE.Color('#647143')]
  for (let i = 0; i < tea.count; i++) {
    const row = Math.floor(i / 13), column = i % 13
    const z = -39.2 - row * 1.48 + Math.sin(column * .23) * 1.5
    const x = trailX(z) + 3 + column * 1.17
    transform.position.set(x, ground(x, z) + .23, z)
    transform.scale.set(.98, .57, .64)
    transform.rotation.set(0, -.13 * row, 0)
    transform.updateMatrix()
    tea.setMatrixAt(i, transform.matrix)
    tea.setColorAt(i, teaColors[row % 2]!)
  }
  scene.add(tea)

  const bamboo = makeInstances(new THREE.CylinderGeometry(.055, .085, 1, 6), 45)
  const leaves = makeInstances(new THREE.IcosahedronGeometry(1, 0), 45)
  const random = randomFrom(6251)
  const stem = new THREE.Color('#687a44'), leaf = new THREE.Color('#516f42')
  for (let i = 0; i < bamboo.count; i++) {
    const z = -65 - random() * 11
    const x = trailX(z) + 2 + random() * 7.5
    const floor = ground(x, z), height = 2.9 + random() * 4.1
    transform.position.set(x, floor + height * .43, z)
    transform.scale.set(1, height, 1)
    transform.rotation.set(0, 0, -.08 - random() * .1)
    transform.updateMatrix()
    bamboo.setMatrixAt(i, transform.matrix)
    bamboo.setColorAt(i, stem)
    transform.position.set(x - Math.sin(transform.rotation.z) * height * .48, floor + height * .87, z)
    transform.scale.set(.84, .54, 1.15)
    transform.updateMatrix()
    leaves.setMatrixAt(i, transform.matrix)
    leaves.setColorAt(i, leaf)
  }
  scene.add(bamboo, leaves)

  const ancient = new THREE.Group()
  const stand = -83, x = trailX(stand) - 2.7
  ancient.position.set(x, ground(x, stand) - .2, stand)
  const wood = new THREE.MeshStandardMaterial({ color: '#5d5042', roughness: 1 })
  const gold = new THREE.MeshStandardMaterial({ color: '#a99354', roughness: .95, flatShading: true })
  const trunkGeometry = new THREE.CylinderGeometry(.25, .59, 7, 9)
  const crownGeometry = new THREE.IcosahedronGeometry(1, 1)
  for (let k = -2; k <= 2; k++) {
    const trunk = new THREE.Mesh(trunkGeometry, wood)
    trunk.rotation.z = k * -.22
    trunk.position.set(k * .65, 3, 0)
    ancient.add(trunk)
    const crown = new THREE.Mesh(crownGeometry, gold)
    crown.scale.set(2.15, 1.9, 2.35)
    crown.position.set(k * 1.25, 6.35 - Math.abs(k) * .27, random() * 1.6 - .8)
    ancient.add(crown)
  }
  scene.add(ancient)
}

function makeMist(scene: THREE.Scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 64
  const context = canvas.getContext('2d')
  if (!context) return []
  context.scale(2, 1)
  const gradient = context.createRadialGradient(32, 32, 3, 32, 32, 31)
  gradient.addColorStop(0, '#e0ebe0a0')
  gradient.addColorStop(.48, '#cdded870')
  gradient.addColorStop(1, '#cdded800')
  context.fillStyle = gradient
  context.fillRect(0, 0, 64, 64)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const strips = [[-17, 9, -39, 60], [18, 14, -75, 84], [-41, 17, -94, 75], [12, 7, -28, 43]]
  return strips.map(([x, y, z, width]) => {
    const layer = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: .59, depthWrite: false, fog: false }))
    layer.position.set(x!, y!, z!)
    layer.scale.set(width!, 8, 1)
    scene.add(layer)
    return { layer, x: x! }
  })
}

export function createJourneyWorld(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.11
  const scene = new THREE.Scene()
  const air = new THREE.Fog(fog, 12, 188)
  scene.fog = air
  scene.add(buildGround())
  addMountainWalls(scene)
  const camera = new THREE.PerspectiveCamera(53, 1, .09, 245)
  const sun = new THREE.DirectionalLight('#ffe6b7', 2.05)
  sun.position.set(-29, 48, -22)
  const skylight = new THREE.HemisphereLight('#bdd9c8', '#364432', 1.66)
  scene.add(sun, skylight)
  const hillsideTrees = populateForest(scene)
  makeTrail(scene)
  makeStudyLandmarks(scene)
  const mist = makeMist(scene)
  const forest = buildForestPassage(ground, trailX, barkTexture())
  scene.add(forest.group)

  const position = new THREE.CatmullRomCurve3(viewpoints.map(([offset, height, z]) => {
    const x = trailX(z) + offset
    return new THREE.Vector3(x, ground(x, z) + height, z)
  }))
  const view = new THREE.CatmullRomCurve3(viewpoints.map(([, height, z, ahead], index) => {
    const distant = z - ahead
    const x = trailX(distant) + (index === 0 ? 10 : index === 12 ? 7 : 0)
    return new THREE.Vector3(x, ground(x, distant) + Math.min(6, height * .4) + 1.1, distant)
  }))
  const point = new THREE.Vector3(), aim = new THREE.Vector3(), projected = new THREE.Vector3()
  const clearing = new THREE.Vector3(-14, 33, -35)
  const overlook = new THREE.Vector3(7, 55, -41)
  const farRidge = new THREE.Vector3(7, 24, -143)
  const forestExit = new THREE.Vector3(), forestLook = new THREE.Vector3()
  forest.pose(9, forestExit, forestLook)
  const revealPath = new THREE.CatmullRomCurve3([forestExit, new THREE.Vector3(-4, ground(-4, -34) + 2.4, -34), clearing, overlook])

  function resize(width: number, height: number) {
    if (width < 1 || height < 1) return
    const narrow = width < 700
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrow ? 1.1 : 1.45))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  function draw(station: number, forestStop: number | undefined, passed: readonly number[], reveal: number | undefined): ForestAnchor | undefined {
    const progress = THREE.MathUtils.clamp(station / (viewpoints.length - 1), 0, 1)
    position.getPoint(progress, point)
    view.getPoint(progress, aim)
    if (forestStop !== undefined) forest.pose(forestStop, point, aim)
    if (reveal !== undefined) {
      revealPath.getPoint(reveal, point)
      aim.copy(forestLook).lerp(farRidge, Math.pow(reveal, .65))
    }
    const active = forestStop === undefined ? -1 : Math.round(forestStop)
    forest.mark(active, passed)
    point.y = Math.max(point.y, ground(point.x, point.z) + 1.7)
    camera.position.copy(point)
    camera.lookAt(aim)
    camera.fov = (camera.aspect < 1 ? 62 : 49) + (reveal ?? 0) * 8
    camera.updateProjectionMatrix()
    const opening = reveal ?? 0
    hillsideTrees.visible = opening < .56
    air.far = 188 + opening * 42
    skylight.intensity = 1.66 + opening * .46
    mist.forEach(({ layer, x }, i) => {
      layer.position.x = x + Math.sin(station * .54 + i) * 4 + opening * (i % 2 ? 33 : -37)
      layer.material.opacity = .66 - opening * .44
    })
    renderer.render(scene, camera)
    const target = forest.stations[active]?.point
    if (!target || reveal !== undefined) return undefined
    projected.copy(target).project(camera)
    if (projected.z < -1 || projected.z > 1 || Math.abs(projected.x) > .99 || Math.abs(projected.y) > .99) return undefined
    return { x: (projected.x + 1) * 50, y: (1 - projected.y) * 50 }
  }

  function dispose() {
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    const textures = new Set<THREE.Texture>()
    scene.traverse(object => {
      if (object instanceof THREE.Mesh) geometries.add(object.geometry)
      if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
        const material = object.material
        for (const item of Array.isArray(material) ? material : [material]) {
          materials.add(item)
          if ('map' in item && item.map instanceof THREE.Texture) textures.add(item.map)
        }
      }
      if (object instanceof THREE.InstancedMesh) object.dispose()
    })
    geometries.forEach(item => item.dispose())
    materials.forEach(item => item.dispose())
    textures.forEach(item => item.dispose())
    renderer.dispose()
    renderer.forceContextLoss()
  }

  return { draw, resize, dispose }
}
