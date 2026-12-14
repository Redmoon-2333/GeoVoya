import * as T from 'three'
import type { TrailKind } from './trailTypes'

type Point = [number, number, number]
type Shape = { geometry: T.BufferGeometry; color: T.Color; matrix: T.Matrix4 }
const up = new T.Vector3(0, 1, 0)
const tau = 2 * Math.PI
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

// Bake veins, basket weave and individual needles into one draw call per specimen.
class Workshop {
  readonly root = new T.Group()
  readonly shapes: { node: T.Object3D; geometry: T.BufferGeometry; color: T.Color }[] = []
  readonly box = new T.BoxGeometry(1, 1, 1)
  readonly ring = new T.TorusGeometry(1, .023, 5, 48)
  readonly rod = new T.CylinderGeometry(1, 1, 1, 6)
  readonly tip = new T.CylinderGeometry(.12, 1, 1, 6)

  form(parent: T.Object3D, geometry: T.BufferGeometry, tint: string) {
    const node = new T.Object3D()
    parent.add(node)
    this.shapes.push({ node, geometry, color: new T.Color(tint) })
    return node
  }
  strip(parent: T.Object3D, a: T.Vector3, b: T.Vector3, width: number, tint: string, tapered = false) {
    const stem = this.form(parent, tapered ? this.tip : this.rod, tint)
    stem.position.lerpVectors(a, b, .5)
    const direction = new T.Vector3().subVectors(b, a)
    stem.scale.set(width, direction.length(), width)
    stem.quaternion.setFromUnitVectors(up, direction.normalize())
    return stem
  }
  oval(parent: T.Object3D, rx: number, rz: number, y: number, tint: string) {
    const rim = this.form(parent, this.ring, tint)
    rim.position.y = y
    rim.rotation.x = Math.PI / 2
    rim.scale.set(rx, rz, .7)
  }
  block(parent: T.Object3D, p: Point, size: Point, tint: string) {
    const box = this.form(parent, this.box, tint)
    box.position.set(...p)
    box.scale.set(...size)
    return box
  }
  finish(): T.Mesh {
    this.root.updateMatrixWorld(true)
    const xyz: number[] = [], rgb: number[] = [], normals: number[] = []
    const xyzPt = new T.Vector3(), normal = new T.Vector3(), tint = new T.Color(), vertexTint = new T.Color(), nMatrix = new T.Matrix3()
    const geometries = new Set<T.BufferGeometry>([this.box, this.ring, this.rod, this.tip])
    const append = ({ geometry, color, matrix }: Shape) => {
      geometries.add(geometry)
      const pos = geometry.getAttribute('position'), ns = geometry.getAttribute('normal'), colors = geometry.getAttribute('color')
      nMatrix.getNormalMatrix(matrix)
      const faces = geometry.index
      for (let i = 0; i < (faces?.count ?? pos.count); i++) {
        const j = faces ? faces.getX(i) : i
        xyzPt.fromBufferAttribute(pos, j).applyMatrix4(matrix)
        normal.fromBufferAttribute(ns, j).applyNormalMatrix(nMatrix)
        tint.copy(color)
        if (colors) tint.multiply(vertexTint.fromBufferAttribute(colors, j))
        xyz.push(xyzPt.x, xyzPt.y, xyzPt.z); normals.push(normal.x, normal.y, normal.z); rgb.push(tint.r, tint.g, tint.b)
      }
    }
    for (const item of this.shapes) append({ ...item, matrix: item.node.matrixWorld })
    for (const g of geometries) g.dispose()
    const result = new T.BufferGeometry()
    result.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    result.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    result.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    result.computeBoundingSphere()
    const mesh = new T.Mesh(result, new T.MeshStandardMaterial({
      vertexColors: true, roughness: .91, metalness: 0, side: T.DoubleSide,
      emissive: '#282015', emissiveIntensity: .10,
    }))
    mesh.castShadow = mesh.receiveShadow = true
    mesh.userData.privateGeometry = mesh.userData.privateMaterial = true
    return mesh
  }
}

