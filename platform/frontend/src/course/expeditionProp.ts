import * as T from 'three'
import type { ExpeditionFace } from './expedition'

const width = 4.6, height = 2.96
const ink = '#30271c', paper = '#f0e2be', line = '#796147'
const font = 'system-ui, "Microsoft YaHei", sans-serif'
type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void

function wrap(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, width: number, lineHeight: number, maxLines: number) {
  let current = '', row = 0
  for (const glyph of value) {
    if (current && ctx.measureText(current + glyph).width > width) {
      row++
      if (row === maxLines) {
        ctx.fillText(current.slice(0, -1) + '…', x, y, width)
        return
      }
      ctx.fillText(current, x, y)
      y += lineHeight
      current = ''
    }
    current += glyph
  }
  ctx.fillText(current, x, y)
}

export function makeExpeditionProp(invalidate: () => void) {
  const group = new T.Group()
  const face = new T.Group()
  group.add(face)
  const targets: T.Mesh[] = []
  const imagery = new Map<string, HTMLImageElement>()
  const resources = new Set<THREEAsset>()
  let alive = true
  type THREEAsset = T.BufferGeometry | T.Material | T.Texture

  function mesh(geometry: T.BufferGeometry, material: T.Material, x: number, y: number, z: number, parent: T.Group = face) {
    resources.add(geometry)
    resources.add(material)
    const result = new T.Mesh(geometry, material)
    result.position.set(x, y, z)
    parent.add(result)
    return result
  }
  function block(color: string, x: number, y: number, z: number, w: number, h: number, d: number, metalness = 0) {
    const object = mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color, roughness: .78, metalness }), x, y, z)
    object.castShadow = object.receiveShadow = true
    return object
  }
  function drawSurface(w: number, h: number, x: number, y: number, z: number, paint: Painter, picture?: string) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(w * 272)
    canvas.height = Math.ceil(h * 272)
    const context = canvas.getContext('2d')!
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 4
    resources.add(texture)
    const material = new T.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false })
    const repaint = () => {
      if (!alive || !resources.has(texture)) return
      paint(context, canvas.width, canvas.height)
      texture.needsUpdate = true
    }
    if (picture) {
      let img = imagery.get(picture)
      if (!img) {
        img = new Image()
        img.src = picture
        imagery.set(picture, img)
      }
      if (!img.complete) img.addEventListener('load', () => { repaint(); invalidate() }, { once: true })
    }
    repaint()
    return mesh(new T.PlaneGeometry(w, h), material, x, y, z)
  }
  function photo(ctx: CanvasRenderingContext2D, path: string, x: number, y: number, w: number, h: number) {
    const img = imagery.get(path)
    ctx.fillStyle = '#c7b98f'
    ctx.fillRect(x, y, w, h)
    if (!img?.naturalWidth) return
    const fit = Math.min(w / img.naturalWidth, h / img.naturalHeight)
    const iw = img.naturalWidth * fit, ih = img.naturalHeight * fit
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
  }
  function clear() {
    face.clear()
    targets.length = 0
    resources.forEach(asset => asset.dispose())
    resources.clear()
  }
  function teachingModel(model: ExpeditionFace) {
    if (!['profile', 'tea', 'bamboo', 'roots'].includes(model.kind)) return
    const stage = new T.Group()
    stage.position.set(3.5, .13, -.33)
    stage.rotation.y = -.33
    face.add(stage)
    const mat = (color: string) => new T.MeshStandardMaterial({ color, roughness: .9 })
    const cube = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
      mesh(new T.BoxGeometry(w, h, d), mat(color), x, y, z, stage)
    const tube = (color: string, points: number[][], radius: number) => {
      const route = new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], p[1], p[2])))
      return mesh(new T.TubeGeometry(route, 17, radius, 6), mat(color), 0, 0, 0, stage)
    }
    cube('#65533a', 0, -.17, 0, 1.65, .18, 1.03)
    if (model.kind === 'tea' || model.kind === 'profile') {
      const slope = mesh(new T.CylinderGeometry(.025, .83, .7, 5), mat('#8c9a57'), 0, .18, 0, stage)
      slope.scale.z = .69
      const amount = model.kind === 'tea' ? 4 : 3
      for (let n = 0; n < amount; n++) {
        const y = .05 + n * .126
        const part = mesh(new T.TorusGeometry(.69 - n * .144, .028, 5, 12), mat(n === 0 && model.feature ? '#91bfd1' : '#55683d'), 0, y, 0, stage)
        part.rotation.x = Math.PI / 2
        part.scale.y = .69
      }
      const marker = mesh(new T.SphereGeometry(.07, 9, 7), mat('#d7a364'), model.feature ? -.51 : -.19, model.feature ? .15 : .38, .36, stage)
      marker.scale.y = 1.6
    } else {
      cube('#695341', 0, -.02, 0, 1.55, .115, .88)
      const isBamboo = model.kind === 'bamboo'
      const main = isBamboo ? '#8a9950' : '#735037'
      const highlighted = model.feature ? '#d5b778' : '#927844'
      for (let i = 0; i < 4; i++) {
        const x = isBamboo ? -.58 + i * .21 : -.29 + i * .12
        const h = .85 + i * .13
        tube(main, [[x, 0, .03], [x + .02, h * .4, -.04], [x + (i - 1) * .09, h, .015]], isBamboo ? .025 : .045)
      }
      if (model.feature) {
        cube('#806445', 0, -.21, .12, 1.48, .14, .68)
        tube(highlighted, isBamboo ? [[-.52, .1, .46], [-.34, -.12, .46], [.36, -.13, .46], [.64, .07, .46]]
          : [[-.06, .5, .15], [-.08, .09, .23], [.25, -.05, .41], [.56, .24, .41]], .042)
      }
    }
  }
  function update(model: ExpeditionFace) {
    clear()
    const rock = ['samples', 'materials', 'profile', 'bamboo', 'roots'].includes(model.kind)
    const metal = ['window', 'lookout', 'photos'].includes(model.kind)
    const tabletop = ['market', 'samples', 'patrol', 'materials', 'tea', 'profile', 'return'].includes(model.kind)
    const color = rock ? '#6d7463' : metal ? '#4a5847' : '#654a31'
    block(color, 0, height / 2, 0, width + .17, height + .16, .16)
    for (const s of [-1, 1]) {
      block(color, s * (width / 2 + .11), height * .43, -.1, .17, height * 1.17, .32)
      if (metal) {
        block('#a37d44', s * (width / 2 - .12), height - .19, .109, .17, .21, .07, .6)
        block('#a37d44', s * (width / 2 - .12), .19, .109, .17, .21, .07, .6)
      }
    }
    block(color, 0, -.01, .16, width + .49, .14, tabletop ? .87 : .36)
    block(color, 0, height + .05, -.03, width + .42, .16, model.kind === 'cabinet' ? .64 : .26)
    if (tabletop) {
      for (const s of [-1, 1]) block(color, s * 1.8, -.27, -.12, .19, .59, .23)
    }
    if (model.kind === 'letter' || model.kind === 'folio' || model.kind === 'return') {
      for (const s of [-1, 1]) block('#b39463', s * 2.22, 1.5, .092, .045, 2.8, .033)
    }
    if (model.kind === 'window' || model.kind === 'lookout') {
      const ring = new T.MeshStandardMaterial({ color: '#bd8c50', metalness: .6, roughness: .43 })
      mesh(new T.TorusGeometry(.21, .035, 6, 20), ring, 2.17, .18, .31)
      block('#8c774e', -2.43, .62, .08, .22, 1.26, .25, .22)
    } else if (model.kind === 'cabinet') {
      for (const side of [-1, 1]) {
        const shutter = block('#79533a', side * 2.6, 1.48, .06, .52, 2.9, .13)
        shutter.rotation.y = side * -.52
        for (let i = 0; i < 6; i++) block('#513c29', side * 2.61, .46 + i * .41, .11, .435, .037, .10)
      }
    } else if (model.kind === 'samples' || model.kind === 'materials') {
      block('#777c5f', -1.6, -.14, .21, .87, .12, .61)
      block('#82745e', -.42, -.14, .17, .98, .10, .59)
      block('#5b6552', .97, -.13, .19, .90, .15, .65)
    } else if (model.kind === 'market') {
      const wicker = new T.MeshStandardMaterial({ color: '#a78149', roughness: .86 })
      for (let i = 0; i < 3; i++) {
        const tray = mesh(new T.TorusGeometry(.34, .047, 6, 24), wicker, -1.45 + i * .76, .085, .44)
        tray.rotation.x = Math.PI / 2
      }
    }
    drawSurface(width, height, 0, height / 2, .086, (ctx, w, h) => {
      const gradient = ctx.createLinearGradient(0, 0, w, h)
      gradient.addColorStop(0, '#f7eccd')
      gradient.addColorStop(.74, '#ead9b3')
      gradient.addColorStop(1, '#d5be92')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, w, h)
      for (let n = 0; n < 2300; n++) {
        ctx.fillStyle = n % 2 ? '#8e702b12' : '#fff8e734'
        ctx.fillRect((n * 167.13) % w, (n * 419.37) % h, 5 + n % 12, 1 + n % 4)
      }
      ctx.strokeStyle = '#7d674d9a'
      ctx.lineWidth = 2
      ctx.strokeRect(18, 18, w - 36, h - 36)
      ctx.fillStyle = ink
      ctx.font = '600 48px ' + font
      const titleBottom = ctx.measureText(model.title).width > w - 126 ? 126 : 76
      wrap(ctx, model.title, 55, 76, w - 126, 51, 2)
      ctx.strokeStyle = line
      ctx.beginPath()
      ctx.moveTo(55, titleBottom + 25)
      ctx.lineTo(w - 55, titleBottom + 25)
      ctx.stroke()
      if (model.detail) {
        ctx.fillStyle = model.result === 'retry' ? '#743a2b' : '#50402e'
        ctx.font = '400 29px ' + font
        wrap(ctx, model.detail, 55, titleBottom + 65, w - 108, 39, 3)
      }
    })

    const photos = model.photos?.slice(0, 2) ?? []
    const isWide = photos.length === 0
    const minX = isWide ? -2.10 : -.43
    const available = 2.10 - minX
    const columns = model.buttons.length > 4 && !photos.length || model.buttons.length > 6 ? 2 : 1
    const rows = Math.ceil(model.buttons.length / columns)
    const tileW = (available - .11 * (columns - 1)) / columns
    const tileH = Math.min(.45, 1.54 / Math.max(1, rows) - .036)
    const top = photos.length ? 1.76 : 1.62
    photos.forEach((item, i) => {
      const h = photos.length === 1 ? 1.48 : .79
      const y = photos.length === 1 ? .91 : 1.41 - i * .88
      block('#856d4d', -1.29, y, .141, 1.43, h + .05, .064)
      drawSurface(1.39, h, -1.29, y, .175, (ctx, w, h) => {
        ctx.fillStyle = '#f3e6c7'
        ctx.fillRect(0, 0, w, h)
        photo(ctx, item.src, 9, 10, w - 18, h - 58)
        ctx.fillStyle = ink
        ctx.font = '400 25px ' + font
        wrap(ctx, item.label, 15, h - 15, w - 30, 28, 1)
      }, item.src)
    })
    model.buttons.forEach((button, i) => {
      const x = minX + (i % columns) * (tileW + .11) + tileW / 2
      const y = top - Math.floor(i / columns) * (tileH + .045) - tileH / 2
      const bg = button.disabled ? '#dcd0ad' : button.picked ? '#bec991' : button.id === 'next' ? '#d6b579' : paper
      const card = drawSurface(tileW, tileH, x, y, .17, (ctx, w, h) => {
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, w, h)
        ctx.strokeStyle = button.picked ? '#3b603a' : '#766149'
        ctx.lineWidth = button.picked ? 6 : 3
        ctx.strokeRect(4, 4, w - 8, h - 8)
        if (button.image) photo(ctx, button.image, 9, 9, w * .33, h - 18)
        const offset = button.image ? w * .33 + 19 : 18
        ctx.fillStyle = button.disabled ? '#615a46' : ink
        ctx.font = '500 ' + Math.min(34, Math.floor(h * .41)) + 'px ' + font
        const value = (button.picked ? '✓ ' : '') + button.label
        const textW = w - offset - 14
        wrap(ctx, value, offset, h * (ctx.measureText(value).width > textW ? .43 : .64), textW, h * .4, 2)
      }, button.image)
      block(color, x, y, .104, tileW + .014, tileH + .014, .102)
      if (!button.disabled) {
        card.userData.action = button.id
        targets.push(card)
      }
    })
    if (model.kind === 'letter') {
      const envelope = drawSurface(1.43, .73, 1.29, .62, .17, (ctx, w, h) => {
        ctx.fillStyle = '#bc9565'
        ctx.fillRect(0, 0, w, h)
        ctx.strokeStyle = '#836846'
        ctx.lineWidth = 3
        ctx.strokeRect(5, 5, w - 10, h - 10)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(w * .49, h * .64)
        ctx.lineTo(w, 0)
        ctx.stroke()
        ctx.fillStyle = '#753828'
        ctx.beginPath()
        ctx.arc(w / 2, h * .59, 21, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#edc59a'
        ctx.font = '27px ' + font
        ctx.fillText('山', w / 2 - 13, h * .59 + 9)
      })
      envelope.rotation.z = -.09
      if (model.buttons[0]?.id === 'letter') {
        envelope.userData.action = 'letter'
        targets.push(envelope)
      }
    }
    teachingModel(model)
    group.updateMatrixWorld(true)
  }

  function updateWindow(model: ExpeditionFace, compact: boolean) {
    clear()
    const specimen = model.photos?.[0]
    const lightPaper = '#f4ebce'
    const brass = '#8b6944'
    block('#422b22', 0, 1.983, -.009, 3.03, 1.24, .084)
    const picture = specimen?.src
    drawSurface(2.96, 1.16, 0, 1.985, .04, (ctx, w, h) => {
      const gold = ctx.createLinearGradient(0, 0, w, h)
      gold.addColorStop(0, '#faf0d5')
      gold.addColorStop(.72, '#efe2bb')
      gold.addColorStop(1, '#d2b88c')
      ctx.fillStyle = gold
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 2 ? '#6b52201a' : '#fff8c94f'
        ctx.fillRect(i * 153.7 % w, i * 347.3 % h, 2 + i % 7, 1)
      }
      ctx.strokeStyle = '#997648'
      ctx.lineWidth = 2
      ctx.strokeRect(13, 13, w - 26, h - 26)
      const column = picture ? 282 : 27
      if (picture && specimen) {
        ctx.strokeStyle = '#967c54'
        ctx.strokeRect(28, 26, 226, h - 52)
        photo(ctx, picture, 33, 31, 216, h - 94)
        ctx.fillStyle = '#5a4930'
        ctx.font = '20px ' + font
        wrap(ctx, specimen.label, 40, h - 37, 200, 24, 1)
      }
      ctx.fillStyle = '#635438'
      ctx.font = '500 22px ' + font
      ctx.fillText(model.id === 'L1' ? '巡护记录  /  望 · 整株' : '巡护记录  /  望 · 枝叶', column, 58)
      ctx.strokeStyle = '#8e7752'
      ctx.beginPath()
      ctx.moveTo(column, 76)
      ctx.lineTo(w - 30, 76)
      ctx.stroke()
      ctx.fillStyle = '#2a271c'
      ctx.font = '650 43px ' + font
      wrap(ctx, model.title, column, 125, w - column - 34, 48, 2)
      ctx.fillStyle = model.result === 'retry' ? '#863c27' : model.result === 'correct' ? '#3c5a38' : '#4b412e'
      ctx.font = '500 27px ' + font
      wrap(ctx, model.detail || '', column, 212, w - column - 37, 36, 2)
    }, picture)
    const choices = model.buttons.filter(button => button.id.startsWith('option:'))
    const commands = model.buttons.filter(button => !button.id.startsWith('option:'))

    function tag(button: typeof model.buttons[number], x: number, y: number, w: number, h: number, z: number, choice: boolean) {
      block('#462e24', x, y - .01, z - .075, w + .048, h + .043, .13)
      const rimColor = button.picked ? '#c7ad6e' : brass
      block(rimColor, x, y, z - .045, w, h, .064, .26)
      const hit = drawSurface(w - .05, h - .035, x, y, z, (ctx, tw, th) => {
        const selected = !!button.picked
        ctx.fillStyle = button.disabled ? '#c4b292' : selected ? '#d7e0a6' : choice ? lightPaper : '#e7c484'
        ctx.fillRect(0, 0, tw, th)
        ctx.strokeStyle = '#876440'
        ctx.lineWidth = 2
        ctx.strokeRect(5, 5, tw - 10, th - 10)
        for (const side of [14, tw - 14]) {
          ctx.fillStyle = '#806442'
          ctx.fillRect(side - 4, th / 2 - 3, 8, 6)
        }
        const label = (selected ? '✓ ' : '') + button.label
        ctx.fillStyle = button.disabled ? '#5b503d' : ink
        ctx.font = `600 ${compact ? (choice ? 35 : 30) : (choice ? 28 : 24)}px ${font}`
        const lines = ctx.measureText(label).width > tw - 49
        wrap(ctx, label, 27, lines ? th * .43 : th * .63, tw - 50, 25, 2)
      })
      hit.userData.action = button.id
      targets.push(hit)
    }
    const stack = compact || choices.length > 2
    choices.forEach((choice, i) => {
      const twoCompact = compact && choices.length === 2
      tag(choice, stack ? 0 : i === 0 ? -.77 : .78,
        stack ? 1.286 - i * (twoCompact ? .279 : .19) : 1.145,
        stack ? 2.98 : 1.46, stack ? (twoCompact ? .255 : .173) : .39, .112, true)
    })
    commands.forEach((button, i) => tag(button, -1.01 + i * 1.03, choices.length > 2 ? .684 : .742, .99, .225, .322, false))
    group.updateMatrixWorld(true)
  }

  function updateArtifact(model: ExpeditionFace, compact: boolean, mounted = false) {
    clear()
    const skins: Partial<Record<ExpeditionFace['kind'], readonly [string, string, string, string]>> = {
      letter: ['旧荫来信', '#6e4934', '#ead1a5', '#a66842'],
      lookout: ['远眺台 · 观察镜', '#3c5853', '#dfdbc0', '#96966b'],
      market: ['山脚货铺', '#805b41', '#f0dbad', '#af8358'],
      samples: ['岩棚 · 样片架', '#49524b', '#e5e4d0', '#7d8372'],
      cabinet: ['檐廊 · 望闻记录', '#684a37', '#ecddbe', '#ac855a'],
      patrol: ['巡护记录', '#3e5649', '#e1e2c4', '#838b63'],
      materials: ['材料台 · 切', '#57594b', '#e9dec3', '#8e8467'],
      folio: ['檐下手记', '#574336', '#f2dbb1', '#aa7857'],
      profile: ['山体剖面', '#515e4a', '#e8e4c1', '#9b9c68'],
      tea: ['茶坡 · 样方', '#4f633f', '#e3e6b9', '#959d5e'],
      photos: ['古杉 · 图像对照', '#645345', '#e4d8bd', '#8d7a59'],
      bamboo: ['竹林 · 边界', '#465743', '#e0e2bd', '#839469'],
      roots: ['银杏 · 延续', '#68523a', '#eadbb1', '#a08851'],
      return: ['回程交接', '#634338', '#edce9f', '#aa774e'],
    }
    const [stamp, rawFrame, paperColor, inset] = skins[model.kind] ?? skins.patrol!
    const frame = mounted ? new T.Color(rawFrame).multiplyScalar(.49).getStyle() : rawFrame
    const w = 3.54, top = 2.53, divider = 1.42
    const art = model.kind
    const photos = model.photos?.slice(0, 2) ?? []
    const edge = art === 'samples' || art === 'materials' ? .23 : .13
    block(frame, 0, (top + divider) / 2, -.073, w + .22, top - divider + .19, edge)
    block(inset, 0, divider - .023, .032, w + .27, .081, .24)
    const hips = art === 'lookout' || art === 'photos' || art === 'profile'
    for (const side of [-1, 1]) {
      const upright = block(frame, side * 1.71, .79, -.12, hips ? .115 : .17, 2.06, .22)
      upright.rotation.z = side * -.047
      block(frame, side * 1.73, -.09, -.13, hips ? .26 : .32, .22, .43)
      const bracket = block(inset, side * 1.68, 2.38, .061, .12, .154, .063, .27)
      bracket.rotation.z = side * .04
      if (art === 'cabinet' || art === 'folio' || art === 'return') {
        const leaf = block(frame, side * 2.0, 1.95, -.13, .25, 1.12, .12)
        leaf.rotation.y = side * -.49
        for (let i = 0; i < 3; i++) block(inset, side * 2, 1.7 + .23 * i, -.053, .17, .028, .055)
      }
    }
    if (art === 'letter' || art === 'return' || art === 'market') {
      block(frame, 0, .17, -.1, w + .31, .37, .87)
      block(inset, 0, .36, .04, w + .43, .064, .93)
    } else if (art === 'samples' || art === 'materials' || art === 'patrol') {
      block(frame, 0, .28, -.17, w + .22, .41, .64)
      block(inset, 0, .49, -.035, w + .26, .064, .91)
    }
    const paperHeight = top - divider - .08
    const paperWidth = photos.length ? 2.18 : w
    const paperX = photos.length ? (w - paperWidth) * .5 : 0
    drawSurface(paperWidth, paperHeight, paperX, (top + divider) * .5, .064, (ctx, width, height) => {
      const shade = ctx.createLinearGradient(0, 0, width, height)
      shade.addColorStop(0, '#fcf4d8')
      shade.addColorStop(1, paperColor)
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, width, height)
      for (let i = 0; i < 450; i++) {
        ctx.fillStyle = i % 2 ? '#6251321d' : '#fffbe64b'
        ctx.fillRect(i * 163.7 % width, i * 309.3 % height, 2 + i % 7, 1)
      }
      ctx.strokeStyle = inset
      ctx.lineWidth = 2
      ctx.strokeRect(12, 12, width - 24, height - 24)
      ctx.fillStyle = '#665238'
      ctx.font = `600 ${compact ? 25 : 22}px ${font}`
      wrap(ctx, stamp, 29, 48, width - 58, 32, 1)
      ctx.fillStyle = '#332a20'
      ctx.font = `650 ${compact ? 38 : 41}px ${font}`
      const long = ctx.measureText(model.title).width > width - 57
      wrap(ctx, model.title, 29, 102, width - 57, 44, 2)
      ctx.fillStyle = model.result === 'retry' ? '#843d29' : model.result === 'correct' ? '#3c5c37' : '#524430'
      ctx.font = `500 ${compact ? 31 : 29}px ${font}`
      wrap(ctx, model.detail ?? '', 29, long ? 173 : 152, width - 59, 36, long ? 3 : 4)
    })
    photos.forEach((item, i) => {
      const h = photos.length === 1 ? paperHeight : paperHeight * .49
      const y = (top + divider) * .5 + (photos.length === 2 ? (i ? -1 : 1) * h * .52 : 0)
      drawSurface(1.25, h, -1.14, y, .067, (ctx, width, height) => {
        ctx.fillStyle = '#f4e8cb'
        ctx.fillRect(0, 0, width, height)
        const caption = photos.length === 1 ? 43 : 28
        photo(ctx, item.src, 9, 9, width - 18, height - caption)
        ctx.fillStyle = '#5d4a35'
        ctx.font = `500 ${photos.length === 1 ? 21 : 19}px ${font}`
        wrap(ctx, item.label, 13, height - 9, width - 26, 24, 1)
      }, item.src)
    })
    const count = model.buttons.length
    const columns = count > 2 ? 2 : 1
    const rows = Math.ceil(count / columns)
    const gap = .073, cellW = (w - (columns - 1) * gap) / columns, cellH = Math.min(.366, (1.30 - (rows - 1) * .046) / Math.max(rows, 1))
    model.buttons.forEach((button, i) => {
      const x = -w / 2 + cellW / 2 + i % columns * (cellW + gap)
      const y = 1.36 - cellH / 2 - Math.floor(i / columns) * (cellH + .046)
      const z = .196 + .051 * (i / columns) - (button.picked ? .013 : 0)
      block(frame, x, y, z - .046, cellW + .028, cellH + .018, .1)
      const hit = drawSurface(cellW, cellH, x, y, z + .012, (ctx, width, height) => {
        ctx.fillStyle = button.disabled ? '#c4b895' : button.picked ? '#d2daab' : /next|advance|bell/.test(button.id) ? '#e2bd7e' : paperColor
        ctx.fillRect(0, 0, width, height)
        ctx.strokeStyle = button.picked ? '#4b6342' : inset
        ctx.lineWidth = 3
        ctx.strokeRect(5, 5, width - 10, height - 10)
        const pictureWidth = width * .33
        if (button.image) photo(ctx, button.image, 9, 9, pictureWidth, height - 18)
        const left = button.image ? pictureWidth + 18 : 18
        const label = (button.picked ? '✓ ' : '') + button.label
        ctx.fillStyle = button.disabled ? '#615541' : ink
        const size = Math.min(compact ? 32 : 29, Math.floor(height * .42))
        ctx.font = `600 ${size}px ${font}`
        wrap(ctx, label, left, (ctx.measureText(label).width > width - left - 21 ? .43 : .64) * height, width - left - 18, size * 1.08, 2)
      }, button.image)
      hit.userData.action = button.id
      targets.push(hit)
    })
    if (art === 'letter' && model.buttons[0]?.id === 'letter') {
      const envelope = drawSurface(1.05, .63, 1.12, .86, .38, (ctx, width, height) => {
        ctx.fillStyle = '#ad8155'; ctx.fillRect(0, 0, width, height)
        ctx.strokeStyle = '#745239'; ctx.lineWidth = 3; ctx.strokeRect(6, 6, width - 12, height - 12)
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(width / 2, height * .58); ctx.lineTo(width, 0); ctx.stroke()
        ctx.fillStyle = '#7d422f'; ctx.beginPath(); ctx.arc(width / 2, height * .58, 17, 0, Math.PI * 2); ctx.fill()
      })
      envelope.rotation.z = -.115
      envelope.userData.action = 'letter'
      targets.push(envelope)
    }
    group.updateMatrixWorld(true)
  }
  function dispose() { alive = false; clear(); imagery.clear() }
  return { group, face, targets, update, updateWindow, updateArtifact, dispose }
}

