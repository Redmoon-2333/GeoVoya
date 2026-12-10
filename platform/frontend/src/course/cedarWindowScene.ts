import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { makeExpeditionProp, makeWoodlandFriend } from './expeditionProp'
import type { ExpeditionFace } from './expedition'
import type { PassageFrame } from './expeditionContinuity'
import { renderTrailView } from './trailPassage'
import { addAirLight } from './routeLight'

const asset = '/story/cedar-window.glb'

function radialTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(64, 64, 1, 64, 64, 63)
  gradient.addColorStop(0, '#ffffffa0')
  gradient.addColorStop(.23, '#ffffff53')
  gradient.addColorStop(.58, '#ffffff1e')
  gradient.addColorStop(1, '#ffffff00')
  context.fillStyle = gradient
  context.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}

export function releaseSceneAssets(root: T.Object3D) {
  const assets = new Set<T.BufferGeometry | T.Material | T.Texture>()
  const images = new Set<ImageBitmap>()
  root.traverse(object => {
    if (object instanceof T.Mesh || object instanceof T.Line) assets.add(object.geometry)
    if (object instanceof T.Mesh || object instanceof T.Line || object instanceof T.Sprite) {
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        assets.add(material)
        for (const value of Object.values(material)) {
          if (!(value instanceof T.Texture)) continue
          assets.add(value)
          if (typeof ImageBitmap !== 'undefined' && value.image instanceof ImageBitmap) images.add(value.image)
        }
      }
    }
  })
  assets.forEach(item => item.dispose())
  images.forEach(item => item.close())
}

