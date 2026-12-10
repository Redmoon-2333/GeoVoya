import * as T from 'three'
import { addAirLight, addContacts, type Contact } from './routeLight'

export type RouteSet = 'arrival' | 'peaks' | 'market' | 'rock' | 'veranda' | 'field' | 'edge' | 'hall' | 'autumn' | 'section' | 'tea' | 'snag' | 'canopy' | 'bamboo' | 'ginkgo' | 'return'

export function routeSet(station: number, exercise: number): RouteSet {
  if (station === 3) return exercise < 4 ? 'rock' : exercise < 6 ? 'veranda' : exercise < 8 ? 'field' : 'edge'
  return (['arrival', 'peaks', 'market', 'rock', 'hall', 'autumn', 'section', 'tea', 'snag', 'canopy', 'bamboo', 'ginkgo', 'return'] as const)[station]!
}

type Appearance = [sky: string, horizon: string, earth: string, sun: string, fogEnd: number]
type LightProfile = { key: [number, number, number]; strength: number; sky: string; ground: string; ambient: number; bounce: number; shafts: number }
const dawn: LightProfile = { key: [5.8, 7.8, -9.2], strength: 2.45, sky: '#badbdc', ground: '#53624c', ambient: 1.46, bounce: .52, shafts: .10 }
const openSlope: LightProfile = { key: [-6.2, 9.2, -7.9], strength: 2.63, sky: '#d5e9ea', ground: '#687646', ambient: 1.75, bounce: .54, shafts: 0 }
const sheltered: LightProfile = { key: [7.8, 6.1, -7.2], strength: 2.56, sky: '#bbd8d4', ground: '#655341', ambient: 1.31, bounce: .40, shafts: .056 }
const forestLight: LightProfile = { key: [5.9, 8.3, -11.4], strength: 2.8, sky: '#b9d9d7', ground: '#4a6450', ambient: 1.34, bounce: .44, shafts: .092 }
const dusk: LightProfile = { key: [-10.4, 4.6, -9.8], strength: 2.68, sky: '#cbd7e8', ground: '#795943', ambient: 1.47, bounce: .42, shafts: 0 }
const lighting: Record<RouteSet, LightProfile> = {
  arrival: dawn, peaks: openSlope, market: sheltered, rock: forestLight,
  veranda: sheltered, field: forestLight, edge: dawn, hall: sheltered,
  autumn: openSlope, section: openSlope, tea: openSlope, snag: forestLight,
  canopy: forestLight, bamboo: forestLight, ginkgo: openSlope, return: dusk,
}
const appearances: Record<RouteSet, Appearance> = {
  arrival: ['#587f85','#95ada1','#526153','#ffe1b4',43], peaks: ['#779ea8','#c2d2c1','#798368','#fff0c5',103],
  market: ['#8a9b8c','#c3c4a6','#726b55','#ffd8a1',52], rock: ['#55777e','#8caeaa','#59615a','#e0eeea',36],
  veranda: ['#779395','#acb9a2','#656d56','#ffd3a0',39], field: ['#60858a','#b1c7ac','#637158','#f5deb3',44],
  edge: ['#749995','#bdd1ae','#676e54','#fff0c2',44], hall: ['#839590','#c2c2a8','#786c55','#ffd9a1',52],
  autumn: ['#82a5a5','#d8d9b3','#7e8060','#ffe1a9',91], section: ['#709a9e','#becda9','#768161','#fff1c5',84],
  tea: ['#82a8a5','#d7d8ab','#718455','#ffebba',88], snag: ['#667a73','#a8ae92','#6b6e58','#ffe1b3',52],
  canopy: ['#607f80','#a5bd9d','#596c57','#e1edcc',48], bamboo: ['#608a83','#bacba2','#626d4c','#edf6c6',43],
  ginkgo: ['#789d9c','#ddc992','#8b7c51','#ffe1a1',61], return: ['#796f81','#e0b183','#786650','#ffc480',106],
}

type Prefab = 'Cedar' | 'Snag' | 'Ginkgo' | 'Bamboo' | 'Tea' | 'Fern' | 'Step' | 'Stone' | 'Gateway' | 'Hall' | 'Lantern' | 'Rail' | 'Desk' | 'Wheel' | 'Basket'

