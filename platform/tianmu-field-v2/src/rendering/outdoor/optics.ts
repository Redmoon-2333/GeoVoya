import * as T from 'three'
import type { Lighting } from './lighting'
import { fullscreen, atmosphere, bloom, composite, economyOutput } from './post'

export interface MovingShadow {
  /** Origin at the character's feet, dimensions in world units. */
  root: T.Object3D
  height: number
  radius: number
  layer?: number
}

function actorMap(renderer:T.WebGLRenderer, scene:T.Scene, actor:MovingShadow, light:Lighting) {
  const { root, height } = actor
  const channel = actor.layer ?? 30
  const added: T.Object3D[] = [], casting:T.Mesh[]=[]
  root.traverse(node=>{
    if (!(node instanceof T.Mesh))return
    // Do not bake a second, stationary silhouette into the terrain shadow.
    if(node.castShadow){node.castShadow=false;casting.push(node)}
    if(node.layers.isEnabled(channel))return
    const mats = Array.isArray(node.material) ? node.material : [node.material]
    if (mats.some(m=>m.depthWrite && m.colorWrite)) {
      added.push(node)
      node.layers.enable(channel)
    }
  })
  const extent = Math.hypot(height * .5, actor.radius) * 1.15
  const key = new T.OrthographicCamera(-extent,extent,extent,-extent,.05,height*6)
  key.layers.set(channel)
  const centre = new T.Vector3()
  const toActor = new T.Matrix4()
  const depth = new T.DepthTexture(256,256,T.UnsignedIntType)
  depth.compareFunction=T.LessEqualCompare
  depth.minFilter=depth.magFilter=T.LinearFilter
  const buffer = new T.WebGLRenderTarget(256,256,{depthTexture:depth})
  const depthOnly = new T.MeshDepthMaterial({colorWrite:false})
  return {
    toActor,depth,
    draw() {
      for(let obj:T.Object3D|null = root; obj; obj=obj.parent) if (!obj.visible) return false
      root.getWorldPosition(centre)
      centre.y += height*.5
      key.position.copy(centre).addScaledVector(light.uniforms.sunDir.value,height*2.3)
      key.lookAt(centre)
      renderer.setRenderTarget(buffer)
      const saved=scene.overrideMaterial
      scene.overrideMaterial=depthOnly
      try { renderer.render(scene,key) } finally { scene.overrideMaterial=saved }
      toActor.multiplyMatrices(key.projectionMatrix,key.matrixWorldInverse)
      return true
    },
    dispose() {
      for(const node of added)node.layers.disable(channel)
      for(const node of casting)node.castShadow=true
      depthOnly.dispose()
      buffer.dispose()
    },
  }
}

function hdrSamples(renderer:T.WebGLRenderer) {
  const gl=renderer.getContext() as WebGL2RenderingContext
  const supported:number[] = Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES) ?? [])
  return Math.max(0,...supported.filter(s=>s<=4))
}

