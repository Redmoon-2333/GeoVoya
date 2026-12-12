import * as T from 'three'
import { sunlight } from './valleyDawn'

const fullscreen = `
  varying vec2 coord;
  void main() {
    coord = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`

// Work at a third of the drawing-buffer resolution. Step in light space to
// measure which portions of the camera ray are lit between the cedars.
const scattering = `
  precision highp sampler2DShadow;
  varying vec2 coord;
  uniform sampler2D picture, depth;
  uniform sampler2DShadow trees;
  uniform mat4 inverseProjection, world, lightSpace;
  uniform vec3 sunDir;
  uniform vec2 pixel;
  float dither(vec2 xy) {
    return fract(52.982 * fract(dot(xy, vec2(.06711056, .00583715))));
  }
  void main(){
    float z = texture2D(depth, coord).r;
    vec4 eye = inverseProjection * vec4(coord*2.-1., z*2.-1., 1.);
    vec3 ray = mat3(world) * (eye.xyz / eye.w);
    float reach = min(length(ray), 37.);
    vec3 dir = normalize(ray);
    vec3 stepLight = mat3(lightSpace) * dir * (reach / 18.);
    vec3 start = (lightSpace * world[3]).xyz;
    vec3 p = start + stepLight * dither(gl_FragCoord.xy);
    float sun = 0.;
    for(int i=0; i<18; i++) {
      vec2 border = smoothstep(vec2(.0), vec2(.05), min(p.xy, 1.-p.xy));
      sun += texture(trees,p) * border.x * border.y;
      p += stepLight;
    }
    float forward = pow(max(dot(dir,sunDir),0.),4.);
    float scattering = (sun/18.) * (1.-exp(-.046*reach)) * (.019+forward*.198);
    vec3 glow = vec3(0.);
    for(int i=0;i<8;i++){
      float angle = float(i)*2.39996;
      vec2 delta = pixel*sqrt(float(i)+.3)*3.6*vec2(cos(angle),sin(angle));
      vec3 tap = texture2D(picture, coord+delta).rgb;
      glow += clamp(tap-.84,0.,2.8);
    }
    gl_FragColor = vec4(glow*.125,scattering);
  }
`

