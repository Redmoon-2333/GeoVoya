import * as T from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { copyLook, looks } from './looks'
import type { OutdoorLook } from './looks'
import { weatherMap } from './noise'
import { createSky, motes, upperCanopy } from './sky'

export interface LightingOptions {
  /** Local play area, excluding mountains on the horizon. One world unit = 1 m. */
  bounds: T.Box3
  groundLevel: number
  environmentUrl?: string
  canopy?: boolean
  pollen?: boolean
  look?: OutdoorLook
}

function uniforms(options: LightingOptions) {
  return {
    sunDir: {value: new T.Vector3()}, sunTint: {value: new T.Color()},
    skyTint: {value: new T.Color()}, horizonTint: {value: new T.Color()}, hazeTint: {value: new T.Color()},
    elapsed: {value: 0}, windClock: {value: 0}, wetness: {value: 0}, cloud: {value: 0}, lightPower: {value: 0},
    lampPower: {value: 1}, weather: {value: weatherMap()}, groundBase: {value:options.groundLevel},
    // Positive signed distance is dry. Scenes without water have no shoreline.
    surfacePlane: {value: new T.Vector4(0,1,0,100000)},
    economy: {value:false}, hazeAmount:{value:0}, shaftGain:{value:0},
    occlusionGain:{value:0}, bloomGain:{value:0}, warmth:{value:0},
  }
}
export type LightUniforms = ReturnType<typeof uniforms>

