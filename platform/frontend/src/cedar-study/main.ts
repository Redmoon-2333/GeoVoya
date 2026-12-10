import * as THREE from 'three'
import { createWoodlandRenderer, loadWoodland } from '../course/woodland'
import './study.css'

const viewport = document.querySelector<HTMLDivElement>('#viewport')!
const loading = document.querySelector<HTMLDivElement>('#loading')!
const status = document.querySelector<HTMLParagraphElement>('#scene-state')!
const caption = document.querySelector<HTMLParagraphElement>('#caption')!
const reset = document.querySelector<HTMLButtonElement>('#reset')!
const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'))
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

function point(x: number, y: number, z: number) {
  return new THREE.Vector3(x, y, z)
}

const stops = [
  { eye: point(.02, 1.79, 7.12), target: point(-.08, 2.10, -2.70), text: '雨水还挂在古杉的根脊上。' },
  { eye: point(.77, 1.49, 2.71), target: point(2.48, 1.40, -.57), text: '树根穿过石缝，和古道一起爬上山坡。' },
  { eye: point(-2.26, 1.96, .62), target: point(-2.60, 1.68, -1.73), text: '纸灯亮着，桌上的观测笔记还摊开着。' },
  { eye: point(.63, 2.84, -5.08), target: point(.65, 1.71, 2.63), text: '从坡上回看，刚走过的石阶就在脚下。' },
]

// These points keep both directions of travel on the stone path and the shelter's forecourt.
const trail = [
  stops[0].eye, point(.33, 1.56, 4.77), stops[1].eye, point(.49, 1.63, 1.04),
  stops[2].eye, point(-.74, 1.88, -.31), point(.65, 2.07, -1.64), point(.99, 2.38, -3.33), stops[3].eye,
]
const trailStops = [0, 2, 4, 8]

interface Journey {
  path: THREE.CatmullRomCurve3
  fromDistance: number
  toDistance: number
  fromAngle: THREE.Quaternion
  toAngle: THREE.Quaternion
  start: number
  duration: number
}

async function mount() {
  const renderer = createWoodlandRenderer()
  renderer.domElement.setAttribute('aria-hidden', 'true')
  viewport.append(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(46, 1, .10, 90)
  const aim = new THREE.Matrix4()
  const up = point(0, 1, 0)
  const viewAngle = (index: number) => new THREE.Quaternion().setFromRotationMatrix(aim.lookAt(stops[index].eye, stops[index].target, up))
  const manual = new THREE.Euler(0, 0, 0, 'YXZ')
  const manualRotation = new THREE.Quaternion()
  const baseAngle = viewAngle(0)
  camera.position.copy(stops[0].eye)

  await loadWoodland(renderer, scene, 'forest.glb')

  let active = 0
  let journey: Journey | undefined
  let onTrail = 0
  let pending = 0
  let drag: { id: number; x: number; y: number } | undefined
  const spline = new THREE.CatmullRomCurve3(trail)
  spline.arcLengthDivisions = 256
  const length = spline.getLength()
  const arcLengths = spline.getLengths()
  const distances = trailStops.map((index) => arcLengths[Math.round(index / (trail.length - 1) * spline.arcLengthDivisions)] / length)

  function frame(time: number) {
    pending = 0
    if (journey) {
      const t = Math.min(1, (time - journey.start) / journey.duration)
      const easing = t * t * (3 - 2 * t)
      onTrail = THREE.MathUtils.lerp(journey.fromDistance, journey.toDistance, easing)
      journey.path.getPointAt(onTrail, camera.position)
      baseAngle.copy(journey.fromAngle).slerp(journey.toAngle, easing)
      if (t === 1) {
        camera.position.copy(stops[active].eye)
        viewport.dataset.view = String(active)
        viewport.dataset.motion = 'resting'
        journey = undefined
      } else redraw()
    }
    camera.quaternion.copy(baseAngle).premultiply(manualRotation.setFromAxisAngle(up, manual.y))
    camera.rotateX(manual.x)
    renderer.render(scene, camera)
  }

  function redraw() {
    if (!pending) pending = requestAnimationFrame(frame)
  }

  function resize() {
    const { clientWidth, clientHeight } = viewport
    camera.aspect = clientWidth / clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(clientWidth, clientHeight, false)
    redraw()
  }

  function select(index: number) {
    if (index === active && journey) return
    if (drag) endDrag()
    const fromAngle = camera.quaternion.clone()
    manual.set(0, 0, 0, 'YXZ')
    const toAngle = viewAngle(index)
    const toDistance = distances[index]
    const distance = Math.abs(toDistance - onTrail) * length
    if (reducedMotion.matches || distance < .02) {
      camera.position.copy(stops[index].eye)
      baseAngle.copy(toAngle)
      onTrail = toDistance
      journey = undefined
      viewport.dataset.view = String(index)
      viewport.dataset.motion = 'resting'
    } else {
      journey = { path: spline, fromDistance: onTrail, toDistance, fromAngle, toAngle,
        start: performance.now(), duration: Math.min(4900, 925 + distance * 350) }
      viewport.dataset.motion = 'travelling'
    }
    active = index
    caption.textContent = stops[index].text
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)))
    redraw()
  }

  function endDrag() {
    if (drag && viewport.hasPointerCapture(drag.id)) viewport.releasePointerCapture(drag.id)
    drag = undefined
    viewport.classList.remove('is-dragging')
  }

  viewport.addEventListener('pointerdown', (event) => {
    if (journey || event.button !== 0) return
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
    viewport.setPointerCapture(event.pointerId)
    viewport.classList.add('is-dragging')
  })
  viewport.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return
    manual.y -= (event.clientX - drag.x) * .0034
    manual.x = THREE.MathUtils.clamp(manual.x - (event.clientY - drag.y) * .0034, -1, 1)
    drag.x = event.clientX
    drag.y = event.clientY
    redraw()
  })
  viewport.addEventListener('pointerup', endDrag)
  viewport.addEventListener('lostpointercapture', endDrag)
  buttons.forEach((button, i) => {
    button.disabled = false
    button.addEventListener('click', () => select(i))
  })
  reset.disabled = false
  reset.addEventListener('click', () => select(active))
  window.addEventListener('resize', resize)
  resize()
  frame(performance.now())
  viewport.dataset.view = '0'
  viewport.dataset.motion = 'resting'
  viewport.dataset.ready = 'true'
  status.textContent = '林地已载入'
  loading.classList.add('is-ready')
}

mount().catch((error: unknown) => {
  status.textContent = '林地载入失败，请刷新页面重试。'
  console.error('Unable to load the Cedar Study scene', error)
})
