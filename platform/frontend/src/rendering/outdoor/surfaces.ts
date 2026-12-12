import * as T from 'three'
import type { LightUniforms } from './lighting'
import { shelterUniforms, shelterSample, shelterLight, type SkyCache } from './skylight'

export type Surface = 'rock' | 'timber' | 'bark' | 'soil' | 'leaves' | 'grass' | 'fabric' | 'tile'
type Lit = T.MeshStandardMaterial | T.MeshLambertMaterial
type Shader = Parameters<T.Material['onBeforeCompile']>[0]

const lightData = /* glsl */ `
  varying vec3 surfacePoint;
  uniform vec3 sunDir, sunTint, skyTint;
  uniform float wetness, groundBase, lightPower, cloud, windClock;
  uniform vec4 surfacePlane;
  uniform sampler2D weather;
  uniform bool economy;
`
const position = /* glsl */ `
  mat4 objectFrame = modelMatrix;
  #ifdef USE_INSTANCING
    objectFrame = modelMatrix * instanceMatrix;
  #endif
  surfacePoint = (objectFrame*vec4(transformed,1.)).xyz;
`

// Grain runs along each beam's longest local axis, in metres. A rotated beam
// carries its grain with it. This also handles nonuniformly scaled instances.
const timberUV = /* glsl */ `
  vec3 span = vec3(length(objectFrame[0].xyz),length(objectFrame[1].xyz),length(objectFrame[2].xyz));
  vec3 plank = transformed*span;
  vec2 grainUV = span.y>max(span.x,span.z) ? vec2(plank.y,plank.x+plank.z) :
    (span.z>span.x ? vec2(plank.z,plank.x+plank.y) : vec2(plank.x,plank.y+plank.z));
  grainUV = grainUV.yx*vec2(1.78,.56) + fract(objectFrame[3].xz*.673);
  #ifdef USE_MAP
    vMapUv = grainUV;
  #endif
  #ifdef USE_NORMALMAP
    vNormalMapUv = grainUV;
  #endif
`

// Projection weights, rather than the UVs of individual rock primitives,
// determine which face supplies the grain. This avoids streaks on steep faces.
const rockNormal = /* glsl */ `
  vec3 stoneAxis = transformDirectionByInverseViewMatrix(normal,viewMatrix);
  vec3 w = pow(abs(stoneAxis),vec3(4.));
  w /= max(.001,w.x+w.y+w.z);
  vec3 st = surfacePoint * .91;
  #ifdef USE_MAP
    vec3 veining = texture2D(map,st.zy).rgb*w.x + texture2D(map,st.xz).rgb*w.y + texture2D(map,st.xy).rgb*w.z;
    float grit = dot(veining,vec3(.45,.40,.15));
    diffuseColor.rgb *= mix(vec3(.34,.37,.39),vec3(1.11,1.12,1.09),smoothstep(.10,.60,grit));
  #endif
  #ifdef USE_NORMALMAP
    if(!economy){
      vec2 sx=texture2D(normalMap,st.zy).rg*2.-1.;
      vec2 sy=texture2D(normalMap,st.xz).rg*2.-1.;
      vec2 sz=texture2D(normalMap,st.xy).rg*2.-1.;
      vec3 n=vec3(0.,sx.y,sx.x)*w.x+vec3(sy.x,0.,sy.y)*w.y+vec3(sz,0.)*w.z;
      normal = normalize(normal + mat3(viewMatrix)*(n*normalScale.x*.67));
    }
  #endif
`