function basket(w: Workshop) {
  const g = w.root
  const body = w.form(g, new T.CylinderGeometry(1, .83, 1, 40), '#a07c4c')
  body.position.y = -.045; body.scale.set(.59, .27, .42)
  for (let n = -8; n <= 8; n++) {
    const f = n / 9, edge = Math.sqrt(1 - f * f)
    w.strip(g, v(f * .57, .087, -edge * .39), v(f * .57, .087, edge * .39), .011, n % 2 ? '#d3b783' : '#bd9c63')
    w.strip(g, v(-edge * .57, .098, f * .39), v(edge * .57, .098, f * .39), .008, n % 2 ? '#cfaa72' : '#b99a64')
  }
  for (let i = 0; i < 3; i++) w.oval(g, .58 + i * .005, .41 + i * .005, .095 + i * .019, i === 1 ? '#7f582e' : '#d3aa6d')
}

function botanicalMount(w: Workshop) {
  const support = new T.Group()
  support.position.set(0, .05, .31)
  support.rotation.x = -.69
  w.root.add(support)
  for (const x of [-.34, .34]) {
    w.strip(w.root, v(x, -.17, -.49), v(x, .84, -.46), .034, '#89663d')
    w.strip(w.root, v(x, -.16, .21), v(x, .84, -.46), .034, '#ab8555')
  }
  w.block(support, [0, .56, -.029], [1.06, 1.18, .065], '#957349')
  w.block(support, [0, .56, .008], [1.01, 1.13, .01], '#ded9be')
  for (const x of [-.48, .48]) w.strip(support, v(x, .015, .021), v(x, 1.10, .021), .003, '#b1a383')
  const cut = new T.Group()
  cut.position.set(0, .04, .055)
  support.add(cut)
  return cut
}

function lanceOutline(): [number, number][] {
  const points: [number, number][] = []
  for (let j = 0; j <= 8; j++) { const f = j / 8; points.push([.5 * Math.sin(Math.PI * f) ** .82, f]) }
  for (let j = 7; j > 0; j--) { const f = j / 8; points.push([-.5 * Math.sin(Math.PI * f) ** .82, f]) }
  return points
}
const lobes: [number, number][] = [
  [0, 0], [.23, .11], [.42, .32], [.57, .49], [.25, .40], [.31, .57], [.47, .79],
  [.18, .62], [.13, .70], [0, 1], [-.13, .70], [-.18, .62], [-.47, .79],
  [-.31, .57], [-.25, .40], [-.57, .49], [-.42, .32], [-.23, .11],
]

function foldedLeaf(outline: [number, number][], tooth: boolean) {
  const edge: [number, number][] = []
  outline.forEach(([x, y], i) => {
    edge.push([x, y])
    if (tooth) {
      const next = outline[(i + 1) % outline.length]!
      edge.push([x * .52 + next[0] * .48 + Math.sign(x) * .018, y * .52 + next[1] * .48 + .012])
    }
  })
  const p = [0, .37, .075], colors = [1.0, 1.02, .94], indices: number[] = []
  for (const [x, y] of edge) {
    p.push(x, y, .024 * Math.sin(9 * y + 3 * x) + .023 * y)
    const light = .87 + .20 * y + .05 * x
    colors.push(light, light, light * .92)
  }
  for (let i = 0; i < edge.length; i++) indices.push(0, i + 1, 1 + ((i + 1) % edge.length))
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3)); geom.setIndex(indices); geom.computeVertexNormals()
  return geom
}

