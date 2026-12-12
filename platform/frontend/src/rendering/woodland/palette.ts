import * as T from 'three'
import type { OutdoorStage } from '../outdoor'

// Bundled base mip levels keep all surfaces textured during a slow first load.
const previews = import.meta.glob<string>('../../assets/valley/maps/*.webp',{
  query:'?inline',import:'default',eager:true,
})

type Subscriber = (texture:T.Texture)=>void
type Entry = { users:Subscriber[]; current?:T.Texture; full?:T.Texture }

/** Each URL gets one GL texture per scene, including when several stone or
 * timber materials need the same normal map. Subscribers upgrade together. */
export function forestMaps() {
  const manager=new T.LoadingManager(), quick=new T.LoadingManager()
  const full=new Promise<void>(resolve=>{ manager.onLoad=resolve })
  const visible=new Promise<void>(resolve=>{ quick.onLoad=resolve })
  const loader=new T.TextureLoader(manager), previewLoader=new T.TextureLoader(quick)
  const entries=new Map<string,Entry>()
  const textures=new Set<T.Texture>()
  const ready=Promise.race([full,visible.then(()=>new Promise<void>(r=>window.setTimeout(r,850)))])
  let closed=false
  function progressive(file:string, apply:Subscriber) {
    const cached=entries.get(file)
    if(cached) {
      cached.users.push(apply)
      if(cached.current)apply(cached.current)
      return
    }
    const entry:Entry={users:[apply]}
    entries.set(file,entry)
    const stem=file.split('/').pop()!.replace(/\.jpg$/,'.webp')
    const prefix='../../assets/valley/maps/'
    const preview=previews[prefix+stem] ?? previews[prefix+'atlas-'+stem]
    function use(t:T.Texture) {
      if(closed || (entry.current===entry.full && !!entry.full && t!==entry.full)) {
        textures.delete(t);t.dispose();return
      }
      const older=entry.current
      entry.current=t
      t.name=file
      for(const update of entry.users)update(t)
      if(older) {textures.delete(older);older.dispose()}
    }
    if(preview)textures.add(previewLoader.load(preview,use))
    entry.full=loader.load(import.meta.env.BASE_URL+file,use)
    textures.add(entry.full)
  }
  function map(file:string,mat:T.MeshStandardMaterial|T.MeshLambertMaterial,normal=false) {
    progressive(file,texture=>{
      texture.wrapS=texture.wrapT=T.RepeatWrapping
      texture.anisotropy=4
      if(normal && mat instanceof T.MeshStandardMaterial) {
        mat.normalMap=texture
        mat.normalScale.setScalar(.65)
      } else {
        texture.colorSpace=T.SRGBColorSpace
        mat.map=texture
      }
      mat.needsUpdate=true
    })
  }
  function dispose() {
    closed=true
    for(const t of textures)t.dispose()
    textures.clear();entries.clear()
  }
  return {ready,progressive,map,dispose,textures}
}

export type MapLibrary = ReturnType<typeof forestMaps>
export function treeBark(stage:OutdoorStage,maps:MapLibrary) {
  const bark=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93})
  bark.color.setRGB(2.24,2.18,2.10)
  maps.map('cedar-study/bark.jpg',bark)
  maps.map('cedar-study/bark-n.jpg',bark,true)
  bark.onBeforeCompile = shader => {
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 barkSample=texture2D(map,vMapUv).rgb;
        float veins=dot(barkSample,vec3(.34,.54,.12));
        diffuseColor.rgb*=.69*barkSample+vec3(.54,.52,.47)*sqrt(veins);
      #else
        diffuseColor.rgb*=vec3(.13,.104,.085);
      #endif`)
  }
  return stage.surfaces.apply(bark,'bark')
}

export function granite(stage:OutdoorStage,maps:MapLibrary) {
  const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.79})
  maps.map('cedar-study/slate.jpg',stone)
  maps.map('cedar-study/slate-n.jpg',stone,true)
  return stage.surfaces.apply(stone,'rock')
}

export function joinery(map:(file:string,material:T.MeshStandardMaterial,normal?:boolean)=>void) {
  const slate=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.75})
  slate.color.setRGB(2.06,2.11,2.08);map('story/atlas-slate.webp',slate)
  const wood=new T.MeshStandardMaterial({color:'#ffffff',roughness:.72});wood.color.setRGB(1.67,1.65,1.58)
  map('cedar-study/wood.jpg',wood)
  map('cedar-study/wood-n.jpg',wood,true)
  // These source textures depict dark red wood and warm stone. Use their
  // measured grain/luminance with weathered local timber and cool roof clay.
  function remapAlbedo(mat:T.MeshStandardMaterial,low:string,high:string){
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #ifdef USE_MAP
          vec3 grain=texture2D(map,vMapUv).rgb;
          float g=smoothstep(.105,.39,sqrt(dot(grain,vec3(.72,.22,.06))));
          diffuseColor.rgb*=mix(${low},${high},g);
        #endif`)
    }
    mat.customProgramCacheKey=()=>low+high
  }
  remapAlbedo(wood,'vec3(.29,.26,.22)','vec3(1.05,.96,.81)')
  remapAlbedo(slate,'vec3(.25,.32,.35)','vec3(.69,.73,.71)')
  return {wood,slate}
}
/** Local-space light spill for fixed lamps and instanced beams with the same
 * parent. Evaluate at beam vertices to avoid a point light per lantern. */
export function lanternBounce(wood:T.MeshStandardMaterial,stage:OutdoorStage,centers:T.Vector3[]) {
  if(!centers.length)return
  const baseKey=wood.customProgramCacheKey()
  wood.customProgramCacheKey=()=>baseKey+'-lamps-'+centers.length
  const grain = wood.onBeforeCompile
  wood.onBeforeCompile = (shader, renderer) => {
    grain.call(wood, shader, renderer)
    shader.uniforms.lanterns = { value: centers }
    shader.uniforms.lampPower = stage.uniforms.lampPower
    shader.vertexShader = 'uniform vec3 lanterns[' + centers.length + ']; varying float warmth;\n' + shader.vertexShader
      .replace('#include <project_vertex>', `
        vec3 beamPoint = (instanceMatrix * vec4(transformed, 1.)).xyz;
        warmth = 0.;
        for (int i = 0; i < ${centers.length}; i++) {
          vec3 reach = beamPoint - lanterns[i];
          warmth += 1. / (1. + 8. * dot(reach, reach));
        }
        #include <project_vertex>
      `)
    shader.fragmentShader = 'uniform float lampPower; varying float warmth;\n' + shader.fragmentShader
      .replace('#include <opaque_fragment>', `
        outgoingLight += vec3(1.,.50,.19) * diffuseColor.rgb * warmth * 2.10 * lampPower;
        #include <opaque_fragment>
      `)
  }
}