export function createLighting(scene: T.Scene, renderer: T.WebGLRenderer, options: LightingOptions) {
  const { bounds, groundLevel } = options
  const size = bounds.getSize(new T.Vector3())
  if (bounds.isEmpty() || !Number.isFinite(size.length()) || size.x * size.z === 0)
    throw new Error('Outdoor lighting needs a finite area with nonzero length and width.')
  const center = bounds.getCenter(new T.Vector3())
  const old = {
    background:scene.background, fog:scene.fog, environment:scene.environment,
    intensity:scene.environmentIntensity, output:renderer.outputColorSpace, tone:renderer.toneMapping, exposure:renderer.toneMappingExposure,
    enabled:renderer.shadowMap.enabled, auto:renderer.shadowMap.autoUpdate, type:renderer.shadowMap.type,
  }
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  const group = new T.Group()
  group.name = 'Outdoor • light and atmosphere'
  scene.add(group)
  const u = uniforms(options)
  const sun = new T.DirectionalLight()
  sun.castShadow = true
  sun.target.position.copy(center)
  const resolution = Math.min(2048,renderer.capabilities.maxTextureSize)
  sun.shadow.mapSize.set(resolution,resolution)
  sun.shadow.radius = 1.58
  sun.shadow.bias = -.00013
  const ambient = new T.HemisphereLight()
  const bounce = new T.DirectionalLight()
  bounce.target.position.copy(center)
  const sky = createSky(u)
  const particles = options.pollen === false ? null : motes(u,bounds)
  const canopy = options.canopy ? upperCanopy(bounds) : null
  group.add(sun,sun.target,ambient,bounce,bounce.target,sky)
  if (particles) group.add(particles)
  if (canopy) group.add(canopy)
  const fog = new T.FogExp2(0xeeeeee)
  scene.fog = fog
  scene.background = fog.color
  const dir = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3()
  const halfSpan = (axis:T.Vector3) => .5*(Math.abs(axis.x)*size.x+Math.abs(axis.y)*size.y+Math.abs(axis.z)*size.z)
  function invalidate() { renderer.shadowMap.needsUpdate = true }
  function aimSun() {
    const axis = u.sunDir.value
    right.crossVectors(axis, new T.Vector3(0,1,0)).normalize()
    up.crossVectors(right,axis)
    const span = Math.max(halfSpan(right),halfSpan(up)) + 2.5
    const reach = Math.max(size.length(),(bounds.max.y-groundLevel+1.5)/axis.y+4)
    sun.position.copy(center).addScaledVector(axis,reach)
    bounce.position.copy(center).addScaledVector(axis,-reach)
    bounce.position.y = center.y + reach*.32
    const camera = sun.shadow.camera
    Object.assign(camera,{left:-span,right:span,top:span,bottom:-span,near:.25,far:reach+size.length()})
    camera.updateProjectionMatrix()
    sun.shadow.normalBias = .70*2*span/sun.shadow.mapSize.x
    if (canopy) {
      canopy.position.set(center.x,groundLevel,center.z)
      canopy.position.addScaledVector(axis,(bounds.max.y+.8-groundLevel)/axis.y)
    }
    invalidate()
  }
  let look = copyLook(options.look ?? looks.dawn)
  function setLook(next: OutdoorLook) {
    const config = copyLook(next)
    look = config
    dir.fromArray(look.sun)
    dir.y = Math.max(.12, dir.y)
    if (Math.abs(dir.x)+Math.abs(dir.z)<.0001) dir.z = -.001
    dir.normalize()
    if (dir.distanceToSquared(u.sunDir.value)>1e-10) { u.sunDir.value.copy(dir); aimSun() }
    sun.color.set(look.beam)
    sun.intensity=look.intensity
    u.sunTint.value.copy(sun.color)
    u.skyTint.value.set(look.sky)
    u.horizonTint.value.set(look.horizon)
    ambient.color.copy(u.skyTint.value).lerp(new T.Color('#f8fcff'),.47)
    ambient.groundColor.set(look.bounce)
    ambient.intensity=look.fill
    bounce.color.copy(u.skyTint.value).lerp(new T.Color('#c2ebff'),.48)
    bounce.intensity=.25*look.fill
    u.hazeTint.value.set(look.haze)
    fog.color.copy(u.hazeTint.value)
    fog.density = look.distanceFog * (u.economy.value ? 1.22 : .86)
    u.hazeAmount.value=look.mist
    u.cloud.value=look.cloud
    u.lightPower.value=look.intensity
    u.wetness.value=look.wetness
    u.lampPower.value=look.lamps
    u.shaftGain.value=look.shafts
    u.occlusionGain.value=look.occlusion
    u.bloomGain.value=look.bloom
    u.warmth.value=look.warmth
    renderer.toneMappingExposure=look.exposure
    scene.environmentIntensity=look.environment
  }
  setLook(look)
  let disposed = false
  // PMREM filtering writes to half-float targets too, even in a direct
  // render. Devices without that capability keep the hemisphere and bounce.
  const forest = options.environmentUrl && renderer.extensions.has('EXT_color_buffer_float') ? new HDRLoader().load(options.environmentUrl, texture => {
    if (disposed) {texture.dispose(); return}
    texture.mapping = T.EquirectangularReflectionMapping
    scene.environment = texture
  },undefined,()=>{ /* Sky and bounce remain active without the optional HDR map. */ }) : undefined
  return {
    sun, uniforms:u, invalidate, setLook, getLook:()=>copyLook(look),
    update(dt:number) { u.elapsed.value += dt; u.windClock.value += dt*look.wind },
    setEconomy(eco:boolean) {
      const next=eco?Math.min(1024,resolution):resolution
      if(sun.shadow.mapSize.x!==next) {
        sun.shadow.mapSize.set(next,next)
        sun.shadow.map?.setSize(next,next)
        sun.shadow.radius=eco ? 1.05 : 1.58
        aimSun()
      }
      u.economy.value=eco
      fog.density=look.distanceFog*(eco?1.22:.86)
    },
    dispose() {
      disposed = true
      group.removeFromParent()
      scene.background=old.background;scene.fog=old.fog
      scene.environment=old.environment;scene.environmentIntensity=old.intensity
      renderer.outputColorSpace=old.output;renderer.toneMapping=old.tone; renderer.toneMappingExposure=old.exposure
      Object.assign(renderer.shadowMap,{type:old.type,enabled:old.enabled,autoUpdate:old.auto,needsUpdate:true})
      forest?.dispose();u.weather.value.dispose();sun.shadow.dispose()
      canopy?.material.map?.dispose()
      for(const obj of [sky,particles,canopy]) {obj?.geometry.dispose();obj?.material.dispose()}
    },
  }
}
export type Lighting = ReturnType<typeof createLighting>