function leafySpecimen(w: Workshop, variant: number, branch?: T.Group) {
  const mount = branch ?? (variant === 7 ? w.root : botanicalMount(w))
  const start = v(-.27, .015, .018), end = v(.20, .97, .021)
  w.strip(mount, start, end, variant === 7 ? .029 : .017, '#7d6444', true)
  const along = (t: number) => start.clone().lerp(end, t)
  if (variant === 0 || variant === 7) {
    const blade = foldedLeaf([[0, 0], [.45, .23], [.28, .70], [0, 1], [-.28, .70], [-.45, .23]], false)
    for (let j = 0; j < 9; j++) {
      const sign = j % 2 ? 1 : -1, t = .20 + j * .079, base = along(t)
      const tip = base.clone().add(v(sign * (.36 - t * .16), .15 + .06 * t, .024 * (j % 3)))
      w.strip(mount, base, tip, .0095, '#98804d', true)
      const direction = tip.clone().sub(base).normalize(), lateral = v(direction.y, -direction.x, 0).normalize()
      for (let i = 0; i < 29; i++) {
        const f = i / 29, az = i * 2.39996 + j
        const needle = w.form(mount, blade, ['#597a44', '#91a951', '#728c44', '#799749'][i % 4]!)
        needle.position.copy(base).lerp(tip, f)
        const growth = direction.clone().multiplyScalar(.62).addScaledVector(lateral, Math.cos(az))
        growth.z += .58 * Math.sin(az)
        needle.quaternion.setFromUnitVectors(up, growth.normalize())
        needle.scale.set(.030 * (1 - f * .36), .094 * (1 - f * .45), .15)
      }
    }
    return
  }
  const palm = variant === 1
  const blade = foldedLeaf(palm ? lobes : lanceOutline(), palm)
  const drawLeaf = (a: T.Vector3, angle: number, width: number, height: number, n: number) => {
    const leaf = w.form(mount, blade, ['#698c48', '#73954f', '#92a95d', '#799b53'][n % 4]!)
    leaf.position.copy(a); leaf.rotation.z = angle; leaf.scale.set(width, height, .46)
    w.strip(leaf, v(0, .005, .032), v(0, .38, .086), .008, '#c2c785')
    w.strip(leaf, v(0, .38, .086), v(0, .98, .027), .006, '#b7c27b', true)
    for (const s of [-1, 1]) {
      if (palm) {
        w.strip(leaf, v(0, .05, .05), v(s * .46, .47, .044), .007, '#b6bd78', true)
        w.strip(leaf, v(0, .10, .05), v(s * .40, .74, .045), .007, '#b6bd78', true)
      } else for (const h of [.28, .49]) w.strip(leaf, v(0, h, .066), v(s * .35, h + .20, .037), .006, '#aab76e', true)
    }
  }
  if (palm) {
    for (let i = 0; i < 3; i++) {
      const sign = i % 2 ? 1 : -1, stem = along(.24 + .27 * i)
      const leafBase = stem.clone().add(v(sign * .080, .045, .019 + .010 * i))
      w.strip(mount, stem, leafBase, .010, '#b28b5e')
      drawLeaf(leafBase, -sign * (i === 2 ? .49 : .84), .49, .39, i)
    }
  } else {
    // The paired leaflets all share one rachis, with a terminal leaflet at its tip.
    for (let j = 0; j < 4; j++) for (const s of [-1, 1]) {
      const base = along(.24 + j * .163 + (s > 0 ? .008 : 0)); base.z += .019
      drawLeaf(base, -s * (.97 - .06 * j), .137 - j * .008, .325 - j * .019, j + (s > 0 ? 1 : 0))
    }
    drawLeaf(along(.83), -.19, .125, .23, 2)
  }
}

function nutShell(walnut: boolean) {
  const lon = walnut ? 40 : 18, lat = walnut ? 14 : 10, positions: number[] = [], colors: number[] = [], faces: number[] = []
  const warm = new T.Color(walnut ? '#aa8051' : '#e3d3a4')
  const groove = new T.Color(walnut ? '#64442c' : '#baac85'), color = new T.Color()
  for (let y = 0; y <= lat; y++) for (let x = 0; x <= lon; x++) {
    const a = tau * x / lon, t = Math.PI * y / lat, wave = Math.sin(t)
    const ridge = .5 + .5 * Math.cos(a * (walnut ? 10 : 2) + (walnut ? .61 * Math.sin(3 * t + a * 2) : 0))
    const furrow = walnut ? ridge ** 4 : ridge ** 16
    const radius = wave ** (walnut ? .90 : 1.14) * (1 - (walnut ? .105 : .035) * furrow)
    positions.push(Math.cos(a) * radius, -Math.cos(t), Math.sin(a) * radius)
    color.copy(warm).lerp(groove, (walnut ? .85 : .45) * furrow).multiplyScalar(.93 + .07 * Math.cos(a + t))
    colors.push(color.r, color.g, color.b)
    if (x < lon && y < lat) { const i = y * (lon + 1) + x; faces.push(i, i + lon + 1, i + 1, i + 1, i + lon + 1, i + lon + 2) }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3)); geometry.setIndex(faces); geometry.computeVertexNormals()
  return geometry
}

