import * as T from 'three'
import { createValleyAvatar } from './valleyAvatar'
import { canStand, obstacles, terrainY, walkHeight } from './valleyLayout'

export interface ValleyPose { x: number; z: number; yaw: number; pitch: number }
const spawn = { x: 0, z: 25, yaw: 0 }
const radius = .28, eyeHeight = 1.52
const wrap = (v: number) => Math.atan2(Math.sin(v), Math.cos(v))
const boundPitch = (v: number) => T.MathUtils.clamp(v, -1.38, 1.38)
const keys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ShiftRight', 'KeyZ', 'KeyX', 'PageUp', 'PageDown'])

/** Yaw zero looks down -Z, positive yaw turns toward +X. Pitch is positive when looking up. */
export function createValleyWalker(scene: T.Scene, camera: T.PerspectiveCamera, canvas: HTMLCanvasElement,
    start: { x: number; z: number; yaw: number } = spawn) {
  const avatar = createValleyAvatar()
  scene.add(avatar.root)
  const pressed = new Set<string>()
  const forward = new T.Vector3(), pivot = new T.Vector3(), ray = new T.Vector3(), look = new T.Vector3()
  let x = 0, z = 25, yaw = 0, pitch = -.16, bodyYaw = 0, speed = 0
  let enabled = true, photo = false, photoBlend = 0, boomLength = 4.38
  let pointer: number | null = null, lastX = 0, lastY = 0, dragging = false
  let disposed = false

  function releasePointer() {
    if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer)
    pointer = null
    dragging = false
  }
  function stop() {
    pressed.clear()
    releasePointer()
    speed = 0
  }
  function onHidden() { if (document.hidden) stop() }
  function acceptsInput(target: EventTarget | null) {
    return enabled && !document.hidden && !(target instanceof HTMLElement && (
      target.isContentEditable || target.closest('input,select,textarea,[role="textbox"]')
    )) && !document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')
  }
  function keyDown(e: KeyboardEvent) {
    if (!keys.has(e.code) || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || !acceptsInput(e.target)) return
    e.preventDefault()
    pressed.add(e.code)
  }
  function keyUp(e: KeyboardEvent) { pressed.delete(e.code) }
  function pointerDown(e: PointerEvent) {
    if (pointer !== null || !e.isPrimary || ![0, 2].includes(e.button) || !acceptsInput(e.target)) return
    pointer = e.pointerId
    lastX = e.clientX
    lastY = e.clientY
    dragging = false
  }
  function pointerMove(e: PointerEvent) {
    if (e.pointerId !== pointer) return
    if (!enabled || !e.buttons) { releasePointer(); return }
    const dx = e.clientX - lastX, dy = e.clientY - lastY
    if (!dragging && Math.hypot(dx, dy) < 4) return
    if (!dragging) canvas.setPointerCapture(e.pointerId)
    dragging = true
    yaw = wrap(yaw + dx * .006)
    pitch = boundPitch(pitch - dy * .0045)
    lastX = e.clientX
    lastY = e.clientY
    e.preventDefault()
  }
  function pointerUp(e: PointerEvent) { if (e.pointerId === pointer) releasePointer() }
  function menu(e: MouseEvent) { if (enabled) e.preventDefault() }
  function focusIn(e: FocusEvent) { if (!acceptsInput(e.target)) stop() }

  function move(dx: number, dz: number) {
    // Check even short movements in small increments so a low frame rate cannot skip a narrow bank or fence.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .09))
    const sx = dx / steps, sz = dz / steps
    for (let i = 0; i < steps; i++) {
      if (canStand(x + sx, z + sz, radius)) { x += sx; z += sz; continue }
      // Keep the component along a wall when its normal component is blocked.
      if (Math.abs(sx) > Math.abs(sz)) {
        if (canStand(x + sx, z, radius)) x += sx
        if (canStand(x, z + sz, radius)) z += sz
      } else {
        if (canStand(x, z + sz, radius)) z += sz
        if (canStand(x + sx, z, radius)) x += sx
      }
    }
  }
  function footGround(side: number, ahead: number) {
    const c = Math.cos(bodyYaw), s = Math.sin(bodyYaw)
    return walkHeight(x + side * c + ahead * s, z + side * s - ahead * c) - avatar.root.position.y
  }
  function clearBoom(length: number) {
    // Sweep the eye along its boom. Shorten before terrain and vertical solids,
    // including a thin margin for the camera's near plane beside a trunk.
    const margin = .20
    const stride = .10
    let clear = 0
    for (let d = stride; d <= length + stride; d += stride) {
      const at = Math.min(length, d)
      ray.copy(pivot).addScaledVector(forward, -at)
      if (ray.y < Math.max(terrainY(ray.x, ray.z), walkHeight(ray.x, ray.z)) + margin) break
      let blocked = false
      for (const obstacle of obstacles) {
        const dx = ray.x - obstacle.x, dz = ray.z - obstacle.z, reach = obstacle.r + margin
        if (Math.abs(dx) > reach || Math.abs(dz) > reach || dx * dx + dz * dz > reach * reach) continue
        if (ray.y <= terrainY(obstacle.x, obstacle.z) + obstacle.height + margin) { blocked = true; break }
      }
      if (blocked) break
      clear = at
      if (at === length) break
    }
    return clear
  }
  function cameraFrame(dt: number, snap = false) {
    const floor = walkHeight(x, z)
    photoBlend = snap ? Number(photo) : T.MathUtils.damp(photoBlend, Number(photo), 17, dt)
    if (Math.abs(photoBlend - Number(photo)) < .003) photoBlend = Number(photo)
    const c = Math.cos(yaw), s = Math.sin(yaw), horizontal = Math.cos(pitch)
    forward.set(s * horizontal, Math.sin(pitch), -c * horizontal)
    const third = 1 - photoBlend
    // Centre the photographer's eye in first person. From behind retain a small
    // shoulder offset so the figure does not block the feature being approached.
    pivot.set(x + c * .13 * third, floor + eyeHeight - .25 * third, z + s * .13 * third)
    const allowed = clearBoom(4.38 * third)
    boomLength = snap || allowed < boomLength ? allowed : T.MathUtils.damp(boomLength, allowed, 9, dt)
    camera.position.copy(pivot).addScaledVector(forward, -boomLength)
    camera.lookAt(look.copy(camera.position).add(forward))
    camera.updateMatrixWorld()
    avatar.root.visible = !photo && boomLength > .7
  }
  const down = (...codes: string[]) => codes.some(code => pressed.has(code))
  function update(delta: number) {
    if (disposed || !Number.isFinite(delta)) return
    const dt = T.MathUtils.clamp(delta, 0, .12)
    if (enabled) {
      yaw = wrap(yaw + (Number(down('KeyX')) - Number(down('KeyZ'))) * 1.65 * dt)
      pitch = boundPitch(pitch + (Number(down('PageUp')) - Number(down('PageDown'))) * 1.15 * dt)
    }
    const along = Number(down('KeyW', 'ArrowUp')) - Number(down('KeyS', 'ArrowDown'))
    const across = Number(down('KeyD', 'ArrowRight')) - Number(down('KeyA', 'ArrowLeft'))
    const magnitude = Math.hypot(along, across)
    const beforeX = x, beforeZ = z
    if (enabled && magnitude > 0 && dt > 0) {
      speed = T.MathUtils.damp(speed, down('ShiftLeft', 'ShiftRight') ? 5.15 : 2.65, 16, dt)
      const distance = dt * speed / magnitude
      const c = Math.cos(yaw), s = Math.sin(yaw)
      move((along * s + across * c) * distance, (-along * c + across * s) * distance)
    } else speed = 0
    const travel = Math.hypot(x - beforeX, z - beforeZ)
    if (travel > .0001 && !photo) {
      const direction = Math.atan2(x - beforeX, -(z - beforeZ))
      bodyYaw = wrap(bodyYaw + wrap(direction - bodyYaw) * (1 - Math.exp(-16 * dt)))
    }
    if (photo) bodyYaw = yaw
    avatar.root.position.set(x, walkHeight(x, z), z)
    avatar.root.rotation.y = -bodyYaw
    avatar.update(dt, dt ? travel / dt : 0, footGround)
    cameraFrame(dt)
  }
  function setPose(p: { x: number; z: number; yaw: number; pitch?: number }) {
    stop()
    if (Number.isFinite(p.x) && Number.isFinite(p.z) && canStand(p.x, p.z, radius)) { x = p.x; z = p.z }
    if (Number.isFinite(p.yaw)) yaw = wrap(p.yaw)
    pitch = boundPitch(Number.isFinite(p.pitch) ? p.pitch! : -.16)
    bodyYaw = yaw
    update(0)
    cameraFrame(0, true)
  }
  function setEnabled(on: boolean) { enabled = on; if (!on) stop() }
  function setPhoto(on: boolean) { photo = on; if (on) bodyYaw = yaw }
  function lookAt(tx: number, ty: number, tz: number) {
    if (![tx, ty, tz].every(Number.isFinite)) return
    yaw = Math.atan2(tx - x, z - tz)
    pitch = boundPitch(Math.atan2(ty - walkHeight(x, z) - eyeHeight, Math.hypot(tx - x, tz - z)))
    cameraFrame(0, true)
  }
  window.addEventListener('keydown', keyDown)
  window.addEventListener('keyup', keyUp)
  window.addEventListener('blur', stop)
  window.addEventListener('focusin', focusIn)
  document.addEventListener('visibilitychange', onHidden)
  canvas.addEventListener('pointerdown', pointerDown)
  window.addEventListener('pointermove', pointerMove)
  window.addEventListener('pointerup', pointerUp)
  window.addEventListener('pointercancel', pointerUp)
  canvas.addEventListener('lostpointercapture', pointerUp)
  canvas.addEventListener('contextmenu', menu)
  setPose(start)
  return {
    hiker: avatar.root, update, setEnabled, setPhoto, setPose, lookAt,
    getPose: (): ValleyPose => ({ x, z, yaw, pitch }),
    dispose() {
      if (disposed) return
      disposed = true; stop()
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', stop)
      window.removeEventListener('focusin', focusIn)
      document.removeEventListener('visibilitychange', onHidden)
      canvas.removeEventListener('pointerdown', pointerDown)
      window.removeEventListener('pointermove', pointerMove)
      window.removeEventListener('pointerup', pointerUp)
      window.removeEventListener('pointercancel', pointerUp)
      canvas.removeEventListener('lostpointercapture', pointerUp)
      canvas.removeEventListener('contextmenu', menu)
      avatar.dispose()
    },
  }
}
