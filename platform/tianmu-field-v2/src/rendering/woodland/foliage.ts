import * as T from 'three'
import { specimen, type Family } from './leafStudies'
import { random } from './sculpture'
import type { OutdoorStage } from '../outdoor'

/** A leafy bough is assembled from curved fans, each with a small branching
 * network. The whole network is painted once per species, not once per tree. */
function branchTexture(broad: boolean,form?:Family) {
  const canvas = document.createElement('canvas')
  canvas.width = 896
  canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const rand = random(broad ? 7809 : 852)
  ctx.lineCap = 'round'
  const stalk = (x: number, y: number, tx: number, ty: number, diameter: number) => {
    ctx.strokeStyle = broad ? '#958068' : '#8f926b'
    ctx.lineWidth = diameter
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(tx, ty)
    ctx.stroke()
  }

  function blade(x: number, y: number, length: number, spread: number, angle: number, value: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    const l = Math.min(86, Math.max(24, value + 19 * rand() - 15))
    const hue = (broad ? 68 : 76) + rand() * 28
    const bend = (rand() - .5) * spread * 1.23
    for (const s of [-1, 1]) {
      const sat=22+rand()*16
      if(broad) {
        const pigment=ctx.createLinearGradient(0,0,bend,-length)
        pigment.addColorStop(0,`hsl(${hue+7},${sat}%,${l+s*4-13}%)`)
        pigment.addColorStop(.61,`hsl(${hue},${sat}%,${l+s*6}%)`)
        pigment.addColorStop(1,`hsl(${hue-8},${sat+6}%,${l+s*5+9}%)`)
        ctx.fillStyle=pigment
      }else ctx.fillStyle=`hsl(${hue},${sat}%,${l+s*7}%)`
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(s * spread, -length * .27, s * spread * .94, -length * .65, bend, -length)
      ctx.lineTo(0, 0)
      ctx.fill()
    }
    if (broad) {
      ctx.strokeStyle = 'rgba(246,242,182,.54)'
      ctx.lineWidth = .85
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(bend * .94, -length * .91)
      for(let j=1;j<=3;j++)for(const s of [-1,1]) {
        const t=j*.18
        ctx.moveTo(bend*t,-length*t)
        ctx.quadraticCurveTo(bend*t+s*spread*.37,-length*(t+.05),bend*t+s*spread*.57,-length*(t+.146))
      }
      ctx.stroke()
    }
    ctx.restore()
  }

  // Individual shoots arc to the sides of the branch. Their milder, broad
  // underpainting keeps distant mips from erasing the foliage between twigs.
  function shoot(x: number, y: number, tx: number, ty: number, light: number) {
    const heading = Math.atan2(tx - x, y - ty)
    if(form==='bamboo'){
      stalk(x,y,tx,ty,2.1)
      for(let i=0;i<4;i++){
        const t=.4+i*.195
        const a=heading+(i%2?1:-1)*(.94-.57*t)+.16*(rand()-.5)
        specimen(ctx,form,T.MathUtils.lerp(x,tx,t),T.MathUtils.lerp(y,ty,t),a,64+rand()*17,light+5*t,rand()*29)
      }
      return
    }
    if(form){
      const fan=form==='ginkgo', brush=form==='cedar'
      stalk(x,y,tx,ty,brush?2.7:3.1)
      const count=fan?4:brush?9:10
      for(let j=0;j<count;j++){
        const t=(j+.64)/count
        const px=T.MathUtils.lerp(x,tx,t),py=T.MathUtils.lerp(y,ty,t)
        const n=fan?3:1
        for(let i=0;i<n;i++){
          const a=heading+(fan?(i-1)*.96:(j%2?1:-1)*(.98-.62*t))+.36*(rand()-.5)
          const len=(fan?48:brush?70:49)*(.69+.37*rand())*(.86+.24*Math.sin(t*Math.PI))
          specimen(ctx,form,px,py,a,len,light+7*t+rand()*8,39*rand())
        }
      }
      specimen(ctx,form,tx,ty,heading,brush?45:37,light+11,rand()*15)
      return
    }
    const steps = broad ? 5 : 13
    stalk(x, y, tx, ty, broad ? 2.4 : 1.65)
    for (let j = 0; j < steps; j++) {
      const f = (j + .5) / steps
      const span = .78 + .35 * Math.sin(f * Math.PI) - .18 * f
      for (const side of [-1, 1]) {
        const pos = f + (rand() - .5) * .09
        const dx = T.MathUtils.lerp(x, tx, pos)
        const dy = T.MathUtils.lerp(y, ty, pos)
        const angle = heading + side * (1.24 - .72 * f + (rand() - .5) * .44)
        const scale = span * (.68 + .44 * rand())
        blade(dx, dy, (broad ? 46 : 36) * scale, (broad ? 16 : 5.2) * scale, angle, light + f * 15)
      }
    }
    blade(tx, ty, broad ? 40 : 23, broad ? 13 : 4.7, heading, light + 17)
  }

  for(let cell=0;cell<4;cell++){
  ctx.save()
  ctx.translate((cell%2)*448,Math.floor(cell/2)*512)
  ctx.beginPath()
  ctx.rect(2,2,444,508)
  ctx.clip()
  const stemX = (t: number) => 224 + Math.sin(t * Math.PI * 1.4+cell*1.17) * (10+5*cell)*t
  const stemY = (t: number) => 509 - 464 * t
  const pairs = form==='cedar'?9+cell:broad ? 7+cell : 13+cell
  for (let i = 0; i < pairs; i++) {
    const f = i / pairs
    const x = stemX(f), y = stemY(f)
    stalk(x, y, stemX((i + 1) / pairs), stemY((i + 1) / pairs), 5.2 - f * 4)
    for (const side of [-1, 1]) {
      const t = f + .023 + rand() * .026
      const width = (61 + 98 * Math.sin(Math.PI * (.08 + t * .87))) * (.64 + rand() * .41)
      const height = 38 + (1 - t) * (46+cell*17) + 28 * rand()
      const tx = stemX(t) + side * width
      const ty = Math.max(48, stemY(t) - height)
      const light = 35 + rand() * 16 + f * 15
      shoot(stemX(t), stemY(t), tx, ty, light)
      if (i % 2 === 0 && t < .76) {
        shoot(stemX(t), stemY(t), x + width * side * .62, ty - 54, light + 5)
      }
    }
  }
  shoot(stemX(.81), stemY(.81), stemX(.99), 46, 62)
  ctx.restore()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 2
  return texture
}

export function canopyMaterial(broad: boolean, time: T.IUniform<number>,form?:Family) {
  const material = new T.MeshLambertMaterial({
    map: branchTexture(broad,form),
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: .37,
  })
  material.onBeforeCompile = shader => {
    shader.uniforms.canopyTime = time
    shader.vertexShader = 'uniform float canopyTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
        vec3 phasePosition = (modelMatrix * vec4(position, 1.)).xyz;
        #ifdef USE_INSTANCING
          phasePosition = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;
        #endif
        float wind = sin(dot(phasePosition.xz, vec2(.61, .47)) + canopyTime * 1.24)
          + .44 * sin(phasePosition.y * 2.3 + phasePosition.x * 1.21 + canopyTime * 2.31);
        transformed += vec3(.027, .014, .012) * wind * pow(fract(uv.y*2.),2.);`
    )
    // Leaves scatter light through the canopy even when viewed from below.
    // A sky-facing component avoids flat black reverse sides on the folded fans.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
        vec3 treetop = mat3(viewMatrix) * vec3(0.,1.,0.);
        normal = normalize(.74 * normal + .67 * treetop);`
    )
  }
  return material
}

