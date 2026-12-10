import * as T from 'three'
import { CSS3DObject, CSS3DRenderer } from 'three/addons/renderers/CSS3DRenderer.js'
import layout from './expedition-layout.json'
import { expeditionStops, methodPlaces, type ExpeditionFace } from './expedition'
import { makeExpeditionProp, makeWoodlandFriend } from './expeditionProp'
import { makeStationInstrument } from './expeditionInstruments'
import { releaseSceneAssets } from './cedarWindowScene'
import { createWoodlandRenderer, loadWoodland } from './woodland'

const vector = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const up = vector(0, 1, 0)
const look = new T.Matrix4()
const stationLabel = (key: string) => key.startsWith('03.')
  ? methodPlaces[Number(key.slice(3))]?.[0].split(' · ')[0] ?? ''
  : expeditionStops.find(stop => stop.code === key)?.name ?? ''

// The camera and mounted objects use the same ground function as the woodland export.
function height(x: number, z: number) {
  const center = .45 + 1.02 * Math.cos((z + 1.05) * .365) + .18 * Math.sin(z * .77)
  const bank = Math.min(3.5, Math.max(0, Math.abs(x - center) - 1.03))
  const wave = .27 + .10 * Math.sin(z * .61 + x * .94) + .083 * Math.cos(x * 1.05 - z * .21)
  const level = Math.max(0, 3 - z) * .145
  const hill = level - .20 + bank * wave + .09 * Math.sin(x * 2.25 + z) * Math.sin(z * 1.4)
  const bench = Math.min(1, ((x + 2.76) / 2.25) ** 4 + ((z + 1.80) / 2.25) ** 4)
  return x < -.55 && Math.abs(z + 1.8) < 2.27 ? .27 * (1 - bench) + hill * bench : hill
}

function eyeAt([x, z]: readonly number[]) {
  return vector(x, height(x, z) + 1.81, z)
}

function angle(eye: T.Vector3, target: T.Vector3) {
  return new T.Quaternion().setFromRotationMatrix(look.lookAt(eye, target, up))
}

function pose(spot: typeof layout.stops[number]) {
  const [x, z] = spot.mount
  const eye = eyeAt(spot.eye)
  if (spot.set === 'ginkgo') eye.y -= .28
  const mount = vector(x, height(x, z) + .29, z)
  const right = mount.clone().sub(eye).cross(up).normalize()
  const focus = mount.clone().addScaledVector(right, spot.aside * (spot.set === 'tree' ? .83 : .57))
  // Keep the lowest answer row above the toolbar, including the closer second
  // viewpoint at each quiz station.
  focus.y += spot.id === '00' ? 1.14 : spot.set === 'ginkgo' ? .96 : .82
  const rotation = Math.atan2(eye.x - x, eye.z - z)
  return { id: spot.id, set: spot.set, eye, mount, rotation, facing: angle(eye, focus) }
}

const stopPoses = layout.stops.map(pose)
const finishEye = eyeAt(layout.finishEye)
const [fx, fy, fz] = layout.finishTarget
const finish = {
  id: 'finish', set: 'finish', eye: finishEye, mount: finishEye, rotation: 0,
  facing: angle(finishEye, vector(fx, fy, fz)),
}
const route = [...stopPoses, finish]
const extraTrail: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  '04': [[.27, -10.18]],
  '08': [[7.34, -3.14]],
  '10': [[5.78, 4.33], [5.9, 5.92], [4.68, 7.24]],
  '11': [[1.42, 7.78]],
}

function pathBetween(start: number, end: number, position: T.Vector3) {
  const points = [position.clone()]
  const direction = Math.sign(end - start)
  for (let i = start; i !== end; i += direction) {
    const extras = extraTrail[route[Math.min(i, i + direction)]!.id] ?? []
    points.push(...(direction < 0 ? [...extras].reverse() : extras).map(eyeAt), route[i + direction]!.eye.clone())
  }
  return new T.CatmullRomCurve3(points)
}

