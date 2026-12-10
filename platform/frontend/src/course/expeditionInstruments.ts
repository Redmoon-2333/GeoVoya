import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { ExpeditionFace } from './expedition'

const point = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const brass = '#b9904c'
const timber = '#60412c'
const stone = '#5f6652'

export function makeStationInstrument(
  site: string, height: (x: number, z: number) => number, invalidate: () => void,
) {
  const group = new T.Group()
  const landscape = new T.Group()
  const hits: T.Mesh[] = []
  const colors = new Map<string, T.MeshStandardMaterial>()
  let change = (_model: ExpeditionFace) => {}
  let motion = (_time: number) => {}
  let ringUntil = 0
  let disposed = false
  const photos = new Map<string, T.Texture>()
  const photoLoader = new T.TextureLoader()

  function material(color: string, metal = 0) {
    const key = `${color}:${metal}`
    let result = colors.get(key)
    if (!result) {
      result = new T.MeshStandardMaterial({ color, roughness: metal ? .42 : .76, metalness: metal })
      if (color === timber) {
        result.name = 'Field station cypress'
        result.color.set('#b49a7c')
      }
      colors.set(key, result)
    }
    return result
  }
  function mesh(geometry: T.BufferGeometry, finish: T.Material, at: T.Vector3, parent = group) {
    const result = new T.Mesh(geometry, finish)
    result.position.copy(at)
    result.receiveShadow = true
    parent.add(result)
    return result
  }
  function box(at: T.Vector3, size: T.Vector3, color = timber, parent = group) {
    return mesh(new T.BoxGeometry(size.x, size.y, size.z), material(color), at, parent)
  }
  function tube(points: T.Vector3[], size: number, color: string, parent = group) {
    return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), Math.max(12, points.length * 4), size, 8, false),
      material(color, color === brass ? .57 : 0), point(0, 0, 0), parent)
  }
  function hit(target: T.Mesh, action: string) {
    target.userData.action = action
    hits.push(target)
    return target
  }
  function button(x: number, y: number, z: number, action: string, color = brass) {
    return hit(mesh(new T.CylinderGeometry(.070, .082, .048, 16), material(color, .38), point(x, y, z)), action)
  }
  function bench(x = 1.22, top = .37, z = -.22, w = 1.06) {
    const pieces: T.BufferGeometry[] = []
    for (const side of [-1, 1]) {
      const legX = side*(w/2 - .14)
      pieces.push(new T.BoxGeometry(.095, top+.31, .31).translate(legX, (top-.31)/2, 0))
    }
    pieces.push(new T.BoxGeometry(w-.15, .12, .10).translate(0, top-.115, -.06))
    for (const plank of [-1, 0, 1]) {
      pieces.push(new T.BoxGeometry(w, .079, .197).translate(0, top, plank*.202))
    }
    mesh(mergeGeometries(pieces), material(timber), point(x,0,z)).castShadow = true
    pieces.forEach(part => part.dispose())
  }
  function moveNeedle(needle: T.Object3D, model: ExpeditionFace, low = -.6, step = .75) {
    needle.rotation.z = low + (model.feature ?? 0) * step
  }

  if (site === 'lookout' || site === 'observe') {
    const x = 1.13, y = .82
    bench(x, .34)
    box(point(x, .55, -.24), point(.105, .41, .13), stone)
    const ring = hit(mesh(new T.TorusGeometry(.30, .032, 10, 38), material(brass, .59), point(x, y, -.15)), 'feature:1')
    ring.rotation.y = -.18
    const needle = new T.Group()
    needle.position.set(x, y, -.06)
    group.add(needle)
    box(point(0, .07, 0), point(.029, .29, .038), '#f2d598', needle)
    for (let i = 0; i < (site === 'observe' ? 3 : 2); i++) button(x - .22 + i * .20, .43, .05, 'feature:' + i)
    change = model => moveNeedle(needle, model, -.85, .87)
  }

  if (site === 'market') {
    bench(1.16, .30, -.2, 1.05)
    const rows = ['#495b39', '#ae8051', '#75442a', '#d3bc7e', '#824638', '#6b7340']
    const goods = rows.map((color, index) => {
      const x = .83 + index % 3 * .29, z = -.36 + Math.floor(index / 3) * .26
      const dish = mesh(new T.CylinderGeometry(.126, .096, .083, 14), material('#9f784c'), point(x, .40, z))
      hit(dish, 'feature:' + index)
      const sample = mesh(new T.DodecahedronGeometry(.092, 0), material(color), point(x, .48, z))
      sample.scale.y = .50
      return hit(sample, 'feature:' + index)
    })
    change = model => goods.forEach((sample, index) => { sample.position.y = index === model.feature ? .565 : .48 })
  }

  if (site === 'hall' || site === 'snag') {
    const x = 1.22
    bench(x, .38)
    const leaf = new T.Group()
    leaf.position.set(x, .74, -.28)
    group.add(leaf)
    box(point(0, 0, -.025), point(.75, .52, .09), timber, leaf)
    const front = new T.MeshBasicMaterial({ color: '#dfce9e', toneMapped: false })
    hit(mesh(new T.PlaneGeometry(.67, .44), front, point(0, 0, .024), leaf), 'feature:1')
    button(x - .22, .465, .02, 'feature:0')
    button(x + .22, .465, .02, 'feature:1')
    change = model => {
      leaf.rotation.y = (model.feature ?? 0) ? -.13 : -.62
      const image = model.photos?.[0]?.src
      if (image && !photos.has(image)) {
        const texture = photoLoader.load(image, () => { if (!disposed) invalidate() })
        texture.colorSpace = T.SRGBColorSpace
        photos.set(image, texture)
      }
      front.map = image ? photos.get(image) ?? null : null
      front.needsUpdate = true
    }
  }

  if (site === 'section') {
    bench(1.32, .37, -.28, 1.25)
    const w = 22, geometry = new T.PlaneGeometry(1.16, .54, w, 12)
    geometry.rotateX(-Math.PI / 2)
    const vertices = geometry.getAttribute('position')
    const pigment = new Float32Array(vertices.count * 3)
    const palette = ['#a39462', '#879264', '#5e7851', '#445f41'].map(color => new T.Color(color))
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), z = vertices.getZ(i)
      const contour = (.08 + .33 * ((x + .58) / 1.16) ** 1.7) * (1 - .82 * z * z)
        + .057 * Math.sin(x * 17 + z * 6) * Math.cos(z * 8)
      vertices.setY(i, contour)
      palette[Math.min(3, Math.floor(contour * 9.8))]!.toArray(pigment, i * 3)
    }
    geometry.computeVertexNormals()
    geometry.setAttribute('color', new T.BufferAttribute(pigment, 3))
    mesh(geometry, new T.MeshStandardMaterial({ color: '#a1a688', vertexColors: true, roughness: .92, side: T.DoubleSide }), point(1.32, .44, -.29))
    const probes = [0, 1, 2, 3].map(i => button(.90 + .27 * i, .57 + .08 * i, -.10, 'band:' + i))
    change = model => probes.forEach((probe, i) => { probe.scale.setScalar(i === model.feature ? 1.42 : .86) })
  }

  if (site === 'tea') {
    bench()
    button(1, .455, -.04, 'feature:0')
    button(1.42, .455, -.04, 'feature:1')
    const streams = [0, 1].map(plot => {
      const path = Array.from({ length: 13 }, (_, i) => {
        const z = -13.60 + i * .23
        const x = 9.12 + plot * .56 + Math.sin(i * .55 + plot) * .17 + i * .09
        return point(x, height(x, z) + .06, z)
      })
      const line = tube(path, .028, plot ? '#76b1a6' : '#8ad4df', landscape)
      const head = mesh(new T.ConeGeometry(.10, .28, 16), material(plot ? '#76b1a6' : '#8ad4df'), path.at(-1)!, landscape)
      head.quaternion.setFromUnitVectors(point(0, 1, 0), path.at(-1)!.clone().sub(path.at(-2)!).normalize())
      return [line, head]
    })
    streams[1]!.forEach(item => { item.visible = false })
    change = model => streams.forEach((stream, index) => stream.forEach(item => { item.visible = index === model.feature }))
  }

  if (site === 'survey') {
    const x = 1.2
    bench(x)
    hit(box(point(x, .53, -.02), point(.64, .20, .37), '#816744'), 'inquiry')
    box(point(x, .654, -.02), point(.49, .054, .28), '#d4c39a')
    const pin = mesh(new T.CylinderGeometry(.063, .063, .035, 14), material('#7b8d51'), point(x + .18, .70, .02))
    pin.visible = false
    change = model => { pin.visible = !!model.records?.[0] }
  }

  if (site === 'bamboo') {
    const x = 1.26
    bench(x)
    box(point(x, .53, -.25), point(1.02, .20, .51), '#76523b')
    const cut = tube([point(.82, .59, .021), point(1.07, .62, .035), point(1.33, .56, .031), point(1.66, .60, .031)],
      .038, '#d4b575')
    const lid = hit(box(point(x, .67, -.25), point(1.01, .088, .51), stone), 'feature:1')
    for (const [cx, tall] of [[.92,.78], [1.09,.65], [1.40,.36]]) {
      tube([point(cx,.57,-.29),point(cx+.021,.75,-.28),point(cx+.045,.57+tall,-.29)], .031, '#789250')
    }
    button(.91, .45, .12, 'feature:0')
    button(1.47, .45, .12, 'feature:1')
    cut.visible = false
    change = model => {
      const open = !!model.feature
      cut.visible = open
      lid.rotation.x = open ? -1.08 : 0
      lid.position.y = open ? .89 : .67
      lid.position.z = open ? -.48 : -.25
      lid.userData.action = open ? 'feature:0' : 'feature:1'
    }
  }

  if (site === 'ginkgo') {
    bench()
    const x = 1.25
    const dial = new T.Group()
    dial.position.set(x,.72,-.22)
    group.add(dial)
    mesh(new T.CylinderGeometry(.092, .105, .43, 18), material(brass, .6), point(0,0,0), dial)
    const lens = mesh(new T.CylinderGeometry(.101, .095, .052, 24), material('#68908a', .42), point(0,.22,0), dial)
    hit(lens, 'feature:1')
    button(1.02,.44,-.05,'feature:0')
    button(1.49,.44,-.05,'feature:1')
    change = model => {
      dial.rotation.x = model.feature ? 1.86 : .57
      lens.userData.action = model.feature ? 'feature:0' : 'feature:1'
    }
  }

  if (site === 'return') {
    const x = 1.14
    box(point(x + .36,.46,-.28), point(.11,1.49,.13))
    box(point(x+.15,1.18,-.28), point(.57,.13,.16))
    const bell = new T.Group()
    bell.position.set(x, 1.11, -.23)
    group.add(bell)
    const profile = [[.05,0],[.115,-.09],[.13,-.22],[.162,-.33],[.215,-.39],[.206,-.43],[.145,-.413]]
      .map(([r,y]) => new T.Vector2(r,y))
    hit(mesh(new T.LatheGeometry(profile, 42), material(brass,.77), point(0,0,0), bell), 'bell')
    mesh(new T.SphereGeometry(.043,16,10), material('#7b5931',.45), point(0,-.43,0), bell)
    hit(mesh(new T.CylinderGeometry(.026,.026,.27,12), material('#b6a178'), point(0,-.57,0), bell), 'bell')
    bench(x,.31,.06,.98)
    const slots = Array.from({ length: 5 }, (_,i) => {
      box(point(x-.37+i*.185,.395,.09), point(.149,.056,.26), '#6e5942')
      return box(point(x-.37+i*.185,.435,.105), point(.128,.037,.218), '#adbe86')
    })
    slots.forEach(slot => { slot.visible = false })
    change = model => slots.forEach((slot, i) => { slot.visible = !!model.records?.[i] })
    motion = remaining => { bell.rotation.z = Math.sin(remaining * .019) * .32 * remaining / 940 }
  }

  function tick(delta: number) {
    if (!ringUntil) return false
    ringUntil = Math.max(0, ringUntil - delta)
    motion(ringUntil)
    return ringUntil > 0
  }
  function dispose() {
    disposed = true
    photos.forEach(texture => texture.dispose())
  }
  return { group, landscape, hits, change, tick, ring: () => { ringUntil = 940 }, dispose }
}