const weathering = /* glsl */ `
  float aboveWater = dot(vec4(surfacePoint,1.),surfacePlane);
  float shoreWeight=0.;
  if(inside>.0 && aboveWater<2.6)
    shoreWeight=textureLod(waterAtlas,atlasPos,max(0.,skyLod-.86)).r*inside;
  float bankZone=smoothstep(.03,.43,shoreWeight);
  vec2 naturalUV = surfacePoint.xz + surfacePoint.y*vec2(.57,-.78);
  vec4 large = texture2D(weather, naturalUV*.138);
  vec4 fine = texture2D(weather, naturalUV*1.09+large.rb*.10);
  float pores = clamp(.64*large.r+.36*fine.r,0.,1.);
  float upward = max(0.,transformDirectionByInverseViewMatrix(normal,viewMatrix).y);
  float tide = bankZone*(1.-smoothstep(.035,.22,aboveWater+(fine.r-.5)*.23));
  float pooling = smoothstep(.76,.99,upward)*smoothstep(.35,.62,pores);
  float film = clamp(tide + wetness * (.26+.91*pooling+.13*pores),0.,1.);
`
const moisture = /* glsl */ `
  diffuseColor.rgb *= (1. + (fine.r-.5)*.28)*(1.-film*.21);
  roughnessFactor = mix(roughnessFactor, .215+.155*large.b, film);
  // A submerged surface reflects at the air/water boundary, not twice.
  float underwater=smoothstep(.43,.86,shoreWeight)*(1.-smoothstep(-.12,.035,aboveWater));
  roughnessFactor=mix(roughnessFactor,.85,underwater);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.72,.67),underwater);
  vec3 rippleNormal = vec3(fine.g-.5, (large.g-.5)*.6, fine.a-.5);
  normal = normalize(normal+mat3(viewMatrix)*rippleNormal*(.087-.051*film));
`
const moss = /* glsl */ `
  float humidity = bankZone*(1.-smoothstep(.35,2.6,aboveWater));
  float growth = .40*large.r+.22*large.b+.38*fine.r+.15*upward+.075*humidity;
  float fleck = texture2D(weather,naturalUV*4.9).r;
  float mossCover = smoothstep(.694,.796,growth+.114*(fleck-.5));
  mossCover *= smoothstep(-.03,.14,aboveWater);
  vec3 mossTint = mix(vec3(.036,.064,.021),vec3(.24,.29,.074),smoothstep(.19,.79,fleck));
  diffuseColor.rgb=mix(diffuseColor.rgb,mossTint*(.40+.72*upward),mossCover*.78);
  roughnessFactor=mix(roughnessFactor,.92,mossCover*.8);
`
const bark = /* glsl */ `
  float forestFloor = 1.-smoothstep(.18,2.72,surfacePoint.y-groundBase);
  float lichen = smoothstep(.54,.68,pores+.136*forestFloor+.033*upward+fine.b*.043);
  vec3 olive = vec3(.087,.139,.040)*(.54+fine.r);
  diffuseColor.rgb=mix(diffuseColor.rgb,olive,lichen*(.21+.59*forestFloor));
  diffuseColor.rgb *= (.85+large.r*.32)*(1.-.12*forestFloor);
`
const ground = /* glsl */ `
  // Erosion exposes broken seams on steep terrain and at cut banks.
  // Use the geometric slope so a noisy normal map cannot erode a flat path.
  float slope=1.-max(0.,transformDirectionByInverseViewMatrix(nonPerturbedNormal,viewMatrix).y);
  float wall=smoothstep(.23,.64,slope+(large.b-.5)*.21);
  if(wall>.0){
    vec2 cut=vec2(surfacePoint.x*.37+surfacePoint.z*.45,surfacePoint.y*1.21);
    cut.y+=.11*large.r+.087*sin(surfacePoint.z*.49)+.17*cut.x;
    vec4 layers=texture2D(weather,cut*.27);
    float fracture=smoothstep(.58,.71,layers.r+.13*(fine.b-.5));
    float strata=clamp(.55+.86*layers.b+(.5-fine.r)*.52-.38*fracture,.23,1.32);
    vec3 mineral=mix(vec3(.059,.073,.064),vec3(.204,.180,.133),layers.r);
    diffuseColor.rgb=mix(diffuseColor.rgb,mineral*strata,wall*.83);
  }
  float basin = smoothstep(.53,.69,pores)*smoothstep(.84,.987,upward);
  film = max(film, bankZone*(1.-smoothstep(.11,.33,aboveWater))*upward);
  film = max(film,wetness*basin);
  diffuseColor.rgb*=mix(vec3(.68,.76,.65),vec3(1.30,1.18,1.06),large.r);
  roughnessFactor=mix(roughnessFactor,.23,basin*wetness);
`

