import * as T from 'three'
import { random } from './trees'

/** A leafy bough is assembled from curved fans, each with a small branching
 * network. The whole network is painted once per species, not once per tree. */
function branchTexture(broad: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 448
  canvas.height = 512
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
    const bend = (rand() - .5) * spread
    for (const s of [-1, 1]) {
      ctx.fillStyle = `hsl(${hue},${19 + rand() * 14}%,${l + s * 6}%)`
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(s * spread, -length * .27, s * spread * .94, -length * .65, bend, -length)
      ctx.lineTo(0, 0)
      ctx.fill()
    }
    if (broad) {
      ctx.strokeStyle = 'rgba(246,242,182,.5)'
      ctx.lineWidth = .85
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(bend * .94, -length * .91)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Individual shoots arc to the sides of the branch. Their milder, broad
  // underpainting keeps distant mips from erasing the foliage between twigs.
  function shoot(x: number, y: number, tx: number, ty: number, light: number) {
    const heading = Math.atan2(tx - x, y - ty)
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

  const stemX = (t: number) => 224 + Math.sin(t * Math.PI * 1.4) * 12
  const stemY = (t: number) => 509 - 464 * t
  const pairs = broad ? 9 : 16
  for (let i = 0; i < pairs; i++) {
    const f = i / pairs
    const x = stemX(f), y = stemY(f)
    stalk(x, y, stemX((i + 1) / pairs), stemY((i + 1) / pairs), 5.2 - f * 4)
    for (const side of [-1, 1]) {
      const t = f + .023 + rand() * .026
      const width = (71 + 92 * Math.sin(Math.PI * (.16 + t * .8))) * (.72 + rand() * .31)
      const height = 37 + (1 - t) * 70 + 18 * rand()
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
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 2
  return texture
}

export function canopyMaterial(broad: boolean, time: T.IUniform<number>) {
  const material = new T.MeshLambertMaterial({
    map: branchTexture(broad),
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
        transformed += vec3(.027, .014, .012) * wind * uv.y * uv.y;`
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