function terrainHeight(x: number, z: number, set: RouteSet) {
  const edge = Math.max(0, Math.abs(x - (1.55 + Math.sin(z * .22))) - 2.45)
  const valley = Math.min(1, edge * .23)
  const micro = valley * (Math.sin(x * 1.28 + z * 1.17) * .13 + Math.cos(z * 1.54 - x * .9) * .14)
  if (set === 'tea') return -.12 + Math.max(0, x - 1.4) * .18 + Math.max(0, -z - 2) * .105 + micro
  if (['peaks', 'autumn', 'section', 'return'].includes(set)) return -.12 - Math.max(0, -z - 3) * .33 + micro
  return -.11 + Math.max(0, -z - 2) * .093 + edge * .12 + micro
}

function surface(set: RouteSet, base: string) {
  const size = 75
  const mesh = new T.PlaneGeometry(69, 73, size, size).rotateX(-Math.PI / 2).translate(0, 0, -26)
  const position = mesh.attributes.position!
  const palette = new T.Color(base), path = new T.Color('#a89f80')
  const colors: number[] = []
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i)
    position.setY(i, terrainHeight(x, z, set))
    const detail = Math.cos(x * 2.18 + z * 1.4) * Math.sin(x * 1.38 - z * .79)
    const pathDistance = Math.abs(x - 1.55 - Math.sin(z * .22))
    const tone = palette.clone().multiplyScalar(.83 + detail * .19).lerp(path, Math.max(0, 1 - pathDistance / 1.18) * .46)
    colors.push(tone.r, tone.g, tone.b)
  }
  mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  mesh.computeVertexNormals()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const flecks = ctx.createImageData(128, 128)
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const noise = Math.sin(x * 1.98 + y * 3.27) * Math.cos(y * 2.23 - x * 1.81)
      const grit = Math.sin(x * .37 + Math.cos(y * .23)) * Math.cos(y * .42 - Math.sin(x * .32))
      const value = 231 + noise * 10 + grit * 12
      flecks.data.set([value, value, value, 255], (y * 128 + x) * 4)
    }
  }
  ctx.putImageData(flecks, 0, 0)
  const grain = new T.CanvasTexture(canvas)
  grain.colorSpace = T.SRGBColorSpace
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.repeat.set(28, 29)
  const ground = new T.Mesh(mesh, new T.MeshStandardMaterial({ vertexColors: true, map: grain, bumpMap: grain, bumpScale: .17, roughness: .92 }))
  ground.receiveShadow = true
  return { ground, grain }
}

function distantRidge(index: number, tone: string) {
  const zBase = -25 - index * 15
  const geometry = new T.PlaneGeometry(185, 34, 124, 21).rotateX(-Math.PI / 2)
  const points = geometry.attributes.position!
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i)
    // Keep the two higher silhouettes readable from both the morning and evening stations.
    const peaks = 5 + index * 1.35 + 7 * Math.exp(-(((x + 13 - index * 3) / 10) ** 2))
      + 9 * Math.exp(-(((x - 17 + index * 2) / 13) ** 2))
    const breakup = Math.sin(x * .214 + index * 1.13) * 1.8 + Math.cos(x * .617) * .52
    const breadth = Math.exp(-(((z + 2 * Math.sin(x * .13)) / 9.5) ** 2))
    points.setXYZ(i, x, (peaks + breakup) * breadth - 5.4, zBase + z)
  }
  geometry.computeVertexNormals()
  const color = new T.Color(tone).lerp(new T.Color('#547769'), .65 - .12 * index)
  return new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: 1 }))
}

function ambientGradient(top: string, bottom: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 4; canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createLinearGradient(0, 0, 0, 128)
  gradient.addColorStop(0, top); gradient.addColorStop(.78, bottom); gradient.addColorStop(1, bottom)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 4, 128)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