const composite = `
  precision highp sampler2DShadow;
  varying vec2 coord;
  uniform sampler2D picture, depth, air;
  uniform sampler2DShadow trees, silhouette;
  uniform mat4 clipToWorld, lightSpace, toHiker;
  uniform bool casts;
  // Project the hiker's moving silhouette onto the actual surface under each pixel.
  float hikerShadow(float distanceToEye) {
    if (!casts || distanceToEye > 10.) return 0.;
    vec4 point = clipToWorld * vec4(coord * 2. - 1., texture2D(depth,coord).r * 2. - 1., 1.);
    point /= point.w;
    vec3 p = (toHiker * point).xyz * .5 + .5;
    if (any(lessThan(p,vec3(.01))) || any(greaterThan(p,vec3(.99)))) return 0.;
    p.z -= .006;
    vec2 s = vec2(.0048,0.);
    float lit = .2 * (texture(silhouette,p) + texture(silhouette,p+s.xyy)
      + texture(silhouette,p-s.xyy) + texture(silhouette,p+s.yxy) + texture(silhouette,p-s.yxy));
    vec3 spot = (lightSpace * point).xyz;
    float daylight = texture(trees, spot - vec3(0.,0.,.0004));
    return (1. - lit) * (.15 + daylight * .54);
  }
  uniform float nearPlane, farPlane;
  uniform vec2 pixel;
  float viewDistance(vec2 uv) {
    float z = texture2D(depth,uv).r;
    return nearPlane*farPlane/(farPlane-z*(farPlane-nearPlane));
  }
  float shade(vec2 delta, float here){
    float gap = here-viewDistance(coord+delta);
    return smoothstep(.024,.18,gap) * (1.-smoothstep(.23,.82,gap));
  }
  void main(){
    float distanceToEye = viewDistance(coord);
    vec3 color = texture2D(picture,coord).rgb;
    float ao = 0.;
    if(distanceToEye < 24.){
      vec2 radius = pixel*clamp(38./distanceToEye,2.,11.);
      for(int i=0;i<8;i++){
        float angle = float(i)*2.39996;
        ao += shade(vec2(cos(angle),sin(angle)) * radius * (.32+.1*float(i)), distanceToEye);
      }
    }
    color *= 1.-min(ao*.059,.27);
    color *= 1. - vec3(1.,.89,.72)*hikerShadow(distanceToEye);
    vec4 haze = texture2D(air,coord)*.40;
    vec2 blur = 3.5*pixel;
    haze += texture2D(air,coord+blur)*.15;
    haze += texture2D(air,coord-blur)*.15;
    haze += texture2D(air,coord+vec2(blur.x,-blur.y))*.15;
    haze += texture2D(air,coord+vec2(-blur.x,blur.y))*.15;
    color += vec3(1.,.75,.38)*haze.a + .085*haze.rgb;
    float luma = dot(color, vec3(.2126,.7152,.0722));
    color = mix(vec3(luma), color, 1.12);
    color = max(vec3(0.), color-.01) * vec3(.93,1.01,1.06);
    color += vec3(.001,.005,.009)*(1.-smoothstep(.0,.24,luma));
    vec2 uv = coord-.5;
    color *= 1.04 - .44*dot(uv,uv);
    gl_FragColor = vec4(max(color,vec3(0.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function valleyOptics(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera,
  sun: T.DirectionalLight, hiker: T.Group) {
  const supportsHDR = renderer.extensions.has('EXT_color_buffer_float')
  const size = new T.Vector2()
  const pixel = new T.Vector2()
  const plane = new T.PlaneGeometry(2, 2)
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType, depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  const air = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const common = { picture: { value: frame.texture }, depth: { value: frame.depthTexture }, pixel: { value: pixel } }
  const scatter = new T.ShaderMaterial({
    uniforms: {
      ...common, sunDir: { value: sunlight }, trees: { value: null },
      inverseProjection: { value: camera.projectionMatrixInverse },
      world: { value: camera.matrixWorld }, lightSpace: { value: sun.shadow.matrix },
    },
    vertexShader: fullscreen, fragmentShader: scattering, depthTest: false, depthWrite: false, toneMapped: false,
  })
  // Isolate the animated character on its own layer. This keeps the expensive
  // valley-wide depth map static while still resolving the straps and limbs.
  hiker.traverse(node => {
    if (node instanceof T.Mesh && node.material instanceof T.MeshStandardMaterial) node.layers.enable(1)
  })
  const key = new T.OrthographicCamera(-1.32,1.32,1.32,-1.32,.1,10)
  key.layers.set(1)
  const centre = new T.Vector3()
  const toHiker = new T.Matrix4(), clipToWorld = new T.Matrix4()
  const actorDepth = new T.DepthTexture(256,256,T.UnsignedIntType)
  actorDepth.compareFunction = T.LessEqualCompare
  actorDepth.minFilter = actorDepth.magFilter = T.LinearFilter
  const silhouette = new T.WebGLRenderTarget(256,256,{depthTexture: actorDepth})
  const depthOnly = new T.MeshDepthMaterial({colorWrite:false})
  const casts = { value: false }
  const grade = new T.ShaderMaterial({
    uniforms: {
      ...common, air: { value: air.texture }, nearPlane: { value: camera.near }, farPlane: { value: camera.far },
      casts, clipToWorld: { value: clipToWorld }, toHiker: { value: toHiker }, silhouette: { value: actorDepth },
      trees: scatter.uniforms.trees!, lightSpace: { value: sun.shadow.matrix },
    },
    vertexShader: fullscreen, fragmentShader: composite, depthTest: false, depthWrite: false,
  })
  const quad = new T.Mesh(plane, scatter)
  quad.frustumCulled = false
  let enabled = false
  return {
    resize(economy: boolean) {
      enabled = supportsHDR && !economy
      renderer.getDrawingBufferSize(size)
      pixel.set(1/size.x, 1/size.y)
      // Release the multisample buffers on the school profile.
      if (!enabled) {
        frame.setSize(1,1)
        air.setSize(1,1)
        return
      }
      frame.samples = Math.min(4, renderer.capabilities.maxSamples)
      frame.setSize(size.x, size.y)
      air.setSize(Math.ceil(size.x/3), Math.ceil(size.y/3))
    },
    render() {
      if (!enabled) {
        renderer.render(scene, camera)
        return
      }
      renderer.setRenderTarget(frame)
      renderer.render(scene, camera)
      scatter.uniforms.trees!.value = sun.shadow.map?.depthTexture
      casts.value = hiker.visible
      // A camera raised before the first third-person frame has no actor target yet.
      // WebGL still validates every shadow sampler, even when casts is false.
      grade.uniforms.silhouette!.value = casts.value ? actorDepth : scatter.uniforms.trees!.value
      if (casts.value) {
        centre.copy(hiker.position)
        centre.y += .91
        key.position.copy(centre).addScaledVector(sunlight,4)
        key.lookAt(centre)
        renderer.setRenderTarget(silhouette)
        const saved = scene.overrideMaterial
        scene.overrideMaterial = depthOnly
        try { renderer.render(scene,key) } finally { scene.overrideMaterial = saved }
        toHiker.multiplyMatrices(key.projectionMatrix, key.matrixWorldInverse)
        clipToWorld.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
      }
      renderer.setRenderTarget(air)
      quad.material = scatter
      renderer.render(quad, screen)
      renderer.setRenderTarget(null)
      quad.material = grade
      renderer.render(quad, screen)
    },
    dispose() {
      silhouette.dispose()
      depthOnly.dispose()
      frame.dispose()
      air.dispose()
      plane.dispose()
      scatter.dispose()
      grade.dispose()
    },
  }
}