/** Folded 3-D leaves use a continuous UV along the midrib. Petals, stems
 * and individual needles sharing the mesh intentionally skip this pattern. */
export function botanicalLeaves(stage:OutdoorStage, crown=false) {
  const m=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  m.name=crown?'林木 · 枝梢':'林下 · 叶脉与花瓣'
  m.customProgramCacheKey=()=>crown?'lamina-crown':'lamina-low'
  m.onBeforeCompile=shader=>{
    shader.uniforms.botanicalTime=stage.uniforms.windClock
    shader.vertexShader='uniform float botanicalTime; varying vec2 bladeInfo;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bladeInfo=uv;
      vec3 anchored=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      float gust=sin(dot(anchored.xz,vec2(.61,.47))+botanicalTime*1.24)
        +.44*sin(anchored.y*2.3+anchored.x*1.21+botanicalTime*2.31);
      transformed+=vec3(.027,.014,.012)*gust*${crown?'smoothstep(.17,2.6,position.y)':'position.y*position.y*2.'};
    `)
    shader.fragmentShader='varying vec2 bladeInfo;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float lateral=abs(bladeInfo.x-.5);
      float vHeight=bladeInfo.y-2.;
      float arc=vHeight*6.1-lateral*(1.24+.46*vHeight)+.32*lateral*lateral;
      float vein=abs(fract(arc)-.5);
      float visibleVeins=1.-smoothstep(.035,.36,fwidth(bladeInfo.x)+fwidth(bladeInfo.y));
      float ribs=1.-smoothstep(.0,.066,vein);
      float spine=1.-smoothstep(.002,.046,lateral);
      if(vHeight>=-.001&&!economy){
        vec2 cell=vec2(bladeInfo.x*.61,arc*.17)+surfacePoint.xz*.62;
        vec3 pigment=texture2D(weather,cell).rgb;
        float margin=smoothstep(.434,.50,lateral);
        float pale=.09*margin+.11*spine-.066*ribs;
        float sideVein=1.-smoothstep(.016,.061,abs(fract(arc*3.2+.17*pigment.g)-.5));
        diffuseColor.rgb*=.79+.31*pigment.r+.12*pigment.b-.18*lateral
          +(.21*ribs+.059*sideVein+pale)*visibleVeins;
        diffuseColor.rgb+=vec3(.065,.075,.026)*spine*visibleVeins;
      }else if(bladeInfo.y<-.9&&!economy){
        // A polar chart spans the whole corolla without a UV seam.
        vec2 p=(bladeInfo-vec2(.5,-1.5))*2.;
        float r=length(p);
        float a=atan(p.y,p.x+.00001);
        vec2 cell=p*12.;
        vec3 pigment=texture2D(weather,(floor(cell)+.5)*.137).rgb;
        float scar=length(fract(cell)-.16-.65*pigment.rg);
        float freckles=1.-smoothstep(.062,.17+min(fwidth(r)*4.,.21),scar);
        float pollen=freckles*smoothstep(.30,.55,pigment.b)
          *smoothstep(.23,.53,p.y)*(1.-smoothstep(.56,.81,r));
        float streak=sin(45.*a+.72*sin(12.*a+4.*r));
        diffuseColor.rgb*=1.+(.067*streak-.13*pow(abs(sin(5.*a)),6.))*smoothstep(.21,.72,r);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.095,.12),pollen);
        diffuseColor.rgb+=vec3(.088,.036,.016)*smoothstep(.81,1.,r);
      }
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal+.56*viewMatrix[1].xyz);
    `)
  }
  return stage.surfaces.apply(m,'grass')
}