function stallProduce(w: Workshop, kind: TrailKind, variant: number) {
  basket(w)
  if (kind === 'plant') {
    const blade = foldedLeaf(lanceOutline(), false)
    for (let i = 0; i < 65; i++) {
      const a = i * 2.39996, f = Math.sqrt((i + .5) / 65)
      const leaf = w.form(w.root, blade, ['#526a43', '#7e8c56', '#687b4a', '#88925c', '#667846'][i % 5]!)
      leaf.position.set(Math.cos(a) * f * .34, .135 + (1 - f) * .067 + (i % 3) * .007, Math.sin(a) * f * .25)
      leaf.rotation.order = 'YXZ'; leaf.rotation.set(-1.13 + .13 * Math.sin(i), a * 2.5, .32 * Math.cos(i))
      leaf.scale.set(.039 + (i % 4) * .003, .17 + (i % 7) * .017, .21)
    }
  } else if (variant === 4) {
    const bundle = new T.Group()
    bundle.position.set(-.30, .142, .025); bundle.rotation.y = -.19; w.root.add(bundle)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.40, z = .105 * Math.cos(a), y = .050 + Math.sin(a) * .045, end = .59 + .055 * Math.sin(i * 3.41)
      const base = v(0, y, z), tip = v(end, y + .072 * Math.sin(i + .4), z * 1.33)
      w.strip(bundle, base, tip, .033 + .015 * ((i % 3) / 2), ['#b28b55', '#c4a36b', '#d2ae74'][i % 3]!, true)
      for (const s of [-1, 1]) w.strip(bundle, base.clone().add(v(0, .02, .009 * s)), tip, .0045, '#e0c188', true)
    }
    for (const x of [.14, .19]) {
      const tie = w.form(bundle, w.ring, '#8a7548'); tie.position.set(x, .052, 0)
      tie.rotation.y = Math.PI / 2; tie.scale.set(.13, .09, .48)
    }
  } else {
    const walnut = variant === 5, geom = nutShell(walnut), count = walnut ? 9 : 14
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, f = Math.sqrt((i + .35) / count), seed = w.form(w.root, geom, '#ffffff')
      seed.position.set(Math.cos(a) * f * .42, .136 + (walnut ? .084 : .043), Math.sin(a) * f * .266)
      seed.rotation.set(walnut ? .35 * Math.cos(i) : 1.18 + .17 * Math.cos(i), a, .18 * Math.sin(i))
      const n = 1 + .10 * Math.sin(i * 4.6)
      seed.scale.set(walnut ? .093 * n : .052 * n, walnut ? .103 * n : .104 * n, walnut ? .089 * n : .042 * n)
    }
  }
}

function weatheredTrunk(w: Workshop) {
  const rings = 28, vertical = 21, positions: number[] = [], colors: number[] = [], indices: number[] = []
  const dark = new T.Color('#5d5042'), silver = new T.Color('#ada486'), shade = new T.Color()
  function surface(t: number, a: number, lift = 0): Point {
    const grain = Math.sin(a * 11 + t * 2.2 + Math.sin(a * 3 - t * 3))
    const buttress = Math.max(0, Math.cos(a * 5 + .4)) ** 3 * Math.exp(-t * 14)
    const r = .187 * (1 - .49 * t) + .12 * buttress + .009 * grain + .008 * Math.sin(a * 3 + t * 4) + lift
    const y = -.14 + t * 2.25 + t ** 10 * (.065 * Math.sin(a * 3) + .025 * Math.sin(a * 7))
    return [r * Math.cos(a) + .056 * Math.sin(t * 2), y, r * Math.sin(a) - .037 * t]
  }
  for (let j = 0; j <= vertical; j++) for (let i = 0; i <= rings; i++) {
    const t = j / vertical, a = tau * i / rings
    const grain = .5 + .5 * Math.sin(a * 11 + t * 2.2 + Math.sin(a * 3 - t * 3))
    positions.push(...surface(t, a))
    shade.copy(dark).lerp(silver, .14 + .78 * grain); colors.push(shade.r, shade.g, shade.b)
    if (i < rings && j < vertical) { const n = j * (rings + 1) + i; indices.push(n, n + rings + 1, n + 1, n + 1, n + rings + 1, n + rings + 2) }
  }
  const cap = positions.length / 3
  positions.push(.052, 2.059, -.037); colors.push(.27, .20, .13)
  for (let i = 0; i < rings; i++) indices.push(cap, vertical * (rings + 1) + i + 1, vertical * (rings + 1) + i)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3)); g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(indices); g.computeVertexNormals(); w.form(w.root, g, '#ffffff')
  // Exfoliating strips follow the trunk surface and lift away along one ragged edge.
  const flakes: number[] = [], pigments: number[] = [], facets: number[] = []
  const coat = new T.Color()
  for (let j = 0; j < 88; j++) {
    const a = j * 2.39996, base = .027 + ((j * .34127) % 1) * .83
    const extent = Math.min(.985 - base, .10 + (j % 5) * .047)
    const offset = flakes.length / 3
    for (let k = 0; k <= 7; k++) {
      const f = k / 7, t = base + extent * f, taper = Math.sin(Math.PI * f) ** .64
      const mid = a + .09 * Math.sin(3.4 * f + j) + .15 * f, width = (.035 + .013 * (j % 4)) * taper
      for (const side of [-1, 0, 1]) {
        flakes.push(...surface(t, mid + side * width, .005 + (side === 0 ? .006 * taper : 0)))
        coat.set(side < 0 ? '#5e5142' : side > 0 ? '#a59a83' : j % 4 ? '#928169' : '#b5a68e')
        pigments.push(coat.r, coat.g, coat.b)
      }
      if (k < 7) {
        const n = offset + k * 3
        facets.push(n, n + 3, n + 1, n + 1, n + 3, n + 4, n + 1, n + 4, n + 2, n + 2, n + 4, n + 5)
      }
    }
  }
  const bark = new T.BufferGeometry()
  bark.setAttribute('position', new T.Float32BufferAttribute(flakes, 3)); bark.setAttribute('color', new T.Float32BufferAttribute(pigments, 3))
  bark.setIndex(facets); bark.computeVertexNormals(); w.form(w.root, bark, '#ffffff')
  for (const [j, x, z] of [[.73, -.34, -.06], [1.25, .45, -.09], [1.60, -.28, .04], [1.84, .20, .07]]) {
    const a = v(.04, j, -.025), b = v(x * .68, j + .085, z * .4), c = v(x, j + .23, z)
    w.strip(w.root, a, b, .050, '#786854'); w.strip(w.root, b, c, .034, '#9d8c72', true)
  }
}

