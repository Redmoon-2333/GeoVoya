import * as T from 'three'

/**
 * Capture the actual top surface once, in world coordinates. RGB approximates
 * the local diffuse bounce colour. A is elevation. Mip levels give us wide
 * and narrow windows on sky access without baking a second UV channel.
 */
export function skylightCache(renderer:T.WebGLRenderer,scene:T.Scene,bounds:T.Box3,actor?:T.Object3D) {
  const span=bounds.getSize(new T.Vector3()).add(new T.Vector3(4,4,4))
  const center=bounds.getCenter(new T.Vector3())
  const floor=bounds.min.y-2
  const size=Math.min(renderer.capabilities.maxTextureSize,1024)
  const cache=new T.WebGLRenderTarget(size,size,{
    type:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
  })
  cache.texture.name='Outdoor • sky visibility and diffuse colour'
  const camera=new T.OrthographicCamera(-span.x/2,span.x/2,span.z/2,-span.z/2,.1,span.y+2)
  camera.position.copy(center)
  camera.position.y=floor+span.y+1
  camera.up.set(0,0,-1)
  camera.lookAt(center)
  const uniforms={
    skyAtlas:{value:cache.texture},
    waterAtlas:{value:null as T.Texture|null},
    skyFrame:{value:new T.Vector4(center.x,center.z,1/span.x,-1/span.z)},
    skyHeights:{value:new T.Vector2(floor,span.y)},
    skyLod:{value:Math.log2(.38*size/Math.max(span.x,span.z))},
  }
  const paint=new T.ShaderMaterial({
    uniforms:{skyHeights:uniforms.skyHeights},
    vertexColors:true,side:T.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec4 sampleData;
      uniform vec2 skyHeights;
      void main(){
        vec4 p=vec4(position,1.);
        vec3 pigment=color.rgb;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        #ifdef USE_INSTANCING_COLOR
          pigment*=instanceColor.rgb;
        #endif
        p=modelMatrix*p;
        sampleData=vec4(pigment,clamp((p.y-skyHeights.x)/skyHeights.y,0.,1.));
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 sampleData;
      void main() { gl_FragColor=sampleData; }
    `,
  })
  // A river occupies only part of its mathematical plane. A separate,
  // single-channel footprint keeps dry valleys below that plane dry.
  let footprint:T.WebGLRenderTarget | undefined, outline:T.Mesh<T.BufferGeometry,T.ShaderMaterial> | undefined
  function recordShore(water:T.Mesh) {
    if(!outline || !footprint){
      const side=Math.max(1,Math.floor(size/2))
      footprint=new T.WebGLRenderTarget(side,side,{
        depthBuffer:false,format:T.RedFormat,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
      })
      footprint.texture.name='Outdoor • water coverage'
      uniforms.waterAtlas.value=footprint.texture
      const paintWater=new T.ShaderMaterial({
        side:T.DoubleSide,depthWrite:false,depthTest:false,
        defines:water.geometry.hasAttribute('shore')?{USE_SHORE:1}:{},
        vertexShader:`
          #ifdef USE_SHORE
            attribute vec2 shore;
          #endif
          varying float level;
          void main() {
            #ifdef USE_SHORE
              level=shore.x;
            #else
              level=1.;
            #endif
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader:`
          varying float level;
          void main() {gl_FragColor=vec4(smoothstep(-.28,.01,level),0.,0.,1.);}`,
      })
      outline=new T.Mesh(water.geometry,paintWater)
      outline.matrixAutoUpdate=false
    }
    outline.geometry=water.geometry
    water.updateWorldMatrix(true,false)
    outline.matrix.copy(water.matrixWorld)
    outline.matrixWorldNeedsUpdate=true
    renderer.setRenderTarget(footprint)
    renderer.clear()
    renderer.render(outline,camera)
  }
  let dirty=true
  function draw(water?:T.Mesh) {
    if(!dirty)return
    const hidden:T.Object3D[]=[]
    const saved=renderer.getRenderTarget(), background=scene.background, prev=scene.overrideMaterial
    const clearColor=renderer.getClearColor(new T.Color()), alpha=renderer.getClearAlpha()
    const shadow=renderer.shadowMap.enabled
    try {
      // Exclude thin foliage cards and moving geometry. Their cutout masks
      // belong to the solar shadow map; a roof should shelter more than a twig.
      const ignore=(m:T.Material)=>!m.visible||m.transparent||m.alphaTest>0||!m.depthWrite||!m.colorWrite
      scene.traverse(obj=>{
        if(!obj.visible)return
        if(obj===actor || obj.userData.outdoorDynamic || obj instanceof T.Points || obj instanceof T.Line ||
          (obj instanceof T.Mesh && (obj.geometry.userData.omitFromMirror ||
            (Array.isArray(obj.material)?obj.material.every(ignore):ignore(obj.material))))) {
          obj.visible=false
          hidden.push(obj)
        }
      })
      scene.background=null
      scene.overrideMaterial=paint
      renderer.shadowMap.enabled=false
      renderer.setRenderTarget(cache)
      renderer.setClearColor(0,0)
      renderer.clear()
      renderer.render(scene,camera)
      if(water)recordShore(water)
      dirty=false
    } finally {
      renderer.setClearColor(clearColor,alpha)
      renderer.setRenderTarget(saved)
      renderer.shadowMap.enabled=shadow
      scene.overrideMaterial=prev
      scene.background=background
      for(const obj of hidden)obj.visible=true
    }
  }
  return {
    uniforms,draw,invalidate(){dirty=true},
    dispose(){cache.dispose();paint.dispose();outline?.material.dispose();footprint?.dispose()},
  }
}
export type SkyCache=ReturnType<typeof skylightCache>

export const shelterUniforms=/* glsl */ `
  uniform sampler2D skyAtlas,waterAtlas;
  uniform vec4 skyFrame;
  uniform vec2 skyHeights;
  uniform float skyLod;
`

export const shelterSample=/* glsl */ `
  vec2 atlasPos=(surfacePoint.xz-skyFrame.xy)*skyFrame.zw+.5;
  vec2 falloff=smoothstep(vec2(.0),vec2(.042),min(atlasPos,1.-atlasPos));
  float inside=falloff.x*falloff.y;
  float localHeight=surfacePoint.y-skyHeights.x;
  vec4 nearSky=textureLod(skyAtlas,atlasPos,skyLod);
  float localWall=nearSky.a*skyHeights.y-localHeight;
  float sheltered=smoothstep(.13,.74,localWall)*inside;
  vec3 palette=nearSky.rgb;
  float shadeAccess=.24*sheltered;
  if(!economy) {
    vec2 toward=transformDirectionByInverseViewMatrix(normal,viewMatrix).xz*skyFrame.zw;
    vec4 broadSky=textureLod(skyAtlas,atlasPos+toward*.57,skyLod+2.27);
    palette=mix(palette,broadSky.rgb,.67);
    float wide=broadSky.a*skyHeights.y-localHeight;
    float contact=textureLod(skyAtlas,atlasPos+toward*.07,skyLod-1.12).a*skyHeights.y-localHeight;
    shadeAccess+=inside*(.15*smoothstep(.25,2.1,wide)+.22*smoothstep(.063,.28,contact));
  }
`

export const shelterLight=/* glsl */ `
  vec3 bounced = mix(vec3(1.),vec3(.90)+min(vec3(.34),palette)*.87,inside);
  reflectedLight.indirectDiffuse *= bounced * (1.-shadeAccess);
  reflectedLight.indirectSpecular *= 1.-shadeAccess*.84;
`