export function createOptics(renderer:T.WebGLRenderer, scene:T.Scene, camera:T.PerspectiveCamera,
  light:Lighting, moving?:MovingShadow) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const samples = hdr ? hdrSamples(renderer) : 0
  const actor = moving ? actorMap(renderer,scene,moving,light) : undefined
  const size = new T.Vector2(), pixel = new T.Vector2()
  const plane = new T.PlaneGeometry(2,2)
  const screen = new T.OrthographicCamera(-1,1,1,-1,0,1)
  const frame = new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),samples,
  })
  // Only allocate the single-sample buffer when running the lighter profile
  // on a float-capable device. No floating point extension -> direct output.
  const lite = new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
  const target = () => new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const air = target(), narrow = target(), broad = target()
  const clipToWorld = new T.Matrix4()
  const common = {
    ...light.uniforms,
    picture:{value:frame.texture},depth:{value:frame.depthTexture},pixel:{value:pixel},
    trees:{value:null as T.DepthTexture | null}, nearPlane:{value:camera.near},farPlane:{value:camera.far},
    inverseProjection:{value:camera.projectionMatrixInverse},world:{value:camera.matrixWorld},
    lightSpace:{value:light.sun.shadow.matrix},
  }
  const pass = (fragmentShader:string, uniforms:Record<string,T.IUniform>, toneMapped=false) =>
    new T.ShaderMaterial({uniforms,vertexShader:fullscreen,fragmentShader,depthTest:false,depthWrite:false,toneMapped})
  const resolveLite=pass(economyOutput,{picture:{value:lite.texture},pixel:{value:pixel}},true)
  const scatter = pass(atmosphere,common)
  const extract = pass(bloom,{source:{value:frame.texture},stepUV:{value:new T.Vector2()},extract:{value:true}})
  const expand = pass(bloom,{source:{value:narrow.texture},stepUV:{value:new T.Vector2()},extract:{value:false}})
  const grade = pass(composite,{
    ...common,air:{value:air.texture},nearBloom:{value:narrow.texture},farBloom:{value:broad.texture},
    casts:{value:false},clipToWorld:{value:clipToWorld},toActor:{value:actor?.toActor ?? new T.Matrix4()},
    silhouette:{value:null},actorBias:{value:.005},
  },true)
  const quad=new T.Mesh(plane,scatter)
  quad.frustumCulled=false
  let enabled=false
  function execute(material:T.ShaderMaterial, target:T.WebGLRenderTarget | null) {
    renderer.setRenderTarget(target)
    quad.material=material
    renderer.render(quad,screen)
  }
  return {
    supported:hdr,
    prepare() {
      // Compile the scene against the same colour space and MSAA state it
      // will use at draw time, not the final tone-mapped screen.
      const saved=renderer.getRenderTarget(), prior=quad.material
      const preparePass=(material:T.ShaderMaterial)=>{
        quad.material=material
        renderer.compile(quad,screen)
      }
      try {
        if(hdr)renderer.setRenderTarget(enabled?frame:lite)
        renderer.compile(scene,camera)
        if(enabled){
          preparePass(scatter)
          preparePass(extract)
          preparePass(expand)
        }
        renderer.setRenderTarget(saved)
        if(hdr)preparePass(enabled?grade:resolveLite)
      } finally {
        quad.material=prior
        if(renderer.getRenderTarget()!==saved)renderer.setRenderTarget(saved)
      }
    },
    get enhanced() {return enabled},
    resize(economy:boolean) {
      enabled=hdr && !economy
      light.setEconomy(!enabled)
      renderer.getDrawingBufferSize(size)
      pixel.set(1/Math.max(1,size.x),1/Math.max(1,size.y))
      if(!enabled) {
        for(const t of [frame,air,narrow,broad])t.setSize(1,1)
        if(hdr)lite.setSize(size.x,size.y)
        return
      }
      lite.setSize(1,1)
      frame.setSize(size.x,size.y)
      air.setSize(Math.ceil(size.x/2),Math.ceil(size.y/2))
      narrow.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4))
      broad.setSize(Math.ceil(size.x/12),Math.ceil(size.y/12))
      extract.uniforms.stepUV!.value.copy(pixel).multiplyScalar(1.36)
      expand.uniforms.stepUV!.value.copy(pixel).multiplyScalar(7.50)
    },
    render() {
      if(!hdr){
        renderer.render(scene,camera)
        return
      }
      const saved=renderer.getRenderTarget()
      if(!enabled){
        renderer.setRenderTarget(lite)
        renderer.render(scene,camera)
        execute(resolveLite,saved)
        return
      }
      renderer.setRenderTarget(frame)
      renderer.render(scene,camera)
      const map=light.sun.shadow.map?.depthTexture
      if(!map) {
        // Shadows may have been disabled on a limited device or by the host.
        renderer.setRenderTarget(saved)
        renderer.render(scene,camera)
        return
      }
      common.trees.value=map
      common.nearPlane.value=camera.near
      common.farPlane.value=camera.far
      clipToWorld.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
      const casts=actor?.draw() ?? false
      grade.uniforms.casts!.value=casts
      // Even a disabled shadow sampler needs a valid comparison texture. The
      // first render may be first-person, or the scene may have no actor at all.
      grade.uniforms.silhouette!.value=casts ? actor!.depth : map
      execute(scatter,air)
      execute(extract,narrow)
      execute(expand,broad)
      execute(grade,saved)
    },
    dispose() {
      actor?.dispose()
      for (const r of [frame,lite,air,narrow,broad,plane,scatter,extract,expand,grade,resolveLite])r.dispose()
    },
  }
}
