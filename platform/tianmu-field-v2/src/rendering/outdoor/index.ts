import * as T from 'three'
import { createLighting } from './lighting'
import { createOptics } from './optics'
import { skylightCache } from './skylight'
import { surfaceLibrary } from './surfaces'
import { transition } from './transition'
import { createWater } from './water'
import type { LightingOptions } from './lighting'
import type { MovingShadow } from './optics'
import type { OutdoorLook } from './looks'
import type { WaterOptions, WaterSurface } from './water'

export { createCascade, type CascadeStrip } from './cascade'
export { looks, lookNames, isLookName, copyLook, readLook } from './looks'
export type { OutdoorLook, LookName } from './looks'
export type { Surface, SurfaceLibrary } from './surfaces'
export type { WaterOptions } from './water'

export interface StageOptions extends LightingOptions {
  actor?: MovingShadow
}

/** Outdoor stage for a Y-up perspective scene. The host owns the renderer,
 * camera, geometry, material maps and animation loop. No routes, storage or UI. */
export function createOutdoorStage(renderer:T.WebGLRenderer, scene:T.Scene, camera:T.PerspectiveCamera,
  options:StageOptions) {
  const light=createLighting(scene,renderer,options)
  const skylight=skylightCache(renderer,scene,options.bounds,options.actor?.root)
  const surfaces=surfaceLibrary(light.uniforms,skylight)
  const optics=createOptics(renderer,scene,camera,light,options.actor)
  const details=new Set<(camera:T.PerspectiveCamera, economy:boolean)=>void>()
  let water:WaterSurface | undefined
  let closed=false
  function invalidate() {
    skylight.invalidate()
    light.invalidate()
    water?.reflection.invalidate()
  }
  function resize(economy=false) {
    optics.resize(economy)
    water?.reflection.resize(optics.enhanced)
    light.invalidate()
  }
  function addWater(geometry:T.BufferGeometry, config:WaterOptions) {
    if (water) throw new Error('One continuous water plane per outdoor stage.')
    water=createWater(renderer,scene,camera,geometry,config,light.uniforms)
    water.reflection.resize(optics.enhanced)
    skylight.invalidate()
    return water.mesh
  }
  let fade:ReturnType<typeof transition> | undefined
  function setLook(next:OutdoorLook,seconds=0) {
    fade=seconds>0?transition(light.getLook(),next,seconds):undefined
    if(!fade) {
      light.setLook(next)
      water?.reflection.invalidate(false)
    }
  }
  return {
    surfaces, addWater, getLook:light.getLook, setLook, invalidate, resize,
    // Resolve geometry once from the viewer, before any auxiliary camera
    // renders. Reflections must see the same silhouette as the main view.
    onDetailUpdate(update:(camera:T.PerspectiveCamera, economy:boolean)=>void) {
      details.add(update)
      return ()=>{ details.delete(update) }
    },
    get waterMesh(){return water?.mesh},
    ripple(point:T.Vector3,strength=1){water?.ripple(point,strength)},
    get transitioning(){return !!fade},
    supported:optics.supported,
    prepare:optics.prepare,
    get enhanced(){return optics.enhanced},
    uniforms:light.uniforms,
    render(deltaSeconds=0) {
      if(closed)return
      if(fade){
        light.setLook(fade.step(deltaSeconds))
        if(fade.complete){
          fade=undefined
          water?.reflection.invalidate(false)
        }
      }
      light.update(deltaSeconds)
      for(const update of details)update(camera,!optics.enhanced)
      skylight.draw(water?.mesh)
      water?.update(deltaSeconds)
      water?.reflection.render(deltaSeconds)
      optics.render()
    },
    dispose() {
      if(closed)return
      closed=true
      details.clear()
      skylight.dispose()
      surfaces.dispose()
      optics.dispose()
      water?.dispose()
      light.dispose()
    },
  }
}

export type OutdoorStage=ReturnType<typeof createOutdoorStage>
