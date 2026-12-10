import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { releaseSceneAssets } from './cedarWindowScene'
import { buildRouteArt, routeSet, type RouteSet } from './routeArtEnvironments'
import { makeExpeditionProp, makeWoodlandFriend } from './expeditionProp'
import type { ExpeditionFace } from './expedition'
import type { PassageFrame } from './expeditionContinuity'
import { renderTrailView } from './trailPassage'

const source = '/story/route-models.glb'
const center = new T.Vector3()
const framing: Partial<Record<RouteSet, readonly [number, number, number]>> = {
  peaks: [.58, .42, .72], market: [.32, -.25, -.21], rock: [-.22, -.14, -.07],
  hall: [-.25, -.30, .21], autumn: [.60, .32, .38], section: [.3, .38, .45],
  tea: [.72, .19, .27], snag: [.47, -.21, .43], bamboo: [.28, -.16, .08],
  ginkgo: [.48, -.25, .24], return: [.27, .15, .28],
}

export function makeRouteArtScene(canvas: HTMLCanvasElement, invalidate: () => void) {
  const camera = new T.PerspectiveCamera(49, 1, .09, 136)
  const props = makeExpeditionProp(invalidate)
  const friend = makeWoodlandFriend()
  const aim = new T.Vector3(), desired = new T.Vector3(), focus = new T.Vector3()
  const panOrigin = new T.Vector3(), revealOrigin = new T.Vector3()
  const torch = new T.PointLight('#f8c176', 5.6, 4.3, 2)
  torch.position.set(-.38, 2.10, 1.56)
  let library: T.Object3D | undefined
  let view: ReturnType<typeof buildRouteArt> | undefined
  let active: RouteSet | undefined, face: ExpeditionFace | undefined
  let loading = false, disposed = false, compact = false, mix = 0
  let usedEnding = false

  function load() {
    if (loading) return
    loading = true
    new GLTFLoader().load(source, packageModel => {
      const scene = packageModel.scene
      if (disposed) { releaseSceneAssets(scene); return }
      scene.updateMatrixWorld(true)
      library = scene
      invalidate()
    }, undefined, () => {
      if (!disposed) canvas.dataset.routeArt = 'fallback'
    })
  }

  function draw(renderer: T.WebGLRenderer, model: ExpeditionFace, station: number, exercise: number, aspect: number, delta: number, motion: boolean, crossing?: PassageFrame) {
    if (!library) return true
    const set = routeSet(station, exercise)
    const narrow = aspect < 1.12
    const change = !view || active !== set
    const ending = model.id === 'ending'
    if (change) {
      view?.dispose()
      view = buildRouteArt(library, set)
      view.scene.add(props.group, friend.group, torch)
      panOrigin.copy(view.pan.position)
      revealOrigin.copy(view.reveal.position)
      active = set
      mix = 0
      torch.intensity = ['arrival', 'market', 'rock', 'veranda', 'hall', 'return'].includes(set) ? 4.1 : 1.9
      usedEnding = ending
    }
    if (!view) return true
    if (face !== model || narrow !== compact || change) {
      props.updateArtifact(model, narrow)
      face = model
      compact = narrow
    }
    const feature = model.feature ?? 0
    const passing = model.result === 'correct'
    const progress = ['section', 'bamboo', 'ginkgo'].includes(set) ? Number(feature > 0) : Number(passing)
    const ease = !motion || change ? 1 : 1 - Math.exp(-delta / 119)
    mix = T.MathUtils.lerp(mix, progress, ease)
    const hasTeachingModel = ['section', 'bamboo', 'ginkgo'].includes(set)
    view.pan.position.copy(panOrigin)
    view.pan.scale.setScalar(1)
    view.reveal.position.copy(revealOrigin)
    if (narrow && hasTeachingModel) {
      view.pan.position.set(-1.62, .02, 3.16)
      view.pan.scale.setScalar(.61)
      view.reveal.position.set(-1.46, .16, 3.22)
    }
    view.reveal.visible = mix > .025
    view.reveal.scale.setScalar((narrow && hasTeachingModel ? .67 : 1) * (.72 + mix * .28))
    view.reveal.rotation.y = -.32 + mix * .24
    view.waypoint.visible = passing
    view.waypoint.scale.setScalar(.79 + mix * .21)
    const angular = feature ? -.22 + (feature % 3) * .17 : -.12
    view.pan.rotation.y = T.MathUtils.lerp(view.pan.rotation.y, angular, ease)
    view.pan.visible = !ending
    props.group.position.set(-1.22, .12 + mix * (passing ? .045 : 0), .55)
    props.group.rotation.set(0, narrow ? .012 : -.095, passing ? -.012 * mix : 0)
    props.group.scale.setScalar(1)
    props.group.visible = !ending
    const companionX = narrow ? -.17 : 1.0
    const companionZ = narrow ? 2.87 : 1.23
    friend.group.position.set(companionX, Math.max(-.02, view.ground(companionX, companionZ)) + Math.sin(mix * Math.PI) * .164, companionZ)
    friend.group.scale.setScalar(narrow ? .65 : .79)
    friend.group.rotation.y = -.17 - mix * .21
    friend.group.visible = !ending
    const distance = narrow ? Math.max(6.8, 4.09 / Math.max(.34, aspect * .86)) : 6.77
    const smallTurn = feature ? (feature % 3 - 1) * .26 : 0
    desired.set(narrow ? -1.20 : .47 + smallTurn, 2.72 + (view.largeView ? .25 : 0), distance)
    focus.set(narrow ? -1.19 : .04 + smallTurn, narrow ? 1.42 : 1.68, -.48)
    if (!narrow && framing[set]) {
      const [side, height, depth] = framing[set]!
      desired.add(center.set(side, height, depth))
      focus.x += side * .40
      focus.y += height * .39
    }
    if (set === 'ginkgo' && feature) {
      desired.y -= .15
      focus.y -= .12
    }
    if (ending) {
      desired.set(3.46, 4.6, .48)
      focus.set(3.7, 3.6, -31)
    }
    if (change && motion && !ending && !crossing) {
      camera.position.copy(desired).add(center.set(narrow ? -.26 : -.43, .29, .65))
      aim.copy(focus).add(center.set(.23, .13, 0))
    } else if (!motion || change) {
      camera.position.copy(desired)
      aim.copy(focus)
    } else {
      camera.position.lerp(desired, ease)
      aim.lerp(focus, ease)
    }
    usedEnding = ending
    camera.aspect = aspect
    camera.fov = narrow ? 48 : 48.5
    camera.lookAt(aim)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const exposure = renderer.toneMappingExposure
    renderer.toneMappingExposure = set === 'return' ? .82 : view.largeView ? .96 : .89
    renderTrailView(renderer, view.scene, camera, crossing)
    renderer.toneMappingExposure = exposure
    canvas.dataset.routeArt = set
    return !motion || camera.position.distanceTo(desired) + aim.distanceTo(focus) + Math.abs(mix - progress)
      + Math.abs(view.pan.rotation.y - angular) < .014
  }

  function dispose() {
    disposed = true
    props.dispose()
    releaseSceneAssets(friend.group)
    view?.dispose()
    if (library) releaseSceneAssets(library)
  }

  function targets() {
    if (usedEnding) return []
    const waypoint = view?.waypoint
    const sign = waypoint?.visible ? waypoint.userData.actionMesh as T.Mesh | undefined : undefined
    return sign ? [...props.targets, ...friend.targets, sign] : [...props.targets, ...friend.targets]
  }
  return { camera, get available() { return !!library }, load, draw, dispose, targets }
}
