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
  function surfaceMaps(stem:string, material:T.MeshStandardMaterial, relief:number) {
    map('woodland/'+stem+'.webp',material)
    progressive('woodland/'+stem+'-n.webp',t=>{
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.anisotropy=4
      material.normalMap=t
      material.normalScale.setScalar(relief)
      material.needsUpdate=true
    })
    progressive('woodland/'+stem+'-arm.webp',t=>{
      t.wrapS=t.wrapT=T.RepeatWrapping
      material.roughnessMap=material.aoMap=t
      material.aoMapIntensity=.70
      material.needsUpdate=true
    })
  }
  /** Uniform textures retain their identity while a thumbnail is replaced. */
  function sample(stem:string,linear=false){
    const value:T.IUniform<T.Texture|null>={value:null}
    progressive('woodland/'+stem+'.webp',t=>{
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.anisotropy=4
      if(!linear)t.colorSpace=T.SRGBColorSpace
      value.value=t
    })
    return value
  }
  function dispose() {
    closed=true
    for(const t of textures){
      t.dispose()
      if(typeof ImageBitmap!=='undefined' && t.image instanceof ImageBitmap)t.image.close()
    }
    textures.clear();entries.clear()
  }
  return {ready,progressive,map,surfaceMaps,sample,dispose,textures}
}

export type MapLibrary = ReturnType<typeof forestMaps>
export function treeBark(stage:OutdoorStage,maps:MapLibrary,cedar=true) {
  const bark=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95})
  if(cedar){
    bark.name='柳杉 · 纵裂树皮'
    bark.color.setRGB(1.40,1.51,1.69)
    maps.surfaceMaps('cedar-rind',bark,1.01)
    bark.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #ifdef USE_MAP
          vec3 plate=texture2D(map,vMapUv).rgb;
          float layer=smoothstep(.022,.11,plate.r);
          float fibre=texture2D(map,vMapUv*vec2(2.05,1.37)+vec2(.22,.67)).r;
          vec3 rust=mix(vec3(.075,.042,.026),vec3(.46,.291,.16),layer);
          diffuseColor.rgb*=mix(rust,plate*vec3(3.62,4.12,4.93),.58) * (.69+fibre*4.85);
        #else
          diffuseColor.rgb*=vec3(.22,.136,.083);
        #endif`)
    }
  }else{
    bark.name='阔叶林 · 斑驳树皮'
    maps.map('cedar-study/bark.jpg',bark)
    maps.map('cedar-study/bark-n.jpg',bark,true)
    bark.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #ifdef USE_MAP
          vec3 coarse=texture2D(map,vMapUv).rgb;
          float veins=dot(coarse,vec3(.34,.54,.12));
          vec3 scale=texture2D(map,vMapUv*vec2(1.79,2.26)+vec2(.61,.14)).rgb;
          vec3 deep=1.31*coarse+vec3(.41,.395,.38)*sqrt(veins);
          diffuseColor.rgb*=deep*(.81+1.18*scale);
        #else
          diffuseColor.rgb*=vec3(.22,.18,.156);
        #endif`)
    }
  }
  const albedo=bark.onBeforeCompile
  const velvet=maps.sample('moss')
  bark.customProgramCacheKey=()=>cedar?'cedar-plates':'broad-ridges'
  bark.onBeforeCompile=(shader,renderer)=>{
    albedo.call(bark,shader,renderer)
    // Keep the bark visible in the moss instead of a flat yellow-green
    // blanket. Sample the already evaluated albedo, never a new texture.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec3 beforeColony=diffuseColor.rgb;
      #include <normal_fragment_maps>
      float greenBias=diffuseColor.g-.89*diffuseColor.r;
      float growth=smoothstep(.003,.042,greenBias);
      float reveal=.28+.24*smoothstep(.046,.21,beforeColony.r);
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.83,.88,1.),beforeColony,growth*reveal);
    `)
    shader.uniforms.colonyTexture=velvet
    shader.fragmentShader='#define WOODLAND_LICHEN\nuniform sampler2D colonyTexture;\n'+shader.fragmentShader
  }
  return stage.surfaces.apply(bark,'bark')
}

export function granite(stage:OutdoorStage,maps:MapLibrary) {
  const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.79})
  maps.map('cedar-study/slate.jpg',stone)
  maps.map('cedar-study/slate-n.jpg',stone,true)
  return stage.surfaces.apply(stone,'rock')
}

export function joinery(maps:MapLibrary) {
  const slate=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.75})
  slate.color.setRGB(2.06,2.11,2.08)
  maps.map('story/atlas-slate.webp',slate)
  slate.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 grain=texture2D(map,vMapUv).rgb;
        float g=smoothstep(.105,.39,sqrt(dot(grain,vec3(.72,.22,.06))));
        diffuseColor.rgb*=mix(vec3(.25,.32,.35),vec3(.69,.73,.71),g);
      #endif`)
  }
  const wood=new T.MeshStandardMaterial({color:'#ffffff',roughness:1.29})
  wood.name='山林木作 · 露天风化材'
  maps.surfaceMaps('weathered-timber',wood,.86)
  wood.onBeforeCompile=shader=>{
    // Foot traffic burnishes the clear centre of a spanning board while
    // moisture and dark fibres accumulate next to the rails. Express wear
    // in normalized board coordinates so a rotated bridge still works.
    shader.vertexShader='varying vec2 deckWear;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      deckWear=vec2(0.);
      #ifdef USE_INSTANCING
        vec3 sizeM=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        float longBoard=step(1.65,sizeM.x)*step(.101,sizeM.y)*step(sizeM.y,.154)*step(.15,sizeM.z)*step(sizeM.z,.42);
        deckWear=vec2(position.x,longBoard*max(0.,normal.y));
      #endif
    `)
    shader.fragmentShader='varying vec2 deckWear;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 board=texture2D(map,vMapUv).rgb;
        float fibre=dot(board,vec3(.32,.55,.13));
        vec3 grain=mix(vec3(.114,.085,.059),vec3(1.5,1.49,1.45),smoothstep(.005,.264,fibre));
        diffuseColor.rgb*=mix(grain,board*vec3(5.48,6.06,7.35),.35);
        float widthPos=abs(deckWear.x)+.103*(fibre-.16);
        float polish=(1.-smoothstep(.134,.34,widthPos))*deckWear.y;
        float dampEdge=smoothstep(.30,.472,widthPos)*deckWear.y;
        float wornTone=dot(diffuseColor.rgb,vec3(.38,.47,.15));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.22,1.13,.99)*wornTone+.024,polish*.34);
        diffuseColor.rgb*=1.-dampEdge*vec3(.42,.28,.37);
      #else
        diffuseColor.rgb*=.76;
      #endif`)
  }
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