function makeStand(name: string) {
  const board = new T.Group()
  board.name = name
  const oak = new T.MeshStandardMaterial({ color: '#332519', roughness: .87 })
  const aged = new T.MeshStandardMaterial({ color: '#493624', roughness: .83 })
  const post = new T.BoxGeometry(.081, .87, .113)
  for (const x of [-.59, .59]) {
    const leg = new T.Mesh(post, oak)
    leg.position.set(x, .12, -.19)
    board.add(leg)
  }
  const panel = new T.Mesh(new T.BoxGeometry(1.28, .32, .085), aged)
  panel.position.set(0, .61, -.18)
  board.add(panel)
  const label = document.createElement('canvas')
  label.width = 512
  label.height = 132
  const context = label.getContext('2d')!
  context.fillStyle = '#66523a'
  context.fillRect(0, 0, label.width, label.height)
  context.strokeStyle = '#ad9160'
  context.strokeRect(13, 13, 486, 106)
  context.fillStyle = '#f0dcb5'
  context.font = '500 43px "SimSun", serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(name, label.width / 2, label.height / 2)
  const map = new T.CanvasTexture(label)
  map.colorSpace = T.SRGBColorSpace
  const plaque = new T.Mesh(new T.PlaneGeometry(1.15, .267), new T.MeshStandardMaterial({ map, roughness: .85 }))
  plaque.position.set(0, .61, -.134)
  board.add(plaque)
  return board
}

interface Walk {
  destination: number
  path: T.CatmullRomCurve3
  angle: T.Quaternion
  duration: number
  elapsed: number
  length: number
}

interface StationObject {
  stand: T.Group
  artifact: ReturnType<typeof makeExpeditionProp>
  instrument: ReturnType<typeof makeStationInstrument>
  face?: ExpeditionFace
}

