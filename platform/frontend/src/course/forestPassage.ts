import * as THREE from 'three'

export const forestStationCount = 10
const depth = (index: number) => 13 - index * 4.25
const amber = new THREE.Color('#c99b5b'), jade = new THREE.Color('#c1d59e')

export function barkTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 512
  const context = canvas.getContext('2d')
  if (!context) return undefined
  context.fillStyle = '#655040'
  context.fillRect(0, 0, canvas.width, canvas.height)
  const colors = ['#45382f', '#523e33', '#785948', '#937059', '#b29873', '#66513f']
  for (let i = 0; i < 195; i++) {
    const x = i * 31.61 % 256
    const a = i * .83
    context.strokeStyle = colors[i % colors.length]!
    context.globalAlpha = .43 + (i % 7) * .055
    context.lineWidth = 1 + (i % 8) * .47
    context.beginPath()
    context.moveTo(x, -24)
    context.bezierCurveTo(x + Math.sin(a) * 12, 160, x - Math.cos(a) * 18, 340, x + Math.sin(a * 2) * 9, 532)
    context.stroke()
  }
  for (let i = 0; i < 14; i++) {
    context.globalAlpha = .3
    context.strokeStyle = i % 2 ? '#291d18' : '#9e865e'
    context.lineWidth = 1.1
    const x = i * 19.43 % 256, y = i * 173.43 % 512
    for (let ring = 0; ring < 3; ring++) {
      context.beginPath()
      context.ellipse(x, y, 3 + ring * 1.7, 7 + ring * 4.3, i * .63, 0, Math.PI * 2)
      context.stroke()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.repeat.set(2, 1)
  return texture
}

function plaqueTexture(index: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 160
  canvas.height = 192
  const c = canvas.getContext('2d')
  if (!c) return undefined
  c.fillStyle = '#513f2d'
  c.fillRect(0, 0, 160, 192)
  c.strokeStyle = '#c29d67'
  c.lineWidth = 3
  c.strokeRect(9, 9, 142, 174)
  c.fillStyle = '#eee1c3'
  c.textAlign = 'center'
  c.font = '500 55px Georgia, serif'
  c.fillText(String(index + 1).padStart(2, '0'), 80, 100)
  c.font = '23px serif'
  c.fillText('林間觀察', 80, 153)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function contactShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return undefined
  const shadow = ctx.createRadialGradient(32, 32, 4, 32, 32, 30)
  shadow.addColorStop(0, '#0a1a10b8')
  shadow.addColorStop(.62, '#0a1a1070')
  shadow.addColorStop(1, '#0a1a1000')
  ctx.fillStyle = shadow
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}

function crownGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 3)
  const vertices = geometry.attributes.position!
  const colors: number[] = []
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i)
    const tuft = Math.sin(x * 18 + y * 7) * Math.sin(z * 19 + y * 8)
    const form = 1 + .16 * tuft
    const shade = .78 + .14 * tuft + .14 * y
    vertices.setXYZ(i, x * form, y * form, z * form)
    colors.push(shade, shade, shade * .92)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