// At the comparison stop the green branch must be traceable all the way to
// another stem. This is an illustrative mesh, not a claim of surveyed position.
function neighbouringCedar(w: Workshop) {
  const base = v(0,-.24,0), bend = v(.15,1.28,.06), tip = v(.02,2.94,-.12)
  w.strip(w.root,base,bend,.107,'#68503e')
  w.strip(w.root,bend,tip,.097,'#8b6747',true)
  for (let i=0;i<7;i++) {
    const a=i*2.4
    w.strip(w.root,v(.05,.46,.02),v(.42*Math.cos(a),-.17,.42*Math.sin(a)),.087,'#66513d',true)
  }
  const crown = v(1.19,1.82,.08)
  w.strip(w.root,bend,crown,.054,'#88674a')
  for (const [x,y,z,angle,scale] of [
    [1.19,1.82,.08,-.68,1.07],[1.19,1.82,.08,.35,.76],[.65,1.54,.07,-1.20,.60],
    [.05,2.46,-.07,-.48,.94],[.04,2.67,-.095,.57,.78],[.10,1.85,.01,1.39,.93],
    [.10,1.81,.01,.62,.97],[.13,1.42,.05,-.04,.63],
  ] as const) {
    const sprig=new T.Group()
    sprig.rotation.z=angle
    sprig.scale.setScalar(scale)
    sprig.position.copy(v(x,y,z).sub(v(-.27,.015,.018).multiplyScalar(scale).applyEuler(sprig.rotation)))
    w.root.add(sprig)
    leafySpecimen(w,7,sprig)
  }
}

export function refineTrailProp(kind: TrailKind, variant: number, model: T.Group, siteId?:string): void {
  const spray = kind === 'branch' && [0, 1, 2, 7].includes(variant)
  const produce = (kind === 'plant' && variant === 4) || (kind === 'sample' && [4, 5, 6].includes(variant))
  if (!spray && !produce && !(kind === 'tree' && variant === 4)) return
  const holder = model.children[0]
  if (!holder) return
  holder.traverse(child => {
    if (child instanceof T.InstancedMesh) child.dispose()
    if (child instanceof T.Mesh && child.userData.privateGeometry) child.geometry.dispose()
    if (child instanceof T.Mesh && child.userData.privateMaterial) child.material.dispose()
  })
  holder.clear()
  const w = new Workshop()
  if (siteId==='neighbour') {
    neighbouringCedar(w)
    w.root.scale.x=1.44
    model.userData.inspectAnchor = v(1.67,1.84,.08)
  } else if (spray) leafySpecimen(w, variant)
  else if (produce) stallProduce(w, kind, variant)
  else weatheredTrunk(w)
  holder.add(w.finish())
}