/** Litter between exposed roots. On paths the mineral soil shines through;
 * open banks keep their pebbles. Both families use metre-scaled coordinates. */
export function leafLitter(soil:T.MeshStandardMaterial,maps:MapLibrary,hasTrail=false) {
  const litter=maps.sample('duff'),relief=maps.sample('duff-n',true)
  const original=soil.onBeforeCompile
  soil.customProgramCacheKey=()=>hasTrail?'woodland-trail':'woodland-soil'
  soil.onBeforeCompile=(shader,renderer)=>{
    original.call(soil,shader,renderer)
    shader.uniforms.duff=litter
    shader.uniforms.duffNormal=relief
    shader.fragmentShader='uniform sampler2D duff,duffNormal;\n'+shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 floorPosition=surfacePoint.xz;
      vec3 groundNoise=texture2D(weather,floorPosition*.089).rgb;
      vec2 litterUv=mat2(.469,.176,-.176,.469)*floorPosition+.06*groundNoise.rg;
      vec3 crumbled=texture2D(duff,litterUv).rgb;
      float trailWear=${hasTrail?'1.-path':'1.'};
      float onSlope=clamp(1.-transformDirectionByInverseViewMatrix(nonPerturbedNormal,viewMatrix).y,0.,1.);
      float wetBank=1.-smoothstep(.04,.61,dot(vec4(surfacePoint,1.),surfacePlane));
      float brokenEdge=.66*groundNoise.b+.34*groundNoise.r+clamp(crumbled.r-.17,-.16,.22);
      float leafCover=smoothstep(.33,.72,brokenEdge)*(.12+.82*trailWear);
      leafCover*=1.-.75*wetBank;
      leafCover*=1.-smoothstep(.12,.48,onSlope);
      if(dot(crumbled,vec3(1.))>.002) {
        vec3 leafLitter=crumbled*vec3(.65,.84,.67);
        float leaves=clamp((crumbled.r-crumbled.g)*4.,0.,1.);
        leafLitter=mix(leafLitter,crumbled*vec3(.91,.85,.71),leaves);
        diffuseColor.rgb=mix(diffuseColor.rgb,leafLitter,leafCover*.88);
        if(!economy){
          vec2 n=texture2D(duffNormal,litterUv).rg*2.-1.;
          vec2 worldNormal=mat2(.937,-.349,.349,.937)*n;
          normal=normalize(normal+mat3(viewMatrix)*vec3(worldNormal.x,0.,worldNormal.y)*leafCover*.74);
        }
      }
      `)
  }
}