export function buildForestPassage(ground: (x: number, z: number) => number, path: (z: number) => number, bark?: THREE.Texture) {
  const group = new THREE.Group()
  const stem = new THREE.CylinderGeometry(.32, .72, 1, 10, 3)
  const branch = new THREE.CylinderGeometry(.085, .26, 1, 7)
  const leaf = crownGeometry()
  const wood = new THREE.MeshStandardMaterial({ color: bark ? '#c8a680' : '#685141', map: bark, bumpMap: bark, bumpScale: .11, roughness: .96 })
  const foliage = ['#204633', '#2d5337', '#426745'].map(color => new THREE.MeshStandardMaterial({ color, roughness: .99, vertexColors: true }))
  const outline = new THREE.RingGeometry(.042, .07, 18)
  const face = new THREE.PlaneGeometry(.58, .7)
  const roots = new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  const rootPatch = new THREE.PlaneGeometry(3.8, 3.8, 6, 6).rotateX(-Math.PI / 2)
  const up = new THREE.Vector3(0, 1, 0)
  const stations = Array.from({ length: forestStationCount }, (_, index) => {
    const z = depth(index), side = index % 2 ? 1 : -1
    const x = path(z) + side * (1.85 + .27 * Math.sin(index * 1.2)), base = ground(x, z)
    const height = 8.7 + 2.1 * Math.cos(index * 2.13)
    const master = new THREE.Group()
    master.position.set(x, base - .18, z)
    const trunk = new THREE.Mesh(stem, wood)
    trunk.scale.set(1.05, height, 1.05)
    trunk.position.set(0, height * .45, 0)
    trunk.rotation.z = .045 * side
    master.add(trunk)
    const patch = rootPatch.clone()
    const patchVertices = patch.attributes.position!
    for (let i = 0; i < patchVertices.count; i++) {
      patchVertices.setY(i, ground(x + patchVertices.getX(i), z + patchVertices.getZ(i)) - base + .25)
    }
    master.add(new THREE.Mesh(patch, roots))
    for (let b = 0; b < 7; b++) {
      const angle = b * 2.39 + index * .54
      const reach = 1.7 + (b % 3) * .48
      const length = .65 + b * .08
      const start = new THREE.Vector3(0, height * (.53 + b * .049), 0)
      const end = new THREE.Vector3(Math.cos(angle) * reach, start.y + length, Math.sin(angle) * reach)
      const elbow = new THREE.Mesh(branch, wood)
      const direction = new THREE.Vector3().subVectors(end, start)
      elbow.quaternion.setFromUnitVectors(up, direction.clone().normalize())
      elbow.scale.set(1, direction.length(), 1)
      elbow.position.copy(start).lerp(end, .5)
      master.add(elbow)
      const crown = new THREE.Mesh(leaf, foliage[(index + b) % foliage.length]!)
      crown.position.copy(end)
      crown.scale.set(1.65 + (b % 2) * .22, .68 + b * .075, 1.5)
      master.add(crown)
    }
    const plaque = new THREE.Mesh(face, new THREE.MeshBasicMaterial({ color: '#ece3cc', map: plaqueTexture(index), side: THREE.DoubleSide }))
    plaque.position.set(side * -.16, 1.99, .82)
    plaque.rotation.y = -side * .28
    master.add(plaque)
    const stamp = new THREE.Mesh(outline, new THREE.MeshBasicMaterial({ color: amber, side: THREE.DoubleSide }))
    stamp.position.set(plaque.position.x + .37, 1.99, .84)
    master.add(stamp)
    group.add(master)

    return { stamp, point: new THREE.Vector3(x + plaque.position.x, base + 1.81, z + .87) }
  })
  rootPatch.dispose()

  const blade = new THREE.Shape()
  blade.moveTo(-.06, 0)
  blade.quadraticCurveTo(-.065, .3, .12, .53)
  blade.quadraticCurveTo(.043, .28, .04, 0)
  blade.closePath()
  const grass = new THREE.InstancedMesh(new THREE.ShapeGeometry(blade, 4), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), 840)
  const tuft = new THREE.Object3D()
  const undergrowth = ['#283627', '#32422c', '#506143', '#555f37'].map(color => new THREE.Color(color))
  for (let i = 0; i < grass.count; i++) {
    const z = 17 - ((i * .71329) % 1) * 46
    const x = path(z) + (i % 2 ? 1 : -1) * (1.18 + ((i * .17331) % 1) * 3.9)
    const scale = .36 + (i % 11) * .057
    tuft.position.set(x, ground(x, z) - .06, z)
    tuft.scale.set(scale, scale, scale)
    tuft.rotation.set(Math.sin(i + .4) * .16, i * 2.4, Math.cos(i * .72) * .26)
    tuft.updateMatrix()
    grass.setMatrixAt(i, tuft.matrix)
    grass.setColorAt(i, undergrowth[i % undergrowth.length]!)
  }
  group.add(grass)

  function mark(active: number, passed: readonly number[]) {
    for (const [index, station] of stations.entries()) {
      const done = passed.includes(index)
      station.stamp.visible = done || index === active
      station.stamp.material.color.copy(done ? jade : amber)
    }
  }

  function pose(stop: number, point: THREE.Vector3, aim: THREE.Vector3) {
    const z = depth(stop) + 4.45, x = path(z)
    const side = Math.cos(Math.PI * stop)
    point.set(x + side * .3, ground(x, z) + 1.83, z)
    // Keep the plaque on the left of the reading surface while the trail bends around each trunk.
    const index = Math.min(Math.floor(stop), forestStationCount - 1)
    const here = stations[index]!.point, next = stations[index + 1]?.point ?? here
    aim.copy(here).lerp(next, stop - index)
    aim.sub(point).applyAxisAngle(up, -.35).add(point)
  }

  return { group, stations, mark, pose }
}
