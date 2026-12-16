import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// The local -Z axis is the hiker's forward direction. All dimensions are metres.
export function createValleyAvatar() {
  const root = new T.Group()
  root.name = '山野调查员'
  const geometry = new Set<T.BufferGeometry>()
  const fabric = (color: string, roughness = .88, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness })
  const colors = {
    ochre: fabric('#eda141'), cuff: fabric('#965d30'), yoke: fabric('#2f5252'), teal: fabric('#44796d'),
    seam: fabric('#e4b570'), slate: fabric('#34454a'), knee: fabric('#455a5b'), sole: fabric('#262c2b'),
    leather: fabric('#6e4632'), lace: fabric('#caa779'), skin: fabric('#c89171'), hair: fabric('#39322d'),
    vermilion: fabric('#d44c28'), canvas: fabric('#a38d63'), ivory: fabric('#e8dec4'), gold: fabric('#ab8956', .45, .3),
  }
  const ball = new T.SphereGeometry(1, 14, 10)
  const unitBox = new T.BoxGeometry(1, 1, 1)
  function part(parent: T.Object3D, shape: T.BufferGeometry, material: T.Material, x: number, y: number, z: number) {
    geometry.add(shape)
    const mesh = new T.Mesh(shape, material)
    mesh.position.set(x, y, z)
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  function joint(parent: T.Object3D, x: number, y: number, z: number) {
    const group = new T.Bone()
    group.position.set(x, y, z)
    parent.add(group)
    return group
  }
  function oval(parent: T.Object3D, m: T.Material, x: number, y: number, z: number, width: number, height: number, depth: number) {
    const mesh = part(parent, ball, m, x, y, z)
    mesh.scale.set(width, height, depth)
    return mesh
  }
  function box(parent: T.Object3D, m: T.Material, x: number, y: number, z: number, width: number, height: number, depth: number) {
    const mesh = part(parent, unitBox, m, x, y, z)
    mesh.scale.set(width, height, depth)
    return mesh
  }
  // Stacked elliptical sections give the shell, boots and bag their individual silhouettes.
  function tailored(parent: T.Object3D, m: T.Material, x: number, y: number, z: number,
      radii: [number, number][], width: number, depth: number) {
    const profile = radii.map(([r, h]) => new T.Vector2(r, h))
    const shape = new T.LatheGeometry(profile, 16)
    const mesh = part(parent, shape, m, x, y, z)
    mesh.scale.set(width, 1, depth)
    return mesh
  }
  const body = joint(root, 0, 0, 0)
  tailored(body, colors.slate, 0, .78, .012, [[.02, 0], [.87, .008], [1, .074], [.95, .16], [.02, .17]], .164, .117)
  const coat = joint(body, 0, .85, 0)
  tailored(coat, colors.ochre, 0, 0, 0, [[.02, 0], [1.02, .012], [1.04, .04], [.91, .16], [.98, .34], [1, .45], [.72, .5], [.36, .51]], .201, .135)
  tailored(coat, colors.yoke, 0, .39, -.002, [[1, .007], [1.03, .055], [.84, .098], [.44, .123]], .201, .137)
  tailored(coat, colors.cuff, 0, .012, 0, [[1, 0], [1, .014]], .209, .142)
  box(coat, colors.cuff, 0, .261, -.131, .012, .438, .013)
  box(coat, colors.gold, .005, .397, -.151, .019, .029, .009)
  for (const side of [-1, 1]) {
    box(coat, colors.cuff, side * .119, .13, -.11, .012, .117, .014).rotation.z = -side * .36
    box(coat, colors.seam, side * .123, .13, -.117, .004, .115, .007).rotation.z = -side * .36
  }
  // Scarf and asymmetric tail remain legible above the pack when seen from behind.
  oval(coat, colors.vermilion, 0, .501, -.003, .112, .067, .113)
  const scarf = joint(coat, .099, .497, .05)
  const fold = box(scarf, colors.vermilion, .028, -.085, .036, .065, .185, .019)
  fold.rotation.z = .36
  const head = joint(coat, 0, .521, -.005)
  tailored(head, colors.skin, 0, 0, -.009, [[.47, 0], [.79, .047], [.97, .104], [1, .169], [.86, .236], [.32, .256]], .111, .100)
  oval(head, colors.skin, 0, .109, -.108, .021, .021, .026)
  for (const side of [-1, 1]) {
    oval(head, colors.skin, side * .106, .113, .002, .021, .032, .022)
    oval(head, colors.hair, side * .046, .135, -.100, .010, .008, .005)
    box(head, colors.hair, side * .044, .151, -.100, .030, .004, .006).rotation.z = side * .11
  }
  oval(head, colors.hair, 0, .136, .043, .112, .110, .084)
  tailored(head, colors.teal, 0, .174, 0, [[.97, 0], [1.02, .025], [.98, .062], [.78, .104], [.42, .133], [0, .141]], .127, .13)
  tailored(head, colors.yoke, 0, .177, 0, [[1, 0], [1, .024]], .13, .133)
  oval(head, colors.yoke, 0, .176, .012, .135, .009, .146)
  oval(head, colors.yoke, 0, .185, -.1, .136, .014, .099).rotation.x = -.12
  box(head, colors.ivory, 0, .216, -.127, .036, .022, .005)

  const pack = joint(coat, 0, .026, .163)
  // Stitched crown panels, a top button and the rear size tab on the field cap.
  const capSeam = new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(0, .306, 0), new T.Vector3(0, .287, .073),
    new T.Vector3(0, .24, .124), new T.Vector3(0, .19, .13),
  ]), 8, .0022, 4, false)
  for (let i = 0; i < 6; i++) part(head, capSeam, colors.yoke, 0, 0, 0).rotation.y = i * Math.PI / 3
  oval(head, colors.cuff, 0, .315, 0, .018, .009, .018)
  box(head, colors.leather, 0, .19, .133, .109, .017, .008)
  box(head, colors.gold, .028, .19, .137, .017, .021, .007)
  for (const side of [-1, 1]) {
    oval(head, colors.hair, side * .091, .141, .073, .028, .062, .026)
    oval(head, colors.hair, side * .056, .081, .103, .042, .053, .024)
    oval(head, colors.skin, side * .062, .109, -.096, .022, .010, .005)
  }
  oval(head, colors.cuff, 0, .077, -.108, .021, .003, .002)
  // The folded hood sits on the shoulders and hangs over the pack flap.
  oval(coat, colors.ochre, 0, .418, .105, .127, .062, .067)
  oval(coat, colors.cuff, 0, .415, .153, .076, .015, .020)
  tailored(pack, colors.yoke, 0, -.015, .026, [[.04, 0], [.84, .013], [1, .055], [1, .261], [.91, .33], [.67, .363], [.03, .37]], .153, .111)
  tailored(pack, colors.teal, 0, .219, .044, [[.94, 0], [1.02, .041], [.96, .091], [.72, .132], [.02, .145]], .154, .103)
  oval(pack, colors.canvas, 0, .080, .111, .112, .076, .046)
  for (const side of [-1, 1]) {
    const strap = box(pack, colors.leather, side * .083, .194, .138, .026, .177, .012)
    strap.rotation.z = side * .055
    box(pack, colors.gold, side * .083, .159, .148, .038, .027, .013)
    box(coat, colors.leather, side * .133, .353, -.101, .034, .254, .023).rotation.z = -side * .17
    const webbing = box(coat, colors.leather, side * .130, .402, .094, .036, .161, .019)
    webbing.rotation.set(-.34, side * .22, -side * .18)
    oval(coat, colors.leather, side * .127, .461, 0, .024, .023, .105)
  }
  const bottle = tailored(pack, colors.ivory, .147, .035, .039, [[.65, 0], [1, .008], [1, .106], [.88, .124], [.55, .132]], .031, .031)
  bottle.rotation.z = -.055
  part(pack, new T.CylinderGeometry(.020, .020, .018, 10), colors.gold, .153, .174, .039)
  box(pack, colors.leather, .153, .099, .060, .050, .019, .018)
  // Rolled survey map, lashed horizontally across the base of the pack.
  const mapRoll = new T.CylinderGeometry(.036, .036, .275, 12)
  part(pack, mapRoll, colors.ivory, 0, -.001, .089).rotation.z = Math.PI / 2
  const mapTie = new T.CylinderGeometry(.037, .037, .017, 12)
  for (const side of [-1, 1]) part(pack, mapTie, colors.leather, side * .082, -.001, .089).rotation.z = Math.PI / 2
  box(pack, colors.ivory, 0, .27, .153, .054, .044, .007)
  box(pack, colors.vermilion, 0, .273, .158, .027, .009, .004).rotation.z = -.68

  // Bound flap, leather buckle loops and a brass mountain badge.
  const edge = new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(-.145, .259, .071), new T.Vector3(-.103, .228, .124),
    new T.Vector3(0, .215, .149), new T.Vector3(.103, .228, .124), new T.Vector3(.145, .259, .071),
  ]), 16, .005, 5, false)
  part(pack, edge, colors.leather, 0, 0, 0)
  const outerRing = new T.TorusGeometry(.032, .004, 5, 18)
  part(pack, outerRing, colors.gold, 0, .275, .164)
  const badge = new T.CylinderGeometry(.030, .030, .004, 18)
  part(pack, badge, colors.ivory, 0, .275, .162).rotation.x = Math.PI / 2
  for (const side of [-1, 1]) {
    const peak = box(pack, colors.yoke, .011 * side, .276, .167, .008, .036, .005)
    peak.rotation.z = side * .64
    const buckle = new T.TorusGeometry(.016, .003, 4, 8)
    const clasp = part(pack, buckle, colors.gold, side * .082, .159, .154)
    clasp.scale.set(1.15, 1, 1)
    box(pack, colors.leather, side * .082, .148, .153, .019, .065, .009)
    for (let j = 0; j < 4; j++) {
      oval(pack, colors.seam, side * .083, .199 + j * .022, .145, .0028, .004, .0017)
    }
    // The rain-shell baffle hangs over the hips with a contrasting side tab.
    box(coat, colors.cuff, side * .188, .106, .011, .02, .167, .04)
    oval(pack, colors.teal, side * .144, .083, .019, .038, .080, .078)
  }
  const pocketRim = new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(-.1, .103, .136), new T.Vector3(0, .096, .159), new T.Vector3(.1, .103, .136),
  ]), 10, .005, 4, false)
  part(pack, pocketRim, colors.leather, 0, 0, 0)
  box(pack, colors.gold, .018, .084, .16, .012, .024, .007)
  const scarfTip = box(scarf, colors.vermilion, .042, -.117, .066, .047, .221, .021)
  scarfTip.rotation.z = .41
  box(scarf, colors.seam, .077, -.198, .068, .048, .009, .021).rotation.z = .41

  const thighLength = .376, shinLength = .361, hipHeight = .826
  function leg(side: number) {
    const hip = joint(body, side * .090, hipHeight, 0)
    tailored(hip, colors.slate, 0, -thighLength, 0, [[.85, 0], [1, .10], [1.12, .26], [.98, .366], [.70, .395]], .084, .093)
    const knee = joint(hip, 0, -thighLength, 0)
    oval(knee, colors.knee, 0, -.016, -.019, .071, .094, .071)
    tailored(knee, colors.slate, 0, -shinLength, 0, [[.74, 0], [.78, .043], [1.02, .192], [1.03, .278], [.87, .36]], .072, .077)
    const ankle = joint(knee, 0, -shinLength, 0)
    tailored(ankle, colors.leather, 0, -.071, -.026, [[.85, 0], [1, .025], [.98, .061], [.72, .092], [.64, .142], [.4, .146]], .084, .149)
    oval(ankle, colors.sole, 0, -.075, -.035, .089, .025, .157)
    box(ankle, colors.sole, 0, -.065, .030, .132, .034, .095)
    box(ankle, colors.cuff, 0, -.013, .075, .026, .067, .010)
    oval(ankle, colors.knee, 0, .054, .002, .060, .015, .089)
    for (let i = 0; i < 3; i++) box(ankle, colors.lace, 0, .017 + i * .012, -.113 + i * .017, .066, .005, .014)
    tailored(knee, colors.knee, 0, -.312, 0, [[.94, 0], [1.02, .021], [.96, .041]], .067, .071)
    tailored(knee, colors.slate, 0, -.299, 0, [[.95, 0], [1.05, .013], [.96, .024]], .067, .072)
    box(hip, colors.knee, side * .081, -.151, .009, .019, .133, .121)
    box(hip, colors.slate, side * .096, -.099, .009, .017, .033, .131)
    oval(ankle, colors.leather, 0, .028, .056, .065, .046, .039)
    box(ankle, colors.lace, 0, .031, .091, .021, .062, .008)
    return { hip, knee, ankle }
  }
  function arm(side: number) {
    const shoulder = joint(coat, side * .196, .426, -.003)
    shoulder.rotation.z = side * .095
    oval(shoulder, colors.yoke, 0, -.029, 0, .083, .096, .089)
    tailored(shoulder, colors.ochre, 0, -.246, 0, [[.77, 0], [.85, .04], [1, .16], [.89, .219]], .073, .075)
    const elbow = joint(shoulder, 0, -.234, 0)
    oval(elbow, colors.ochre, 0, -.014, .008, .057, .062, .059)
    tailored(elbow, colors.ochre, 0, -.220, 0, [[.74, 0], [.86, .038], [.98, .151], [.84, .220]], .062, .065)
    tailored(elbow, colors.cuff, 0, -.223, 0, [[1, 0], [1.02, .026]], .05, .053)
    oval(elbow, colors.skin, 0, -.244, -.01, .040, .064, .038)
    oval(elbow, colors.skin, -side * .024, -.243, -.035, .017, .031, .016)
    tailored(shoulder, colors.cuff, 0, -.198, 0, [[.97, 0], [1, .009]], .064, .066)
    tailored(elbow, colors.seam, 0, -.205, 0, [[1, 0], [1.04, .01]], .052, .054)
    if (side < 0) {
      tailored(elbow, colors.sole, 0, -.232, 0, [[1, 0], [1, .026]], .053, .054)
      oval(elbow, colors.gold, -.054, -.218, -.002, .008, .024, .026)
    }
    return { shoulder, elbow }
  }
  const legs = [leg(-1), leg(1)], arms = [arm(-1), arm(1)]

  // Keep the original joint choreography. Rigid skin weights let the whole
  // hiker use one draw in the colour, reflected and moving-shadow passes.
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .83 })
  const thread = new Uint8Array(64 * 64 * 4)
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const at = (y * 64 + x) * 4
    const weave = 235 + ((x + y) % 4 < 2 ? 16 : 0) - ((x * 13 ^ y * 29) % 15)
    thread.set([weave, weave, weave, 255], at)
  }
  const texture = new T.DataTexture(thread, 64, 64, T.RGBAFormat)
  texture.generateMipmaps = true
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipMapLinearFilter
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(4, 2)
  texture.needsUpdate = true
  material.map = texture
  // Soft skylight on the silhouette keeps the coat readable under the gate.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.5);
      float sky = .5 + .5 * normal.y;
      outgoingLight += .17 * diffuseColor.rgb + rim * sky * vec3(.12, .103, .069);
      #include <opaque_fragment>
    `)
  }
  const bones: T.Bone[] = [], surfaces: T.BufferGeometry[] = []
  root.updateMatrixWorld(true)
  root.traverse(node => {
    if (!(node instanceof T.Bone)) return
    const pieces = node.children.filter((child): child is T.Mesh => child instanceof T.Mesh)
    if (!pieces.length) return
    const jointId = bones.push(node) - 1
    for (const piece of pieces) {
      piece.updateMatrix()
      const shape = piece.geometry.clone().applyMatrix4(piece.matrix)
      const normal = shape.getAttribute('normal')
      const vertexColors = new Float32Array(normal.count * 3)
      const surface = piece.material as T.MeshStandardMaterial
      const shade = new T.Color()
      for (let i = 0; i < normal.count; i++) {
        // A little woven-cloth self-shadow remains even on the low-cost preset.
        const ao = .9 + .18 * normal.getY(i) + .085 * Math.abs(normal.getX(i))
        shade.copy(surface.color).multiplyScalar(ao * (1.18 + surface.metalness))
        shade.toArray(vertexColors, i * 3)
      }
      shape.setAttribute('color', new T.BufferAttribute(vertexColors, 3))
      // Bake at bind pose only after the original joint-local seam shading.
      const indices = new Uint16Array(normal.count * 4)
      const weights = new Uint8Array(normal.count * 4)
      for (let i = 0; i < normal.count; i++) {
        indices[i * 4] = jointId
        weights[i * 4] = 255
      }
      shape.setAttribute('skinIndex', new T.BufferAttribute(indices, 4))
      shape.setAttribute('skinWeight', new T.BufferAttribute(weights, 4, true))
      surfaces.push(shape.applyMatrix4(node.matrixWorld))
    }
    node.remove(...pieces)
  })
  const merged = mergeGeometries(surfaces)
  for (const surface of surfaces) surface.dispose()
  if (!merged) throw new Error('Incompatible hiker geometry')
  geometry.add(merged)
  const skeleton = new T.Skeleton(bones)
  const hiker = new T.SkinnedMesh(merged, material)
  hiker.bind(skeleton, new T.Matrix4())
  hiker.receiveShadow = true
  // Conservative local envelope for both extended legs and the tilted backpack.
  hiker.boundingSphere = new T.Sphere(new T.Vector3(0, .89, 0), 1.32)
  root.add(hiker)
  // A small mesh follows the slope and both moving feet. It also anchors the
  // hiker to the bridge deck when directional shadows are cached or disabled.
  const shadeGeometry = new T.PlaneGeometry(1, 1, 6, 6)
  const shadowPositions = shadeGeometry.getAttribute('position') as T.BufferAttribute
  shadowPositions.setUsage(T.DynamicDrawUsage)
  const shadowAt = new T.Vector3()
  let shadowYaw = NaN
  const shadowUV = shadeGeometry.getAttribute('uv')
  const shadeMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    uniforms: { soles: { value: new T.Vector2() } },
    vertexShader: `varying vec2 local;
      void main(){
        local = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec2 local;
      uniform vec2 soles;
      float contact(vec2 at, vec2 scale) {
        vec2 delta = (local - at) / scale;
        return exp(-dot(delta, delta));
      }
      void main(){
        float opacity = .58 * contact(vec2(0.), vec2(.35, .39));
        opacity += .51 * contact(vec2(-.09, soles.x), vec2(.093,.16));
        opacity += .51 * contact(vec2(.09, soles.y), vec2(.093,.16));
        gl_FragColor = vec4(.005, .008, .009, min(.94,opacity));
      }`,
  })
  const trailShadow = new T.Mesh(shadeGeometry, shadeMat)
  trailShadow.name = '山径 · 足底阴影'
  trailShadow.frustumCulled = false
  root.add(trailShadow)

  let phase = 0, time = 0, stride = 0
  function update(dt: number, speed: number, footGround?: (side: number, forward: number) => number) {
    time += dt
    const running = T.MathUtils.smoothstep(speed, 2.7, 5.1)
    stride = T.MathUtils.damp(stride, Math.min(speed / 1.5, 1), 12, dt)
    if (speed > .02) phase = (phase + dt * speed / (1.54 + .63 * running)) % 1
    const pulse = Math.cos(phase * 4 * Math.PI)
    const bob = stride * (-.046 + .018 * pulse + running * .016 * pulse)
    body.position.y = bob
    coat.rotation.x = -.035 - stride * (.035 + .13 * running)
    coat.rotation.y = Math.sin(phase * 2 * Math.PI) * stride * .075
    head.rotation.x = -coat.rotation.x * .74
    head.rotation.y = -coat.rotation.y * .42
    pack.rotation.x = .07 + stride * .026 * pulse
    scarf.rotation.x = .16 + stride * (.16 + .09 * pulse)
    coat.position.y = .85 + Math.sin(time * 1.8) * .003
    // The ground patch is fixed at rest; the two sole uniforms still animate.
    if (root.visible && footGround && (!shadowAt.equals(root.position) || shadowYaw !== root.rotation.y)) {
      shadowAt.copy(root.position)
      shadowYaw = root.rotation.y
      for (let i = 0; i < shadowUV.count; i++) {
        const side = (shadowUV.getX(i) - .5) * 1.32
        const forward = (shadowUV.getY(i) - .5) * 1.52
        shadowPositions.setXYZ(i, side, .042 + footGround(side, forward), -forward)
      }
      shadowPositions.needsUpdate = true
    }
    for (let i = 0; i < 2; i++) {
      const cycle = (phase + i * .5) % 1
      const onGround = cycle < .55
      const t = onGround ? cycle / .55 : (cycle - .55) / .45
      const reach = (.29 + .085 * running) * stride
      const forward = onGround ? reach * (1 - 2 * t) : reach * (2 * T.MathUtils.smootherstep(t, 0, 1) - 1)
      shadeMat.uniforms.soles!.value.setComponent(i, -forward - .025)
      const lift = onGround ? 0 : Math.sin(t * Math.PI) * (.084 + .113 * running) * stride
      const groundOffset = footGround ? T.MathUtils.clamp(footGround(i ? .09 : -.09, forward), -.12, .18) : 0
      const down = hipHeight + bob - .102 - lift - groundOffset
      const length = T.MathUtils.clamp(Math.hypot(forward, down), .2, thighLength + shinLength - .001)
      const hipAngle = Math.atan2(forward, down) + Math.acos(T.MathUtils.clamp((thighLength ** 2 + length ** 2 - shinLength ** 2) / (2 * thighLength * length), -1, 1))
      const kneeAngle = Math.acos(T.MathUtils.clamp((thighLength ** 2 + shinLength ** 2 - length ** 2) / (2 * thighLength * shinLength), -1, 1)) - Math.PI
      const { hip, knee, ankle } = legs[i]!
      hip.rotation.x = hipAngle
      knee.rotation.x = kneeAngle
      ankle.rotation.x = -(hipAngle + kneeAngle) - (onGround ? 0 : .23 * Math.sin(2 * Math.PI * t) * stride)
      const { shoulder, elbow } = arms[i]!
      shoulder.rotation.x = -.034 - Math.cos(2 * Math.PI * cycle) * stride * (.32 + .30 * running)
      elbow.rotation.x = .18 + stride * (.29 + .53 * running)
    }
  }
  update(0, 0)
  return {
    root, update,
    dispose() {
      root.removeFromParent()
      for (const g of geometry) g.dispose()
      shadeMat.dispose()
      shadeGeometry.dispose()
      skeleton.dispose()
      texture.dispose()
      material.dispose()
      for (const m of Object.values(colors)) m.dispose()
    },
  }
}
