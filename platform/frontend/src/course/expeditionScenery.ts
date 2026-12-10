import * as T from 'three'
import { expeditionStops } from './expedition'
import { barkTexture } from './forestPassage'

type Ground = (x: number, z: number) => number
type Trail = (z: number) => number

export function buildExpeditionScenery(ground: Ground, trail: Trail) {
  const group = new T.Group()
  let seed = 1013
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  const material = (color: string, roughness = .93) => new T.MeshStandardMaterial({ color, roughness })
  const bark = barkTexture()
  const cedar = new T.MeshStandardMaterial({ color: '#998478', map: bark, bumpMap: bark, bumpScale: .075, roughness: .91 })
  const endGrain = material('#9d754e')
  const damp = material('#6c7065', .71)
  const moss = material('#545f37')
  const leaf = material('#5b6935')
  leaf.side = T.DoubleSide
  const tiles = material('#323d37')
  const wood = material('#573a2b')
  const trim = material('#8c6343')
  const post = new T.BoxGeometry(1, 1, 1)
  const root = new T.CylinderGeometry(.13, .34, 1, 6)
  const up = new T.Vector3(0, 1, 0)
  const stone = new T.IcosahedronGeometry(1, 1)
  const canopyMesh = new T.IcosahedronGeometry(1, 2)
  const canopy = material('#3d542f')
  const tmp = new T.Object3D()
  const tint = new T.Color()
  const cast = <M extends T.Mesh>(mesh: M) => { mesh.castShadow = mesh.receiveShadow = true; return mesh }

  function box(parent: T.Group, mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = cast(new T.Mesh(post, mat))
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    parent.add(mesh)
    return mesh
  }

  function timber(parent: T.Group, a: T.Vector3, b: T.Vector3, width: number, mat: T.Material, geometry: T.BufferGeometry = root) {
    const piece = cast(new T.Mesh(geometry, mat))
    const direction = b.clone().sub(a)
    piece.position.copy(a).lerp(b, .5)
    piece.scale.set(width, direction.length(), width)
    piece.quaternion.setFromUnitVectors(up, direction.normalize())
    parent.add(piece)
  }

  function roof(parent: T.Group, y: number, width: number, length: number, depth: number) {
    const canopy = new T.Group()
    canopy.position.y = y
    const ribs = new T.InstancedMesh(new T.CylinderGeometry(.043, .047, 1, 5), tiles, 88)
    const direction = new T.Vector3()
    for (const side of [-1, 1]) {
      const eave = box(canopy, tiles, 0, depth * .48, side * length * .52, width, .13, Math.hypot(depth, length))
      eave.rotation.x = side * Math.atan2(depth, length)
      for (let i = 0; i < 44; i++) {
        const x = (i / 43 - .5) * width
        tmp.position.set(x, depth * .51 + .07, side * length * .52)
        tmp.quaternion.setFromUnitVectors(up, direction.set(0, depth, -side * length).normalize())
        tmp.scale.set(1, Math.hypot(depth, length) + .06, 1)
        tmp.updateMatrix()
        ribs.setMatrixAt(i + (side === 1 ? 44 : 0), tmp.matrix)
      }
      box(canopy, trim, 0, -.03, side * length, width + .2, .12, .14)
    }
    box(canopy, tiles, 0, depth + .075, 0, width + .24, .18, .22)
    canopy.add(cast(ribs))
    parent.add(canopy)
  }

  function shelter(x: number, z: number, large = false) {
    const building = new T.Group()
    building.position.set(x, ground(x, z), z)
    const w = large ? 7.8 : 4.6, d = large ? 3.5 : 2.45, h = large ? 3.6 : 2.7
    box(building, damp, 0, -.06, 0, w + .7, .26, d + .38)
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) box(building, wood, side * w * .46, h / 2, end * d * .44, .2, h, .21)
      box(building, trim, 0, h - .25, side * d * .47, w, .28, .27)
      box(building, wood, side * w * .46, h - .25, 0, .23, .27, d)
    }
    if (large) {
      box(building, wood, 0, h * .43, -d * .41, w - .4, h * .85, .2)
      for (let i = -5; i <= 5; i++) box(building, trim, i * .61, h * .45, -d * .38, .075, h * .82, .11)
      for (let i = 0; i < 4; i++) box(building, damp, 0, i * .06, d * .64 - i * .18, w * .55, .18, .49)
      roof(building, h + 1.25, w * .65, d * .48, .68)
    }
    roof(building, h, w + .9, d * .61, .75)
    group.add(building)
  }

  shelter(trail(17) + 3.4, 17)
  shelter(trail(-4) + 2.7, -4)
  shelter(trail(-50) + 5.6, -50, true)
  shelter(trail(-131) + 3.9, -131)

  // The near field gets jagged stone, separate root flares, and irregular fern silhouettes.
  const gravel = new T.InstancedMesh(stone, damp, 430)
  const mossCover = new T.InstancedMesh(stone, moss, 126)
  for (let i = 0; i < gravel.count; i++) {
    const z = 24 - random() * 158, x = trail(z) + (i % 2 ? -1 : 1) * (1.12 + random() ** 2 * 6.9)
    const size = .07 + random() ** 2.4 * .78
    tmp.position.set(x, ground(x, z) + size * .12, z)
    tmp.rotation.set(random(), random() * 6.3, random())
    tmp.scale.set(size * (1 + random()), size * .54, size * (1 + random()))
    tmp.updateMatrix()
    gravel.setMatrixAt(i, tmp.matrix)
    gravel.setColorAt(i, tint.set('#515a54').lerp(new T.Color('#d6d0aa'), random() * .8))
    if (i < mossCover.count) {
      tmp.position.y += size * .31
      tmp.scale.multiplyScalar(.79)
      tmp.updateMatrix()
      mossCover.setMatrixAt(i, tmp.matrix)
    }
  }
  group.add(cast(gravel), cast(mossCover))

  const fernVertices: number[] = []
  for (let i = 1; i < 7; i++) {
    const t = i / 7
    const mx = Math.sin(t * 1.56) * .21
    const span = Math.sin(t * 3.07) * .16
    for (const side of [-1, 1]) {
      fernVertices.push(mx, t - .055, 0, mx + span * side, t + .105, .04, mx + span * side * .55, t + .017, .035)
      fernVertices.push(mx, t - .055, 0, mx + span * side * .55, t + .017, .035, mx + .014 * side, t + .035, 0)
    }
  }
  fernVertices.push(-.015, 0, 0, .024, 0, 0, .21, .98, 0, -.015, 0, 0, .21, .98, 0, .18, .83, 0)
  const fern = new T.BufferGeometry()
  fern.setAttribute('position', new T.Float32BufferAttribute(fernVertices, 3))
  fern.computeVertexNormals()
  const fronds = new T.InstancedMesh(fern, leaf, 780)
  let index = 0
  for (let plant = 0; plant < 130; plant++) {
    const z = 14 - random() * 145
    const side = plant % 2 ? -1 : 1
    const x = trail(z) + side * (1.5 + random() * 4)
    const height = .32 + random() * .62
    for (let f = 0; f < 6; f++) {
      tmp.position.set(x, ground(x, z) + .07, z)
      tmp.rotation.set(.45 + random() * .58, 0, 0)
      tmp.rotateOnWorldAxis(up, f * 1.12 + plant * .7)
      tmp.scale.set(height * 1.25, height * (.7 + random() * .44), 1)
      tmp.updateMatrix()
      fronds.setMatrixAt(index, tmp.matrix)
      fronds.setColorAt(index++, tint.set('#334825').lerp(new T.Color('#b2a05b'), random() * .6))
    }
  }
  group.add(fronds)

  function oldTree(x: number, z: number, h: number, width: number, live: boolean) {
    const stem = new T.CylinderGeometry(.18, .65, h, 18, 7)
    const vertices = stem.attributes.position!
    for (let i = 0; i < vertices.count; i++) {
      const px = vertices.getX(i), py = vertices.getY(i) + h / 2, pz = vertices.getZ(i)
      const angle = Math.atan2(pz, px)
      const groove = 1 + Math.sin(angle * 8 + py * .22) * .19 + Math.cos(angle * 5 - py * .22) * .11
      vertices.setXYZ(i, px * groove * width + Math.sin(py * .58) * .18, py + Math.sin(angle * 4) * .12, pz * groove * width)
    }
    stem.computeVertexNormals()
    const tree = new T.Group()
    const base = ground(x, z) - .12
    tree.position.set(x, base, z)
    tree.add(cast(new T.Mesh(stem, cedar)))
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.12 + z, spread = (1.1 + random() * .7) * width
      const dx = Math.cos(angle) * spread, dz = Math.sin(angle) * spread
      timber(tree, new T.Vector3(dx, ground(x + dx, z + dz) - base + .055, dz), new T.Vector3(0, .42 + random() * .5, 0), width * 1.18, cedar)
      if (live || i < 3) {
        const by = h * (.56 + i * .061)
        const tip = new T.Vector3(dx * .9, by + 1 + random(), dz * .9)
        timber(tree, new T.Vector3(0, by, 0), tip, width * .56, cedar)
        if (live && z > -90) {
          const crown = cast(new T.Mesh(canopyMesh, canopy))
          crown.position.copy(tip)
          crown.scale.set(.93 + random() * .84, .37 + random() * .66, .88 + random() * .5)
          crown.rotation.y = angle
          tree.add(crown)
        }
      }
    }
    group.add(tree)
  }

  for (let i = 0; i < 12; i++) {
    const z = -3 - i * 3.75
    const x = trail(z) + (i % 2 ? 1 : -1) * (3.8 + random() * 1.6)
    oldTree(x, z, 10 + random() * 7, .81 + random() * .52, true)
  }
  const oldZ = -91.4, oldX = trail(oldZ) + 3.4
  oldTree(oldX, oldZ, 7.2, 2.52, false)
  const fence = new T.Group()
  fence.position.set(oldX, ground(oldX, oldZ), oldZ)
  for (let i = -2; i <= 2; i++) box(fence, wood, i * .94, .48, 2.05, .13, 1.28, .15)
  for (const y of [.37, .83]) box(fence, trim, 0, y, 2.07, 4.15, .12, .12)
  group.add(fence)
  const log = new T.CylinderGeometry(.52, .59, 1, 14, 2)
  for (const z of [-20, -36, -98]) {
    const x = trail(z) + 4.25
    const fallen = new T.Group()
    fallen.position.set(x, ground(x, z) + .29, z)
    timber(fallen, new T.Vector3(-1.6, -.05, .21), new T.Vector3(2.2, .17, -.8), 1, cedar, log)
    const cap = new T.Mesh(new T.SphereGeometry(.47, 12, 5), endGrain)
    cap.scale.set(.08, 1, 1)
    cap.position.set(-1.6, -.05, .21)
    fallen.add(cap)
    group.add(fallen)
  }

  const shrub = new T.InstancedMesh(stone, material('#818b58'), 288)
  for (let i = 0; i < shrub.count; i++) {
    const row = Math.floor(i / 24), c = i % 24
    const z = -74 - row * 1.12 + Math.sin(c * .25) * 1.15
    const x = trail(z) + 2.5 + c * .65
    tmp.position.set(x, ground(x, z) + .29, z)
    tmp.rotation.set(.1, random() * 6, .12)
    tmp.scale.set(.48 + random() * .19, .33 + random() * .18, .54 + random() * .22)
    tmp.updateMatrix()
    shrub.setMatrixAt(i, tmp.matrix)
    shrub.setColorAt(i, tint.set('#497943').lerp(new T.Color('#bbc776'), random()))
  }
  group.add(shrub)

  const cane = material('#7c8a44', .62), joint = material('#5b6436')
  const bamboo = new T.InstancedMesh(new T.CylinderGeometry(.06, .09, 1, 6), cane, 112)
  const knots = new T.InstancedMesh(new T.CylinderGeometry(.085, .092, .039, 6), joint, bamboo.count * 6)
  for (let i = 0; i < bamboo.count; i++) {
    const z = -105 - random() * 12, x = trail(z) + 2.9 + random() ** 1.2 * 9
    const base = ground(x, z), h = 3.5 + random() * 5, bend = (random() - .5) * .17
    tmp.position.set(x, base + h * .48, z)
    tmp.rotation.set(0, 0, bend)
    tmp.scale.set(1, h, 1)
    tmp.updateMatrix()
    bamboo.setMatrixAt(i, tmp.matrix)
    bamboo.setColorAt(i, tint.set('#748453').lerp(new T.Color('#e3d388'), random()))
    for (let k = 0; k < 6; k++) {
      const y = h * (k / 7 + .09)
      tmp.position.set(x - Math.sin(bend) * (y - h * .48), base + y, z)
      tmp.scale.setScalar(1)
      tmp.updateMatrix()
      knots.setMatrixAt(i * 6 + k, tmp.matrix)
    }
  }
  group.add(bamboo, knots)
  const golden = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), material('#c1a45c'), 55)
  const gx = trail(-121) + 3, gy = ground(gx, -121)
  for (let k = 0; k < 4; k++) oldTree(gx + k * .3, -121 + k * .2, 5.8 + k * .65, .75 + k * .07, true)
  for (let i = 0; i < golden.count; i++) {
    const angle = random() * 6.28, radius = 1 + random() * 3
    tmp.position.set(gx + Math.cos(angle) * radius, gy + 6.2 + random() * 3.7 - radius * .27, -121 + Math.sin(angle) * radius)
    tmp.scale.set(.47 + random(), .4 + random() * .48, .51 + random())
    tmp.rotation.set(random(), random() * Math.PI, random())
    tmp.updateMatrix()
    golden.setMatrixAt(i, tmp.matrix)
    golden.setColorAt(i, tint.set('#a06629').lerp(new T.Color('#f2d578'), random()))
  }
  group.add(cast(golden))

  for (const stop of expeditionStops) {
    const x = trail(stop.z) + stop.x + 1.3, z = stop.z - .8
    if (['01', '05', '07', '10', '11'].includes(stop.code)) {
      const deck = new T.Group()
      deck.position.set(x, ground(x, z), z)
      for (let i = -3; i <= 3; i++) box(deck, trim, i * .49, .08, 0, .46, .14, 2.9)
      group.add(deck)
    }
  }
  return group
}