const firedClay = /* glsl */ `
  float patina=smoothstep(.48,.68,large.b*.57+fine.r*.43);
  diffuseColor.rgb*=mix(vec3(1.08,1.03,.94),vec3(.71,.81,.81),patina);
  film=max(film,wetness*(.79+.21*pores)*smoothstep(.08,.51,upward));
  roughnessFactor=mix(.64,.83,patina);
`

// Project the cloud field from the sky toward the sun. Direct light and
// the transmitted leaf light change together. Ambient occlusion stays put.
const cloudShadow = /* glsl */ `
  float clearSun=1.;
  if(!economy){
    vec2 skyUV=sunDir.xz/max(.045,sunDir.y+.12)*vec2(.078,.14);
    skyUV+=vec2(windClock*.00072,0.);
    vec2 deck=surfacePoint.xz-sunDir.xz*(surfacePoint.y-groundBase)/max(.12,sunDir.y);
    vec4 weatherCell=texture2D(weather,skyUV+deck*vec2(.0064,.0085));
    float vapor=smoothstep(.34,.68,.56*weatherCell.b+.44*weatherCell.r);
    clearSun=1.-vapor*min(.59,.078+.57*cloud);
    reflectedLight.directDiffuse*=clearSun;
    reflectedLight.directSpecular*=clearSun;
  }
`
const lightVisibility = /* glsl */ `
  float openSky = clearSun;
  #if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0
    vec3 lsc = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
    if(all(greaterThan(lsc.xy,vec2(.001))) && all(lessThan(lsc.xy,vec2(.999))))
      openSky *= texture(directionalShadowMap[0],lsc-vec3(0.,0.,.00064));
  #endif
`
const translucent = /* glsl */ `
  vec3 toLight=mat3(viewMatrix)*sunDir;
  float transmit = max(0.,dot(-normalize(vViewPosition),toLight));
  float through = (.20+.32*abs(dot(normal,toLight))) * (.34+.95*pow(transmit,4.));
  vec3 unlit = diffuseColor.rgb;
  vec3 golden = unlit * vec3(1.78,1.32,.50) + vec3(.081,.087,.016);
  outgoingLight += golden*sunTint*lightPower*openSky*through*.22;
  outgoingLight += unlit * (.038+.078*transmit);
  float dew = pow(max(0., dot(normal,normalize(normalize(vViewPosition)+toLight))),32.);
  outgoingLight += sunTint * dew * wetness * openSky * .16;
`
const cloth = /* glsl */ `
  vec3 keyLight=mat3(viewMatrix)*sunDir;
  float faceUp=max(0.,transformDirectionByInverseViewMatrix(normal,viewMatrix).y);
  outgoingLight*=1.-.14*wetness*(.38+.62*faceUp);
  float thread=pow(1.-min(1.,abs(dot(normal, normalize(vViewPosition)))),2.4);
  outgoingLight+=thread*sunTint*openSky*max(0.,dot(normal,keyLight)+.42)*lightPower*.11;
  outgoingLight+=skyTint*thread*faceUp*wetness*.068;
`
const filmHighlight = /* glsl */ `
  vec3 viewDir=normalize(cameraPosition-surfacePoint);
  vec3 surfNormal=transformDirectionByInverseViewMatrix(normal,viewMatrix);
  float gloss = pow(1.-clamp(dot(surfNormal,viewDir),0.,1.),4.);
  float upSky = max(0.,reflect(-viewDir,surfNormal).y);
  outgoingLight += skyTint*(.012+.115*gloss)*film*film*(1.-underwater)*(.21+.79*upSky);
`

