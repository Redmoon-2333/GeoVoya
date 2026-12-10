import * as T from 'three'

export function softDisc() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(48, 48, 0, 48, 48, 48)
  gradient.addColorStop(0, '#fff')
  gradient.addColorStop(.30, '#ffffffd8')
  gradient.addColorStop(.65, '#ffffff63')
  gradient.addColorStop(1, '#ffffff00')
  context.fillStyle = gradient
  context.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(canvas)
}

export interface Contact {
  x: number
  z: number
  width: number
  depth: number
  angle?: number
}

export function addContacts(scene: T.Scene, contacts: Contact[], ground: (x: number, z: number) => number) {
  const texture = softDisc()
  const geometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const material = new T.MeshBasicMaterial({
    map: texture, color: '#18251f', opacity: .46, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1.8, polygonOffsetUnits: -1, toneMapped: false,
  })
  const shadows = new T.InstancedMesh(geometry, material, contacts.length)
  shadows.renderOrder = 1
  const at = new T.Object3D()
  const up = new T.Vector3(0, 1, 0), normal = new T.Vector3()
  contacts.forEach(({ x, z, width, depth, angle = 0 }, i) => {
    const height = ground(x, z)
    normal.set(height - ground(x + .25, z), .25, height - ground(x, z + .25)).normalize()
    at.position.set(x, height + .028 + (i % 3) * .002, z)
    at.scale.set(width, 1, depth)
    at.quaternion.setFromUnitVectors(up, normal)
    at.rotateY(angle)
    at.updateMatrix()
    shadows.setMatrixAt(i, at.matrix)
  })
  scene.add(shadows)
  return () => {
    shadows.removeFromParent()
    shadows.dispose()
    geometry.dispose()
    material.dispose()
    texture.dispose()
  }
}

export function addAirLight(scene: T.Scene, fog: string, key: string, intensity: number) {
  const disc = softDisc()
  const tint = new T.Color(fog).lerp(new T.Color('#b8cac0'), .18)
  const mist = Array.from({ length: 4 }, (_, i) => {
    const material = new T.SpriteMaterial({
      color: tint, map: disc, transparent: true, opacity: .13 - i * .012, depthWrite: false, fog: false,
    })
    const layer = new T.Sprite(material)
    layer.position.set(i % 2 ? 6.5 : -3.6, .30 + i * .76, -8.4 - i * 6.4)
    layer.scale.set(11.3 + i * 4.9, 1.05 + i * .47, 1)
    scene.add(layer)
    return layer
  })
  const shafts: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = []
  if (intensity > 0) {
    for (let i = 0; i < 3; i++) {
      const top = new T.Vector3(4.8 + i * 1.23, 6.95 + i * .44, -9.2 - i * .86)
      const foot = new T.Vector3(-.41 + i * 1.61, -.86, -4.4 - i * 1.09)
      const geometry = new T.BufferGeometry()
      geometry.setAttribute('position', new T.Float32BufferAttribute([
        top.x - .14, top.y, top.z, top.x + .14, top.y, top.z,
        foot.x - .82, foot.y, foot.z, foot.x + .82, foot.y, foot.z,
      ], 3))
      geometry.setAttribute('uv', new T.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2))
      geometry.setIndex([0, 2, 1, 1, 2, 3])
      const material = new T.ShaderMaterial({
        transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false,
        uniforms: { tint: { value: new T.Color(key) }, power: { value: intensity * (1 - i * .13) } },
        vertexShader: `varying vec2 lightUV;
          void main() { lightUV = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform vec3 tint; uniform float power; varying vec2 lightUV;
          void main() {
            float soft = pow(sin(lightUV.x * 3.14159), 2.);
            float falloff = smoothstep(0., .30, lightUV.y) * (1. - smoothstep(.78, 1., lightUV.y));
            gl_FragColor = vec4(tint, power * soft * falloff);
            #include <colorspace_fragment>
          }`,
      })
      const shaft = new T.Mesh(geometry, material)
      scene.add(shaft)
      shafts.push(shaft)
    }
  }
  function dispose() {
    mist.forEach(layer => { layer.removeFromParent(); layer.material.dispose() })
    shafts.forEach(shaft => { shaft.removeFromParent(); shaft.material.dispose(); shaft.geometry.dispose() })
    disc.dispose()
  }
  return { dispose }
}