export function buildRouteArt(library: T.Object3D, set: RouteSet) {
  const [sky, horizon, earth, warmth, fogEnd] = appearances[set]
  const scene = new T.Scene()
  const background = ambientGradient(sky, horizon)
  scene.background = background
  const largeView = ['peaks', 'autumn', 'section', 'return', 'tea'].includes(set)
  const light = lighting[set]
  scene.fog = new T.Fog(horizon, largeView ? 12.2 : 9.1, fogEnd)
  const sun = new T.DirectionalLight(warmth, light.strength)
  sun.position.set(...light.key)
  sun.target.position.set(0, .25, -1.3)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.camera.left = sun.shadow.camera.bottom = -7.6
  sun.shadow.camera.right = sun.shadow.camera.top = 7.6
  sun.shadow.camera.far = 34
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = .043
  sun.shadow.bias = -.00022
  sun.shadow.radius = 2.65
  sun.shadow.autoUpdate = false
  sun.shadow.needsUpdate = true
  const bounce = new T.DirectionalLight(set === 'return' ? '#ffd5a3' : '#cfdfd4', light.bounce)
  bounce.position.set(-4.1, 3.2, 7.3)
  scene.add(sun, sun.target, bounce, new T.HemisphereLight(light.sky, light.ground, light.ambient))
  const airLight = addAirLight(scene, horizon, warmth, light.shafts)
  const { ground, grain } = surface(set, earth)
  scene.add(ground)
  for (let i = 0; i < 4; i++) scene.add(distantRidge(i, horizon))

  const placements = new Map<Prefab, T.Object3D[]>()
  const nativeGeometry = new Set<T.BufferGeometry>(), nativeMaterial = new Set<T.Material>()
  function placed(name: Prefab, x: number, z: number, scale: number | [number, number, number] = 1, angle = 0, y?: number) {
    const at = new T.Object3D()
    at.position.set(x, y ?? terrainHeight(x, z, set), z)
    at.rotation.y = angle
    if (Array.isArray(scale)) at.scale.set(...scale)
    else at.scale.setScalar(scale)
    at.updateMatrix()
    const batch = placements.get(name) ?? []
    batch.push(at)
    placements.set(name, batch)
  }
  function simple(geometry: T.BufferGeometry, material: T.Material, x: number, y: number, z: number, parent: T.Object3D = scene) {
    nativeGeometry.add(geometry); nativeMaterial.add(material)
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  function source(x: number, y: number, z: number, intensity = 15) {
    placed('Lantern', x, z, 1, 0, y)
    const light = new T.PointLight('#ffbb78', intensity * .72, 5.6, 2)
    light.position.set(x, y + .22, z + .18)
    scene.add(light)
  }
  let seed = 4712
  const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  for (let i = 0; i < (largeView ? 13 : 23); i++) {
    const z = 4.9 - i * .80
    const x = 1.55 + Math.sin(z * .22)
    placed('Step', x - .10 + rng() * .19, z, [.88 + rng() * .28, .76 + rng() * .29, 1], rng() * .23 - .11)
  }
  for (let i = 0; i < 42; i++) {
    const z = 5.5 - rng() * 22, x = 1.5 + Math.sin(z * .22) + (i % 2 ? 1 : -1) * (1.55 + rng() * 7.4)
    if (z > -.48 && z < 3.6 && x > -3.65 && x < .85) continue
    const sparse = i % 4 === 0
    if (set !== 'market' && set !== 'hall' || sparse) placed('Fern', x, z, .46 + rng() * .87, rng() * Math.PI)
    if (i % 2 === 0) placed('Stone', x - .39, z + .36, .33 + rng() ** 2 * 1.11, rng() * Math.PI * 2)
  }

  function trees(name: 'Cedar' | 'Ginkgo' | 'Bamboo', count: number, spread: number) {
    for (let i = 0; i < count; i++) {
      const z = (largeView ? -7 : 2.4) - rng() * (largeView ? 29 : 26)
      const offset = (i % 2 ? -1 : 1) * (spread + rng() * 11)
      placed(name, 1.35 + offset, z, .62 + rng() * .53, rng() * 6.28)
    }
  }
  const pan = new T.Group(), reveal = new T.Group(), waypoint = new T.Group()
  scene.add(pan, reveal, waypoint)
  const copper = new T.MeshStandardMaterial({ color: '#c69b63', metalness: .28, roughness: .46 })
  const pewter = new T.MeshStandardMaterial({ color: '#637974', roughness: .57 })
  const warmWood = new T.MeshStandardMaterial({ color: '#7a5539', roughness: .8 })
  const ink = new T.MeshStandardMaterial({ color: '#35413b', roughness: .83 })
  function beam(w: number, h: number, d: number, x: number, y: number, z: number, mat = warmWood, parent: T.Object3D = scene) {
    return simple(new T.BoxGeometry(w, h, d), mat, x, y, z, parent)
  }
  function line(points: T.Vector3[], color: string, width: number, parent: T.Object3D) {
    return simple(new T.TubeGeometry(new T.CatmullRomCurve3(points), 17, width, 7), new T.MeshStandardMaterial({ color }), 0, 0, 0, parent)
  }
  function basin(x: number, z: number, radius: number) {
    const bottom = terrainHeight(x, z, set) + .15
    simple(new T.CylinderGeometry(radius * 1.06, radius * .94, .19, 25), pewter, x, bottom, z)
    const water = simple(new T.CircleGeometry(radius, 36).rotateX(-Math.PI / 2),
      new T.MeshStandardMaterial({ color: '#62978f', roughness: .22, metalness: .33, emissive: '#233b3b', emissiveIntensity: .29 }), x, bottom + .1, z)
    water.scale.z = .69
    return water
  }
  if (set === 'arrival' || set === 'return') {
    placed('Gateway', -1.32, -.74, 1.10, -.08)
    placed('Rail', 3.65, -2.05, .91, -.27)
    source(.75, 2.41, .70, 22)
    source(-3.52, 2.39, .53, 16)
    if (set === 'arrival') {
      trees('Cedar', 18, 3.25)
      basin(2.96, 1.6, .37)
      placed('Stone', 4.15, -1.15, 1.18, .39)
    }
  } else if (set === 'peaks' || set === 'autumn' || set === 'section') {
    placed('Rail', 2.85, -2.9, 1.12, .02)
    placed('Rail', 5.10, -2.58, 1., -.34)
    placed('Rail', -.95, -2.68, 1.03, .21)
    if (set === 'peaks') {
      placed('Wheel', 2.54, -.54, 1.6, -.23)
      basin(3.84, -5.25, .95)
      basin(-.79, -7.47, 1.23)
      trees('Cedar', 14, 5.2)
    }
    if (set === 'autumn') {
      trees('Ginkgo', 19, 3.5)
      placed('Ginkgo', 4.7, -3.48, .8, .5)
    }
    if (set === 'section') {
      pan.position.set(2.88, .19, -.78)
      const heights = [1.16, .82, .54, .32]
      const colors = ['#667849', '#7e814d', '#9d7d50', '#655742']
      heights.forEach((y, i) => {
        const round = simple(new T.CylinderGeometry(.39 + i * .24, .63 + i * .22, .29, 7),
          new T.MeshStandardMaterial({ color: colors[i], roughness: .91 }), 0, y, 0, pan)
        round.scale.z = .68
        round.rotation.y = -.36
      })
      reveal.position.copy(pan.position)
      beam(.045, 1.92, 1.58, .08, .78, .01, copper, reveal)
      for (let i = 0; i < 5; i++) beam(.052, .035, .62, .11, .46 + i * .20, .12, ink, reveal)
    }
  } else if (set === 'market') {
    placed('Gateway', -1.85, -.63, 1.19, -.10)
    placed('Desk', 2.45, -1.28, .90, .29)
    for (let i = 0; i < 5; i++) placed('Basket', 1.26 + i * .48, -1.42 + (i % 2) * .36, .53 + rng() * .24, i, .81)
    source(.34, 2.28, .48, 24)
    trees('Cedar', 13, 4.1)
  } else if (set === 'rock') {
    for (const [x, z, y, h] of [
      [-3.80,-2.26,.91,3.35], [-3.21,-3.03,1.25,3.75], [-2.62,-4.03,1.42,4.05], [-1.47,-4.85,1.69,4.6],
      [-2.29,-3.36,2.66,2.38], [-.85,-4.35,2.88,2.18], [.48,-5.02,2.94,2.26],
    ]) {
      placed('Stone', x!, z!, [1.93, h!, 1.56], x! * .18, y)
    }
    placed('Desk', -1.42, .15, 1.15, 0)
    basin(2.77, -1.29, .48)
    placed('Stone', 3.94, -3.1, 1.78, -.71)
    source(.54, 2.25, -.19, 18)
    trees('Cedar', 16, 3.9)
  } else if (set === 'veranda' || set === 'hall') {
    placed(set === 'hall' ? 'Hall' : 'Gateway', set === 'hall' ? .94 : -1.02, set === 'hall' ? -3.53 : -.89, 1.28, -.09)
    placed('Rail', 3.61, -.8, .93, .24)
    source(.69, 2.32, .25, 17)
    source(-3.5, 2.2, -.26, 13)
    if (set === 'hall') {
      placed('Hall', 6.8, -10.65, .91, -.18)
      placed('Stone', 3.97, -2.25, .68, .17)
    } else {
      placed('Desk', 2.1, -.78, .72, .31)
      for (let i = 0; i < 3; i++) placed('Basket', 1.78 + i * .37, -.81, .49, 0, .66)
    }
    trees('Cedar', set === 'hall' ? 13 : 24, set === 'hall' ? 5.4 : 4.12)
  } else if (set === 'field' || set === 'canopy' || set === 'edge') {
    trees('Cedar', 26, 3.36)
    placed('Cedar', 4.22, -4.91, 1.29, .57)
    placed('Desk', 2.56, -1.18, 1.0, -.18)
    placed('Wheel', 2.66, -1.18, .83, -.09, .91)
    placed('Rail', 4.2, -3, 1.15, .24)
    if (set === 'edge') {
      basin(2.97, 1.26, .58)
      placed('Stone', 2.94, -2.81, 1.33, .8)
    }
    source(.84, 2.31, -.34, 12)
  } else if (set === 'tea') {
    for (let r = 0; r < 9; r++) {
      for (let i = 0; i < 15; i++) {
        const x = 2.7 + i * .93, z = -3.5 - r * 1.64 + Math.sin(i * .43) * .63
        placed('Tea', x, z, [.60 + (i % 2) * .095, .85, .77], -.23 + .19 * Math.sin(i * .41))
      }
    }
    placed('Basket', 2.84, -.46, 1.05, -.28)
    placed('Rail', 3.82, -2.4, .97, .2)
    pan.position.set(2.77, .51, -.67)
    beam(.06, .71, .07, 0, .27, 0, warmWood, pan)
    beam(.43, .22, .035, .04, .57, 0, copper, pan)
  } else if (set === 'snag') {
    trees('Cedar', 16, 4.2)
    placed('Snag', 3.35, -3.06, 1.43, -.24)
    placed('Rail', 2.67, -.99, .97, -.02)
    placed('Rail', 4.55, -1.45, .80, .48)
    pan.position.set(2.04, .6, -.17)
    beam(.72, .46, .063, 0, .04, 0, copper, pan)
    beam(.052, .71, .09, 0, -.22, -.02, warmWood, pan)
  } else if (set === 'bamboo' || set === 'ginkgo') {
    trees(set === 'bamboo' ? 'Bamboo' : 'Ginkgo', set === 'bamboo' ? 30 : 14, 3.02)
    if (set === 'bamboo') {
      placed('Bamboo', 3.88, -1.90, 1.43, .58)
      placed('Bamboo', 2.96, -4.89, 1.39, -.19)
    } else {
      placed('Ginkgo', 3.61, -2.8, 1.47, -.24)
      placed('Rail', 3.87, -.87, 1.12, -.15)
    }
    reveal.position.set(2.94, .52, -.09)
    beam(2.02, .16, .94, 0, -.4, .08, warmWood, reveal)
    beam(1.94, .56, .12, 0, -.06, -.29, ink, reveal)
    line([new T.Vector3(-.85,.18,.02), new T.Vector3(-.57,-.21,.29), new T.Vector3(.16,-.22,.33),
      new T.Vector3(.80,.18,.22)], set === 'bamboo' ? '#cbb57c' : '#c19b63', .038, reveal)
    line([new T.Vector3(.32,-.17,.18), new T.Vector3(.45,-.07,.1), new T.Vector3(.57,.27,.04)], '#8b9d59', .032, reveal)
  }
  if (['rock', 'veranda', 'field', 'edge'].includes(set)) {
    waypoint.position.set(2.02, .12, -.02)
    beam(.085, .96, .1, 0, .44, 0, warmWood, waypoint)
    const indicator = new T.MeshStandardMaterial({ color: '#d6bb7a', emissive: '#ae803f', emissiveIntensity: .42, roughness: .84 })
    beam(.36, .19, .062, -.045, .90, .055, indicator, waypoint)
    const tip = simple(new T.ConeGeometry(.145, .25, 3), indicator, .215, .90, .056, waypoint)
    tip.rotation.z = -Math.PI / 2
    tip.rotation.x = Math.PI / 2
    const hit = simple(new T.PlaneGeometry(.69, .55), new T.MeshBasicMaterial({
      colorWrite: false, depthWrite: false, transparent: true,
    }), .09, .89, .119, waypoint)
    hit.userData.action = 'advance'
    waypoint.userData.actionMesh = hit
    const glow = new T.PointLight('#f4c777', 3.1, 2.8, 2)
    glow.position.set(.1, .93, .18)
    waypoint.add(glow)
  }

  // The scene owns instance matrices and local meshes. Geometry and materials from the GLB stay shared.
  const batches: T.InstancedMesh[] = []
  const transform = new T.Matrix4()
  for (const [name, positions] of placements) {
    const source = library.getObjectByName(name)
    if (!source) continue
    source.traverse(object => {
      if (!(object instanceof T.Mesh)) return
      let material = object.material
      if (name === 'Step' && material instanceof T.MeshStandardMaterial) {
        const lightSlate = material.clone()
        lightSlate.roughness = largeView ? .91 : .78
        if (lightSlate.map) {
          lightSlate.bumpMap = lightSlate.map
          lightSlate.bumpScale = .055
          lightSlate.map = null
          lightSlate.color.set(largeView ? '#798074' : '#646c62')
        } else lightSlate.color.lerp(new T.Color('#828675'), .12)
        nativeMaterial.add(lightSlate)
        material = lightSlate
      }
      const instances = new T.InstancedMesh(object.geometry, material, positions.length)
      instances.receiveShadow = true
      instances.castShadow = name !== 'Fern' && name !== 'Tea'
      positions.forEach((at, i) => instances.setMatrixAt(i, transform.multiplyMatrices(at.matrix, object.matrixWorld)))
      scene.add(instances)
      batches.push(instances)
    })
  }
  for (const object of scene.children) {
    if (object instanceof T.Mesh && !(object instanceof T.InstancedMesh)) {
      nativeGeometry.add(object.geometry)
      if (!Array.isArray(object.material)) nativeMaterial.add(object.material)
    }
  }
  const contacts: Contact[] = [
    { x: -2.94, z: .43, width: .91, depth: .82 },
    { x: .44, z: .49, width: .88, depth: .73 },
    { x: 1.03, z: 1.29, width: .71, depth: .52 },
  ]
  const footprints: Partial<Record<Prefab, [number, number]>> = {
    Cedar: [1.89, 1.58], Snag: [2.81, 2.56], Ginkgo: [2.52, 2.32],
    Stone: [1.5, 1.24], Step: [2.20, 1.03], Desk: [2.73, 1.23],
    Rail: [2.27, .43], Bamboo: [1.04, .93], Tea: [1.2, .86],
    Gateway: [5.25, 3.28], Hall: [5.42, 3.46],
  }
  for (const [name, positions] of placements) {
    const footprint = footprints[name]
    if (!footprint) continue
    for (const at of positions) {
      const { x, z } = at.position
      if (Math.abs(x) > 8.3 || z < -13) continue
      contacts.push({ x, z, width: at.scale.x * footprint[0], depth: at.scale.z * footprint[1], angle: at.rotation.y })
    }
  }
  const disposeContacts = addContacts(scene, contacts, (x, z) => terrainHeight(x, z, set))
  function dispose() {
    disposeContacts()
    airLight.dispose()
    for (const batch of batches) batch.dispose()
    nativeGeometry.forEach(value => value.dispose())
    nativeMaterial.forEach(value => value.dispose())
    background.dispose()
    grain.dispose()
    sun.shadow.dispose()
    scene.clear()
  }
  return { scene, pan, reveal, waypoint, largeView, dispose, ground: (x: number, z: number) => terrainHeight(x, z, set) }
}