export function createContinuousExpedition(canvas: HTMLCanvasElement, sheetLayer: HTMLElement, invalidate: () => void) {
  const renderer = createWoodlandRenderer(canvas)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(47, 1, .08, 94)
  const sheetRenderer = new CSS3DRenderer({ element: sheetLayer })
  const sheetHost = document.createElement('div')
  sheetHost.className = 'expedition-sheet-surface'
  const sheet = new CSS3DObject(sheetHost)
  const slate = new T.Mesh(new T.BoxGeometry(2.30, 1.86, .073),
    new T.MeshStandardMaterial({ color: '#5a3b28', roughness: .85 }))
  slate.visible = sheet.visible = false
  scene.add(sheet, slate)
  const sheetFacing = new T.Quaternion()
  const sheetView = new T.Vector3()
  const friend = makeWoodlandFriend()
  const pointer = new T.Vector2()
  const ray = new T.Raycaster()
  const lookOffset = new T.Quaternion(), facing = new T.Quaternion()
  const subjectAngle = new T.Quaternion(), right = vector(1, 0, 0)
  const tilt = new T.Euler(0, 0, 0, 'YXZ')
  const placed = new Map<string, StationObject>()
  const pathLead = new T.Vector3(), pathHeading = new T.Quaternion()
  let active: StationObject | undefined
  let current = 0, positioned = false, disposed = false, ready = false
  let walk: Walk | undefined
  let tiltChanged = false, inspection = 0, sheetFocus = 0

  for (const stop of stopPoses) {
    if (placed.has(stop.set)) continue
    const stand = makeStand(stationLabel(stop.id))
    stand.position.copy(stop.mount)
    stand.rotation.y = stop.rotation
    const artifact = makeExpeditionProp(invalidate)
    const instrument = makeStationInstrument(stop.set, height, invalidate)
    artifact.group.scale.setScalar(stop.set === 'tree' ? .50 : .41)
    artifact.group.position.y = .18
    artifact.group.visible = false
    stand.add(artifact.group, instrument.group)
    scene.add(stand, instrument.landscape)
    placed.set(stop.set, { stand, artifact, instrument })
  }
  scene.add(friend.group)
  friend.group.visible = false
  friend.group.scale.setScalar(.74)
  friend.group.traverse(object => { object.castShadow = false })

  function release() {
    for (const { artifact, instrument } of placed.values()) {
      artifact.dispose()
      instrument.dispose()
    }
    releaseSceneAssets(scene)
    scene.environment?.dispose()
    scene.environment = null
    scene.traverse(object => { if (object instanceof T.DirectionalLight) object.shadow.dispose() })
    scene.clear()
    sheetHost.remove()
  }

  async function load() {
    try {
      await loadWoodland(renderer, scene, 'expedition.glb', height)
      if (disposed) return
      ready = true
      canvas.dataset.world = 'tianmu-woodland'
    } finally {
      if (disposed) release()
    }
  }

  function resize(width: number, height: number) {
    if (width < 1 || height < 1) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45))
    renderer.setSize(width, height, false)
    sheetRenderer.setSize(width, height)
    camera.aspect = width / height
    camera.fov = camera.aspect < 1.12 ? 53 : 47
    camera.updateProjectionMatrix()
  }

  function stopIndex(station: number, exercise: number, ending: boolean) {
    if (ending) return route.length - 1
    const code = expeditionStops[station]!.code
    return stopPoses.findIndex(stop => stop.id === (code === '03' ? `03.${exercise}` : code))
  }

  function snap(index: number) {
    current = index
    camera.position.copy(route[index]!.eye)
    facing.copy(route[index]!.facing)
    tilt.set(0, 0, 0, 'YXZ')
  }

  function travel(station: number, exercise: number, ending = false) {
    const destination = stopIndex(station, exercise, ending)
    if (!ready || !positioned || current === destination || destination < 0) return false
    const path = pathBetween(current, destination, camera.position)
    const length = path.getLength()
    walk = { destination, path, angle: camera.quaternion.clone(), length,
      duration: Math.min(6100, 870 + length * 288), elapsed: 0 }
    tilt.set(0, 0, 0, 'YXZ')
    return true
  }

  function finishTravel() {
    if (!walk) return
    snap(walk.destination)
    walk = undefined
  }

  function moveCamera(delta: number) {
    if (!walk) return
    const step = walk.elapsed ? delta : Math.max(delta, 64)
    // Keep an intermediate camera frame even when a slow renderer misses a refresh.
    walk.elapsed = Math.min(walk.elapsed + Math.min(step, walk.duration * .55), walk.duration)
    const t = walk.elapsed / walk.duration
    const progress = t * t * (3 - 2 * t)
    walk.path.getPointAt(progress, camera.position)
    // A minimum eye height also holds on the convex bank between authored positions.
    camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z) + 1.40)
    facing.copy(walk.angle).slerp(route[walk.destination]!.facing, progress)
    if (walk.length > 5) {
      walk.path.getTangentAt(progress, pathLead)
      pathLead.y = -.063
      pathLead.add(camera.position)
      pathHeading.copy(angle(camera.position, pathLead))
      facing.slerp(pathHeading, .70 * Math.sin(t * Math.PI) ** 2)
    }
    if (t >= 1) finishTravel()
  }

  function draw(model: ExpeditionFace, station: number, exercise: number, delta: number, ending: boolean, motion: boolean, reading: boolean) {
    if (!ready) return true
    const index = stopIndex(station, exercise, ending)
    if (!walk && (!positioned || index !== current)) snap(index)
    positioned = true
    const stop = route[index]!
    const nextStation = placed.get(stop.set)
    if (active && active !== nextStation) active.artifact.group.visible = false
    active = nextStation
    if (active && active.face !== model) {
      if (stop.set === 'tree') active.artifact.updateWindow(model, camera.aspect < 1.12)
      else active.artifact.updateArtifact(model, camera.aspect < 1.12, true)
      active.instrument.change(model)
      active.face = model
      active.artifact.group.visible = true
      const atOverlook = stop.set === 'observe'
      const shift = (atOverlook ? vector(.89, 0, .45) : vector(.95, 0, .84)).applyAxisAngle(up, active.stand.rotation.y)
      friend.group.scale.setScalar(atOverlook ? .62 : .74)
      friend.group.position.copy(stop.mount).add(shift)
      friend.group.position.y = height(friend.group.position.x, friend.group.position.z) + .04
      friend.group.rotation.y = active.stand.rotation.y
      friend.group.visible = true
    }
    if (ending) friend.group.visible = false
    moveCamera(delta)
    const desiredInspection = !walk && model.kind === 'roots' ? (model.feature ? -.065 : .045) : 0
    const settle = motion ? 1 - Math.exp(-delta / 135) : 1
    inspection = T.MathUtils.lerp(inspection, desiredInspection, settle)
    sheetFocus = T.MathUtils.lerp(sheetFocus, Number(reading), settle)
    camera.quaternion.copy(facing).multiply(subjectAngle.setFromAxisAngle(right, inspection)).multiply(lookOffset.setFromEuler(tilt))
    if (reading || sheetFocus > .001) {
      const heading = active?.stand.rotation.y ?? stop.rotation
      const center = vector(0, 1.22, .33).applyAxisAngle(up, heading).add(stop.mount)
      const scale = .00225 * T.MathUtils.clamp(camera.position.distanceTo(center) / 2.45, .75, 1.26)
        * Math.min(1, camera.aspect / 1.18)
      sheet.position.copy(center)
      sheet.rotation.y = heading
      sheet.scale.setScalar(scale)
      // The page sits just in front of a board in the same world-space frame.
      slate.position.copy(center).add(vector(0, 0, -.043).applyAxisAngle(up, heading))
      slate.rotation.y = heading
      slate.scale.setScalar(scale / .00265)
      sheetView.copy(center).add(vector(.32, .045, 0).applyAxisAngle(up, heading))
      sheetFacing.copy(angle(camera.position, sheetView))
      camera.quaternion.slerp(sheetFacing, sheetFocus)
    }
    if (active) active.artifact.group.visible = !reading
    if (friend.group.visible) friend.group.visible = !reading
    if (!reading && active && !ending) friend.group.visible = true
    slate.visible = sheet.visible = reading
    sheetLayer.hidden = !reading
    const ringing = placed.get('return')?.instrument.tick(delta)
    renderer.render(scene, camera)
    if (reading) sheetRenderer.render(scene, camera)
    canvas.dataset.camera = camera.position.toArray().map(value => value.toFixed(3)).join(',')
    canvas.dataset.viewpoint = route[current]!.id
    return !walk && !ringing && Math.abs(desiredInspection - inspection) < .001 && Math.abs(Number(reading) - sheetFocus) < .001
  }

  function offsetView(x: number, y: number) {
    if (walk) return
    tilt.y = T.MathUtils.clamp(tilt.y + x * .0036, -2.25, 2.25)
    tilt.x = T.MathUtils.clamp(tilt.x + y * .0036, -.70, .70)
    tiltChanged = true
    invalidate()
  }

  function resetView() {
    if (walk || !tiltChanged) return
    tiltChanged = false
    tilt.set(0, 0, 0, 'YXZ')
    invalidate()
  }

  function pick(clientX: number, clientY: number) {
    if (!active || walk) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const targets = [...active.artifact.targets, ...active.instrument.hits, ...friend.targets]
    function hitAt(x: number, y: number) {
      pointer.set((x - rect.left) / rect.width * 2 - 1, 1 - (y - rect.top) / rect.height * 2)
      ray.setFromCamera(pointer, camera)
      return ray.intersectObjects(targets, false)[0]?.object.userData.action as string | undefined
    }
    // At an oblique angle a centre hit can fall on the seam shared by the
    // two triangles of a plaque. Sample the neighbouring screen pixel too.
    return hitAt(clientX, clientY) ?? hitAt(clientX + 1, clientY)
  }

  function dispose() {
    disposed = true
    release()
    renderer.dispose()
  }

  return {
    load, resize, draw, pick, dispose, travel, finishTravel, offsetView, resetView, sheetHost,
    ring: () => placed.get('return')?.instrument.ring(),
    get moving() { return !!walk },
  }
}