export function makeWoodlandFriend() {
  const group = new T.Group()
  const sage = new T.MeshStandardMaterial({ color: '#506b49', roughness: .94 })
  const tan = new T.MeshStandardMaterial({ color: '#ae825a', roughness: .94 })
  const cloth = new T.MeshStandardMaterial({ color: '#a94c34', roughness: .90 })
  const linen = new T.MeshStandardMaterial({ color: '#d5bf89', roughness: .94 })
  const leather = new T.MeshStandardMaterial({ color: '#79482b', roughness: .82 })
  const dark = new T.MeshBasicMaterial({ color: '#302822', toneMapped: false })
  const glint = new T.MeshBasicMaterial({ color: '#f5ead0', toneMapped: false })
  const shell = new T.SphereGeometry(1, 20, 14)
  function oval(mat: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
    const part = new T.Mesh(shell, mat)
    part.position.set(x, y, z)
    part.scale.set(sx, sy, sz)
    part.castShadow = true
    group.add(part)
    return part
  }
  const body = oval(sage, 0, .32, 0, .29, .32, .21)
  body.userData.action = 'guide'
  const head = oval(tan, 0, .66, .036, .29, .24, .20)
  head.userData.action = 'guide'
  oval(leather, 0, .35, -.17, .245, .25, .103)
  oval(linen, 0, .61, .211, .125, .076, .037)
  oval(dark, 0, .644, .246, .040, .024, .018)
  oval(cloth, 0, .495, .123, .245, .078, .095)
  oval(cloth, -.155, .419, .177, .05, .13, .034).rotation.z = -.37
  oval(leather, .064, .315, .196, .022, .198, .020).rotation.z = -.83
  oval(leather, .168, .241, .156, .108, .080, .057).rotation.z = -.14
  oval(linen, .168, .255, .208, .071, .026, .009)
  for (const s of [-1, 1]) {
    oval(dark, s * .099, .69, .222, .024, .032, .018)
    oval(glint, s * .099 - .007, .701, .238, .007, .008, .004)
    oval(sage, s * .14, .895, .006, .11, .17, .032).rotation.z = s * -.63
    oval(linen, s * .14, .895, .037, .010, .119, .006).rotation.z = s * -.63
    oval(sage, s * .240, .343, .069, .068, .137, .072).rotation.z = s * .20
    oval(tan, s * .151, .096, .081, .118, .081, .13)
  }
  return { group, targets: [head, body] }
}
