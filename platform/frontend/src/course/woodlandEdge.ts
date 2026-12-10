import * as T from 'three'

// The enclosing ridges are scenery, not another play area. Their colour already
// includes valley haze, so the foreground fog must not be applied a second time.
function mountainHorizon() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const sun = new T.Vector3(-.74, .53, -.40).normalize()
  const surface = new T.Vector3(), along = new T.Vector3(), uphill = new T.Vector3()
  const segments = 380, rows = 8
  const ranges = [
    { radius: 49, rise: 15.0, relief: 7.8, seed: 14, shadow: '#829caa', light: '#bcc1ac' },
    { radius: 37, rise: 10.8, relief: 6.8, seed: 5, shadow: '#526f76', light: '#90a398' },
    { radius: 27, rise: 5.2, relief: 4.4, seed: 1, shadow: '#3c5655', light: '#798d72' },
  ]
  for (const range of ranges) {
    const offset = positions.length / 3
    const shade = new T.Color(range.shadow), lit = new T.Color(range.light), color = new T.Color()
    function landscape(a: number, h: number, dest: T.Vector3) {
      const p = range.seed
      const ridge = .47 * Math.sin(3*a + p) + .27 * Math.sin(7*a - p)
        + .16 * Math.cos(13*a + p) + .07 * Math.cos(29*a + p) + .03 * Math.sin(81*a)
      const fold = Math.sin(12*a + 2.4*h + p) * .75 + Math.cos(21*a - h + p) * .31
      const radius = range.radius + h*3.5 + fold*1.3 + .7*Math.sin(9*a)
      return dest.set(Math.cos(a)*radius, -2.5 + h*(range.rise + range.relief*ridge + 2.5)
        + Math.sin(h*Math.PI)*fold*1.1, Math.sin(a)*radius - 3)
    }
    for (let i = 0; i <= segments; i++) {
      const a = Math.PI * 2 * i / segments
      for (let j = 0; j <= rows; j++) {
        const h = j / rows
        landscape(a, h, surface)
        landscape(a + .003, h, along).sub(surface)
        landscape(a, h + .002, uphill).sub(surface)
        const exposure = T.MathUtils.clamp(.52 + along.cross(uphill).normalize().dot(sun)*.50
          + .05*Math.sin(89*a + j*.7), 0, 1)
        color.copy(shade).lerp(lit, exposure).multiplyScalar(.84 + h*.16)
        positions.push(surface.x, surface.y, surface.z)
        colors.push(color.r, color.g, color.b)
        if (i && j) {
          const n = offset + i*(rows+1) + j
          indices.push(n-rows-2, n-1, n, n-rows-2, n, n-rows-1)
        }
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  const ridge = new T.Mesh(geometry, new T.MeshBasicMaterial({vertexColors: true, side: T.DoubleSide, fog: false, toneMapped: false}))
  ridge.name = 'Overlapping wooded mountain spurs'
  return ridge
}

// Bake a whole broadleaf sapling to a single transparent card. Individual leaves
// read at a distance while all the woodland edge plants share one instanced draw.
function broadleafTexture(random: () => number) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 512
  const g = canvas.getContext('2d')!
  g.translate(47, 65)
  g.scale(.75, .87)
  const leaves = ['#536f5d', '#7a8a61', '#879465', '#607b61', '#506d60', '#9a9d6c']
  const leaf = (x: number, y: number, a: number, length: number, tint: string) => {
    g.save()
    g.translate(x, y)
    g.rotate(a)
    g.fillStyle = tint
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(.30*length, -.22*length, length, 0)
    g.quadraticCurveTo(.48*length, .27*length, 0, 0)
    g.fill()
    g.restore()
  }
  function shoot(x: number, y: number, angle: number, length: number, level: number) {
    const bend = (random()-.5)*.36
    const tipX = x + Math.cos(angle + bend)*length, tipY = y + Math.sin(angle + bend)*length
    g.beginPath()
    g.moveTo(x,y)
    g.quadraticCurveTo(x + Math.cos(angle)*length*.66, y + Math.sin(angle)*length*.66, tipX,tipY)
    g.lineWidth = level === 0 ? 1.4 : level*2.6
    g.strokeStyle = level === 0 ? '#777852' : '#665c43'
    g.stroke()
    const spread = level ? 5 : 12
    for (let i = 1; i <= spread; i++) {
      const t = .14 + .86*i/spread, side = i%2 ? -1 : 1
      const a = angle + bend + side*(.48 + random()*.55)
      if (level) shoot(x+(tipX-x)*t, y+(tipY-y)*t, a, length*(.34 + random()*.20), level-1)
      else leaf(x+(tipX-x)*t, y+(tipY-y)*t, a, 11 + random()*10, leaves[Math.floor(random()*leaves.length)]!)
    }
  }
  for (const angle of [-1.98,-1.24,-1.64]) shoot(188 + random()*9, 509, angle, 230 + random()*27, 3)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function addWoodlandEdge(scene: T.Scene, ground: (x: number, z: number) => number) {
  scene.add(mountainHorizon())
  let seed = 17519
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  const map = broadleafTexture(random)
  const material = new T.MeshBasicMaterial({ map, alphaTest: .42, toneMapped: false })
  // An upright camera-facing card avoids bright edge-on planes as students walk
  // around a grove. Shading baked into the leaf spray stays stable as it turns.
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 facing = normalize(cameraPosition.xz - instanceMatrix[3].xz);
        transformed.xz = vec2(facing.y, -facing.x) * position.x;
      `)
  }
  const geometry = new T.PlaneGeometry(1,1)
  geometry.translate(0, .5, 0)
  const clumps = 185
  const plants = new T.InstancedMesh(geometry, material, clumps)
  const object = new T.Object3D(), tint = new T.Color()
  for (let i = 0; i < clumps; i++) {
    const angle = random()*Math.PI*2, ring = 14 + random()*11
    const x = 2.6 + Math.cos(angle)*ring, z = -2.5 + Math.sin(angle)*ring*1.23
    const size = 1.1 + random()**1.5*2.9
    object.position.set(x, ground(x,z)-.09, z)
    const width = size*(.8+random()*.29)
    object.scale.set(width, size, width)
    tint.setHSL(.18 + random()*.06, .16 + random()*.20, .48 + random()*.21)
    object.updateMatrix()
    plants.setMatrixAt(i, object.matrix)
    plants.setColorAt(i, tint)
  }
  plants.name = 'Broadleaf understorey at the forest edge'
  scene.add(plants)

  // Individual split fan leaves collect below the ginkgo. Lay them against the
  // local bank so the evidence at the final observation point follows its slope.
  const fan = new T.Shape()
  fan.moveTo(-.018,0)
  fan.lineTo(-.03,.24)
  fan.bezierCurveTo(-.19,.36,-.58,.58,-.45,.71)
  fan.quadraticCurveTo(-.21,.91,-.06,.88)
  fan.lineTo(.02,.74)
  fan.lineTo(.10,.91)
  fan.quadraticCurveTo(.44,.87,.53,.70)
  fan.quadraticCurveTo(.50,.55,.03,.24)
  fan.lineTo(.012,0)
  fan.closePath()
  const fanShape = new T.ShapeGeometry(fan, 4)
  fanShape.rotateX(-Math.PI/2)
  const vertices = fanShape.getAttribute('position')
  for (let i=0; i<vertices.count; i++) {
    vertices.setY(i, .11*Math.abs(vertices.getX(i)) + .10*vertices.getZ(i)**2)
  }
  fanShape.computeVertexNormals()
  const litter = new T.InstancedMesh(fanShape, new T.MeshLambertMaterial({color: '#a99a67', side: T.DoubleSide}), 410)
  const normal = new T.Vector3(), up = new T.Vector3(0,1,0)
  const c = new T.Color()
  const autumn = ['#9a651d', '#b88324', '#bd8c29', '#bd9b35', '#705021', '#75602a']
  for (let i=0; i<litter.count; i++) {
    const a = random()*Math.PI*2, r = Math.sqrt(random())
    const drift = i%5
    const x = 9.53 + Math.sin(drift*2.4)*1.6 + Math.cos(a)*2.25*r
    const z = 4.16 + Math.cos(drift*2.4)*1.36 + Math.sin(a)*1.78*r
    normal.set(ground(x-.03,z) - ground(x+.03,z), .06, ground(x,z-.03) - ground(x,z+.03)).normalize()
    object.position.set(x, ground(x,z)+.019, z)
    object.quaternion.setFromUnitVectors(up, normal)
    object.rotateY(random()*Math.PI*2)
    object.scale.setScalar(.062 + random()*.055)
    object.updateMatrix()
    litter.setMatrixAt(i, object.matrix)
    litter.setColorAt(i, c.set(autumn[Math.floor(random()*autumn.length)]!))
  }
  litter.receiveShadow = true
  scene.add(litter)
}
