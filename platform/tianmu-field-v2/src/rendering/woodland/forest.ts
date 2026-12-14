import * as T from 'three'
import type { OutdoorStage } from '../outdoor'
import type { Props } from './batches'
import { woodlandTree, type Pt } from './trees'
import { treeBark, type MapLibrary } from './palette'
import { buttresses } from './trunks'
import { Sculpture } from './sculpture'
import { botanicalLeaves, canopyMaterial } from './foliage'

const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)

/** Place both crossed far silhouettes and full geometry in local coordinates.
 * Distribution is the map designer's decision. The same palette, wind and
 * sunlight drive the forest at each level of detail. */
export function forestKit(stage:OutdoorStage, props:Props, maps:MapLibrary, soil:(x:number,z:number)=>number, study=false) {
  const bark=treeBark(stage,maps), flecked=treeBark(stage,maps,false)
  const canopyTime = stage.uniforms.windClock
  const broadLeaves = canopyMaterial(true, canopyTime,study?'oak':undefined)
  const needleLeaves = canopyMaterial(false, canopyTime,study?'cedar':undefined)
  const fans = study ? canopyMaterial(true,canopyTime,'ginkgo') : broadLeaves
  if(study)stage.surfaces.apply(fans,'leaves')
  stage.surfaces.apply(broadLeaves,'leaves')
  stage.surfaces.apply(needleLeaves,'leaves')
  const farForest: T.MeshBasicMaterial[] = []
  for (const name of ['cedar', 'oak', 'pine']) {
    const material = new T.MeshBasicMaterial({side: T.DoubleSide, alphaTest: .48, vertexColors: true, visible: false})
    // The distant images contain baked sunlight. Bring their tint, contrast,
    // light-facing edge and wind back into agreement with the live canopy.
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,stage.uniforms)
      shader.vertexShader=`
        varying vec3 farPosition;
        varying float crown;
        uniform float windClock;
      `+shader.vertexShader.replace('#include <project_vertex>',`
        mat4 treeFrame = modelMatrix*instanceMatrix;
        crown=uv.y;
        transformed.x+=.008*uv.y*uv.y*sin(1.15*windClock+dot(treeFrame[3].xz,vec2(.57,.88)));
        farPosition=(treeFrame*vec4(transformed,1.)).xyz;
        #include <project_vertex>
      `)
      shader.fragmentShader=`
        varying vec3 farPosition;
        varying float crown;
        uniform vec3 hazeTint,skyTint,sunTint,sunDir;
        uniform float cloud,lightPower;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 ray=farPosition-cameraPosition;
        float backlit=max(0.,dot(normalize(ray),sunDir));
        float roll=smoothstep(.19,.96,crown);
        float y=dot(outgoingLight,vec3(.2126,.7152,.0722));
        vec3 pine=mix(vec3(y),outgoingLight,.77-.21*cloud);
        vec3 ambient=mix(vec3(.73,.91,.81),skyTint,.29);
        vec3 direct=sunTint*lightPower*roll*(.048+.063*backlit*backlit);
        pine*=ambient+.52*direct;
        float air=(.095+.19*cloud)*smoothstep(9.,61.,length(ray));
        outgoingLight=mix(pine,hazeTint*(.31+roll*.13),air);
        #include <opaque_fragment>
      `)
    }
    maps.progressive('story/atlas-' + name + '.webp', image => {
      image.colorSpace = T.SRGBColorSpace
      image.anisotropy = 2
      material.map = image
      material.needsUpdate = material.visible = true
    })
    farForest.push(material)
  }
  // The warm upper edge and cooler base match the lighting of the near trees.
  const treeCard = new T.PlaneGeometry(1, 1, 1, 2)
  treeCard.translate(0, .5, 0)
  treeCard.userData.noShadow = true
  const cardColors = []
  for (const c of ['#fff1ca', '#bfd2b5', '#879788']) {
    const shade = new T.Color(c)
    cardColors.push(...shade.toArray(), ...shade.toArray())
  }
  treeCard.setAttribute('color', new T.Float32BufferAttribute(cardColors, 3))
  function backdrop(x:number,z:number,h:number,width:number,kind:number,tint:T.Color,angle:number) {
    const material = farForest[kind < .55 ? 0 : kind < .81 ? 1 : 2]!
    // On a slope, the two outer edges of a card can be far above the
    // downhill side even if its centre touches the height field.
    const r=width*.31
    const centre=soil(x,z)
    const foot=Math.min(soil(x+r,z),soil(x-r,z),soil(x,z+r),soil(x,z-r))
    const sink=Math.min(h*.48,Math.max(0,centre-foot)*.82)
    const anchor = v(x, centre - sink - h * .223 - .43, z)
    for (const d of [0, Math.PI / 2]) {
      props.add(treeCard, material, anchor, [width*.89, h * 1.01, width*.89], tint, new T.Euler(0, angle + d, 0))
    }
  }
  const twigs=botanicalLeaves(stage,true)
  const species=[23,37,48,117,79,134].map((seed,index)=>{
    const kind=study?(index<2?'cedar':index<4?'oak':'ginkgo'):undefined
    const broad=kind?kind==='oak':index%2===1
    const tree=woodlandTree(broad,seed,false,kind)
    const reduced=woodlandTree(broad,seed,true,kind)
    props.detail(tree.wood,{distant:reduced.wood,radius:13})
    props.detail(tree.leaves,{distant:reduced.leaves,radius:12})
    tree.sprigs!.userData.noShadow=true
    tree.sprigs!.userData.omitFromMirror=true
    props.detail(tree.sprigs!,{radius:0,limit:12})
    return tree
  })
  // Model the roots against the actual height field, including the steep
  // downhill side. Each group shares one draw and a single tree material.
  const collars=[new Sculpture(),new Sculpture()]
  function finishRoots(){
    for(const [i,form] of collars.entries()){
      const g=form.bake()
      if(!g.getAttribute('position').count){g.dispose();continue}
      g.name='林下 · 板根'
      props.add(g,i?flecked:bark,v(0,0,0),[1,1,1],'#ffffff')
    }
  }
  function realTree(x: number, z: number, height:number, index:number, tint?:T.Color|string, edge=false,kind?:'cedar'|'oak'|'ginkgo') {
    const variety=(index+Math.floor(Math.abs(x*1.71+z*.83)))%2
    const type=study?(kind??'cedar'):undefined
    const tree = species[type?(type==='cedar'?0:type==='oak'?2:4)+variety:index % species.length]!
    const broad=type?type!=='cedar':index%2===1
    const woodIndex=broad?1:0
    const scale = height / tree.height
    const rotation = new T.Euler(0, index * 2.39, 0)
    const base = v(x, soil(x, z) - .075, z)
    const size: Pt = [scale, scale, scale]
    const offset=tree.radius*scale
    buttresses(collars[woodIndex]!,base,offset,tree.seed,soil,tree.bark,edge,rotation.y)
    props.add(tree.wood, broad?flecked:bark, base, size, '#ffffff', rotation)
    const sunTint = tint ?? (index % 7 === 0 ? '#ffe4a2' : '#ffffff')
    props.add(tree.sprigs!,twigs,base,size,sunTint,rotation)
    props.add(tree.leaves, type==='ginkgo'?fans:broad ? broadLeaves : needleLeaves, base, size, sunTint, rotation)
  }
  return {bark, broadLeaves, needleLeaves, twigs, realTree, backdrop, finishRoots}
}

/** Release instanced buffers once, even when a geometry spans several sectors.
 * The stage owns its water shader. This map owns the geometry and texture set. */
export function disposeWoodland(group:T.Group,maps:MapLibrary,water?:T.Mesh,extras=new Set<T.Texture>()) {
  group.removeFromParent()
  const materials=new Set<T.Material>(), geometries=new Set<T.BufferGeometry>()
  group.traverse(o=>{
    if(o instanceof T.InstancedMesh)o.dispose()
    if(o instanceof T.Mesh || o instanceof T.Points){
      geometries.add(o.geometry)
      if(o!==water)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)
    }
  })
  for(const m of materials) {
    if('map' in m && m.map instanceof T.Texture && !maps.textures.has(m.map))extras.add(m.map)
    m.dispose()
  }
  maps.dispose()
  for(const g of geometries)g.dispose()
  for(const t of extras)t.dispose()
}