function bind(shader:Shader,kind:Surface,shared:LightUniforms,skylight:SkyCache) {
  Object.assign(shader.uniforms,shared)
  shader.vertexShader = 'varying vec3 surfacePoint;\n' + shader.vertexShader.replace(
    '#include <project_vertex>', position+(kind==='timber'?timberUV:'')+'\n#include <project_vertex>')
  let frag = lightData+shader.fragmentShader.replace('#include <lights_fragment_end>',
    '#include <lights_fragment_end>\n'+cloudShadow)
  const leaf=kind==='leaves'||kind==='grass'
  if (leaf || kind==='fabric') {
    if(leaf) {
      // Subpixel triangles can cover a sample without covering the pixel
      // centre. Centroid interpolation keeps the green colour gradient inside
      // each blade instead of extrapolating it to negative or HDR values.
      const atSample=(chunk:string)=>chunk.replace('varying vec4 vColor;', 'centroid varying vec4 vColor;')
      shader.vertexShader=shader.vertexShader.replace('#include <color_pars_vertex>',atSample(T.ShaderChunk.color_pars_vertex))
      frag=frag.replace('#include <color_pars_fragment>',atSample(T.ShaderChunk.color_pars_fragment))
      // Don't let blades cross the near plane of a low camera.
      frag=frag.replace('#include <alphatest_fragment>',`
        #include <alphatest_fragment>
        if(dot(vViewPosition,vViewPosition) < .22) discard;
      `)
    }
    frag=frag.replace('#include <opaque_fragment>',
      lightVisibility+(leaf?translucent:cloth)+'\n#include <opaque_fragment>')
  } else {
    if(kind==='rock')frag=frag.replace('#include <map_fragment>','')
    const normalMap=kind==='rock'?rockNormal:'#include <normal_fragment_maps>\n'
    const patina=kind==='bark'?bark:kind==='rock'?moss:kind==='soil'?ground:kind==='tile'?firedClay:''
    Object.assign(shader.uniforms,skylight.uniforms)
    frag=shelterUniforms+frag
    const damp='film *= 1.-.81*sheltered*(1.-tide);\n'
    frag=frag.replace('#include <normal_fragment_maps>',normalMap+shelterSample+weathering+patina+damp+moisture)
    frag=frag.replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+shelterLight)
    frag=frag.replace('#include <opaque_fragment>',filmHighlight+'\n#include <opaque_fragment>')
  }
  shader.fragmentShader=frag
}

/** Bind to the material, not a particular mesh name, UV layout or story.
 * Existing onBeforeCompile hooks run first. No global shader chunks are changed. */
export function surfaceLibrary(shared:LightUniforms,skylight:SkyCache) {
  const resets = new Map<T.Material,()=>void>()
  function apply<M extends Lit>(material:M,kind:Surface):M {
    if(resets.has(material)) return material
    if(material instanceof T.MeshLambertMaterial && !['leaves','grass','fabric'].includes(kind))
      throw new Error('Wet surfaces use MeshStandardMaterial for roughness.')
    const original=material.onBeforeCompile
    const previousKey=material.customProgramCacheKey
    const key=previousKey.call(material)
    const coverage=material.alphaToCoverage
    if(kind==='leaves')material.alphaToCoverage=true
    material.onBeforeCompile=(shader,renderer)=>{
      original.call(material,shader,renderer)
      bind(shader,kind,shared,skylight)
    }
    material.customProgramCacheKey=()=>key+'|outdoor:'+kind
    material.needsUpdate=true
    resets.set(material,()=>{
      material.onBeforeCompile=original
      material.customProgramCacheKey=previousKey
      material.alphaToCoverage=coverage
      material.needsUpdate=true
    })
    return material
  }
  return { apply, dispose() {for(const reset of resets.values())reset();resets.clear()} }
}
export type SurfaceLibrary = ReturnType<typeof surfaceLibrary>