export function makeCedarWindowScene(canvas: HTMLCanvasElement, invalidate: () => void) {
  const scene = new T.Scene()
  const atmosphere = new T.Fog('#789c9b', 8.4, 33)
  scene.background = new T.Color('#71999a')
  scene.fog = atmosphere
  const airLight = addAirLight(scene, '#82a29f', '#d8ede1', .087)
  const camera = new T.PerspectiveCamera(43, 1, .07, 64)
  const windowProp = makeExpeditionProp(invalidate)
  windowProp.group.position.x = -1.19
  scene.add(windowProp.group)

  const fill = new T.HemisphereLight('#cee6e3', '#78816e', 2.5)
  const sky = new T.DirectionalLight('#c8e1e9', 2.4)
  sky.position.set(-4.7, 9.4, -6.8)
  sky.target.position.set(.1, .8, 0)
  sky.castShadow = true
  sky.shadow.mapSize.set(1024, 1024)
  sky.shadow.camera.left = sky.shadow.camera.bottom = -8
  sky.shadow.camera.right = sky.shadow.camera.top = 8
  sky.shadow.camera.near = .4
  sky.shadow.camera.far = 29
  sky.shadow.camera.updateProjectionMatrix()
  sky.shadow.bias = -.00025
  sky.shadow.normalBias = .035
  sky.shadow.autoUpdate = false
  const lamp = new T.PointLight('#ffb36e', 10, 5, 2)
  lamp.position.set(.42, 2.20, .91)
  const bounce = new T.DirectionalLight('#ffe1b7', .8)
  bounce.position.set(1.1, 2.4, 3.4)
  scene.add(fill, sky, sky.target, lamp, bounce)

  const radial = radialTexture()
  const glow = new T.Sprite(new T.SpriteMaterial({
    color: '#ffaa6b', map: radial, opacity: .46, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
  }))
  glow.position.set(.48, 2.226, .815)
  glow.scale.set(1.03, 1.03, 1)
  scene.add(glow)
  const mist = Array.from({ length: 5 }, (_, i) => {
    const sprite = new T.Sprite(new T.SpriteMaterial({
      color: '#9ebeb8', map: radial, opacity: .16, transparent: true, depthWrite: false, fog: false,
    }))
    sprite.position.set(i % 2 ? 2 : -1.5, .52 + i * .55, -7.9 - i * 3)
    sprite.scale.set(6.8 + i * 1.5, .71 + i * .24, 1)
    scene.add(sprite)
    return sprite
  })

  const puddle = new Reflector(new T.CircleGeometry(1, 34), { color: '#647579', textureWidth: 192, textureHeight: 128, multisample: 0, clipBias: .005 })
  puddle.rotation.x = -Math.PI / 2
  puddle.rotateZ(.28)
  puddle.scale.set(.43, .21, 1)
  puddle.position.set(.65, .086, 2.27)
  scene.add(puddle)
  let reflectionDirty = true
  const reflect = puddle.onBeforeRender.bind(puddle)
  puddle.onBeforeRender = (...args) => {
    if (!reflectionDirty) return
    reflect(...args)
    reflectionDirty = false
  }

  const rings = Array.from({ length: 5 }, (_, i) => {
    const ring = new T.Mesh(new T.RingGeometry(.89, 1, 28).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: '#e5e3ca', transparent: true, opacity: .18, depthWrite: false }))
    ring.position.set(.53 + i * .058, .089 + i * .001, 2.31 - i * .036)
    scene.add(ring)
    return ring
  })
  const drops = new Float32Array(43 * 6)
  const dropGeometry = new T.BufferGeometry()
  dropGeometry.setAttribute('position', new T.BufferAttribute(drops, 3))
  const rain = new T.LineSegments(dropGeometry, new T.LineBasicMaterial({
    color: '#cce5e2', transparent: true, opacity: .27, depthWrite: false,
  }))
  rain.frustumCulled = false
  scene.add(rain)
  const friend = makeWoodlandFriend()
  friend.group.scale.setScalar(.77)
  friend.group.position.set(1.30, .015, .98)
  friend.group.rotation.y = -.09
  scene.add(friend.group)

  const hinge = new T.Group()
  hinge.position.set(-1.19, 2.576, .11)
  const glass = new T.Mesh(new T.PlaneGeometry(2.97, 1.16), new T.MeshBasicMaterial({
    color: '#d9f7ec', opacity: .065, transparent: true, depthWrite: false, side: T.DoubleSide,
  }))
  glass.position.y = -.59
  hinge.add(glass)
  const rimMaterial = new T.MeshStandardMaterial({ color: '#ab7c49', roughness: .44, metalness: .45 })
  const rim = new T.BoxGeometry(2.99, .026, .034)
  for (const y of [-.02, -1.17]) {
    const bar = new T.Mesh(rim, rimMaterial)
    bar.position.y = y
    hinge.add(bar)
  }
  const trim = new T.BoxGeometry(.026, 1.14, .034)
  for (const x of [-1.484, 1.484]) {
    const side = new T.Mesh(trim, rimMaterial)
    side.position.set(x, -.595, 0)
    hinge.add(side)
  }
  scene.add(hinge)

  const routeLamp = new T.Mesh(new T.SphereGeometry(.073, 14, 8),
    new T.MeshStandardMaterial({ color: '#b1cb7e', emissive: '#8dba64', emissiveIntensity: 1.55 }))
  const trailSignal = new T.PointLight('#abd681', 5, 3.1, 2)
  routeLamp.position.set(1.41, .45, -1.18)
  trailSignal.position.copy(routeLamp.position).add(new T.Vector3(0, .035, .06))
  scene.add(routeLamp, trailSignal)

  let available = false, loading = false, disposed = false
  let currentFace: ExpeditionFace | undefined, elapsed = 0, opening = 0
  let lastQuestion = '', cameraProgress = 0, pendingTime = 0, compact = false

  function load() {
    if (loading) return
    loading = true
    new GLTFLoader().load(asset, gltf => {
      if (disposed) { releaseSceneAssets(gltf.scene); return }
      gltf.scene.traverse(object => {
        if (object instanceof T.Mesh) {
          object.receiveShadow = true
          object.castShadow = !/Forest earth|Fern/.test(object.parent?.name || object.name)
        }
      })
      scene.add(gltf.scene)
      sky.shadow.needsUpdate = true
      available = true
      invalidate()
    }, undefined, () => {
      if (!disposed) canvas.dataset.cedarArt = 'fallback'
    })
  }

  function draw(renderer: T.WebGLRenderer, model: ExpeditionFace, aspect: number, delta: number, motion: boolean, crossing?: PassageFrame) {
    const narrow = aspect < 1.12
    const changed = currentFace !== model || compact !== narrow
    pendingTime += delta
    if (!crossing && motion && !changed && camera.aspect === aspect && pendingTime < 29) return false
    delta = pendingTime
    pendingTime = 0
    if (changed) {
      currentFace = model
      compact = narrow
      windowProp.updateWindow(model, compact)
    }
    if (lastQuestion !== model.id) {
      opening = 0
      if (!lastQuestion) cameraProgress = model.id === 'L2' ? 1 : 0
      lastQuestion = model.id
    }
    const success = model.result === 'correct'
    const ease = motion ? 1 - Math.exp(-delta / 117) : 1
    const destination = model.id === 'L2' ? 1 : 0
    reflectionDirty = changed || !!crossing || camera.aspect !== aspect || Math.abs(cameraProgress - destination) > .008
    cameraProgress = T.MathUtils.lerp(cameraProgress, destination, ease)
    opening = T.MathUtils.lerp(opening, success ? 1 : 0, ease)
    if (motion) elapsed += delta * .001
    const time = motion ? elapsed : .43
    camera.aspect = aspect
    camera.fov = narrow ? 47 : 46
    const back = narrow ? Math.max(6.25, 3.64 / (aspect * .75)) : 5.72
    camera.position.set(narrow ? -1.14 : .28 + .27 * cameraProgress, narrow ? 2.28 : 2.28 + .12 * cameraProgress, back - .13 * cameraProgress)
    camera.lookAt(narrow ? -1.19 : .28, narrow ? 1.58 : 1.98 + .055 * cameraProgress, -.22)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    hinge.rotation.x = -1.03 * opening
    routeLamp.visible = trailSignal.visible = success
    trailSignal.intensity = opening * 5
    friend.group.position.y = .025 + Math.sin(opening * Math.PI) * .13
    friend.group.rotation.y = -.11 - opening * .38
    glow.material.opacity = .42 + Math.sin(time * 1.54) * .027
    lamp.intensity = 10 + Math.sin(time * 1.54) * .33
    atmosphere.far = 33 + opening * 5.7
    mist.forEach((sprite, i) => {
      sprite.position.x = (i % 2 ? 2 : -1.5) + Math.sin(time * .17 + i) * 1.09 + opening * (i % 2 ? 2 : -2)
    })
    rings.forEach((ring, i) => {
      const f = (time * .71 + i * .207) % 1
      ring.scale.setScalar(.018 + f * .14)
      ring.material.opacity = (1 - f) * .31
    })
    for (let i = 0; i < drops.length / 6; i++) {
      const nearEaves = i < 9
      const x = nearEaves ? -3 + i * .40 : -4 + (i * 1.43) % 9
      const z = nearEaves ? .735 : -7 + (i * .77) % 8.9
      const top = nearEaves ? 2.93 : 5.4
      const y = top - (time * (nearEaves ? 2.46 : 4.4) + i * .673) % (top - .38)
      drops.set([x, y, z, x + (nearEaves ? -.004 : -.045), y - (nearEaves ? .083 : .22), z - .002], i * 6)
    }
    dropGeometry.attributes.position!.needsUpdate = true
    puddle.visible = !narrow
    renderTrailView(renderer, scene, camera, crossing)
    canvas.dataset.cedarArt = 'ready'
    return !motion
  }

  function dispose() {
    disposed = true
    windowProp.dispose()
    puddle.dispose()
    airLight.dispose()
    releaseSceneAssets(scene)
  }

  return { camera, get available() { return available }, load, draw, dispose,
    targetMeshes: () => [...windowProp.targets, ...friend.targets] }
}
