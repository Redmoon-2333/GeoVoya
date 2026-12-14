import { expect, test, type Page } from '@playwright/test'
import { riverX, crossings } from '../src/course/valleyLayout'

const game = (page: Page) => page.locator('.valley-app')
const entry = '/'
type Point = { x: number; z: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
const path = {
  gate: { x: 0, z: 25 }, fork: { x: 3, z: 13 }, tea: { x: 10.3, z: 7.8 },
  east: { x: 0, z: 4 }, west: { x: -9, z: 4 },
  king: { x: -14, z: -13 }, rear: { x: -16.9, z: -17.9 }, view: { x: -12, z: -4.8 },
}

function position(page: Page): Promise<Point> {
  return game(page).evaluate(el => ({
    x: Number(el.getAttribute('data-player-x')),
    z: Number(el.getAttribute('data-player-z')),
  }))
}

async function begin(page: Page) {
  await page.goto(entry, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '走进山谷' }).click()
  await expect(game(page)).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
  await expect(game(page)).toHaveAttribute('data-mode', 'walk')
}

async function walk(page: Page, dest: Point) {
  const deadline = Date.now() + 25_000
  for (;;) {
    const from = await position(page)
    const dx = dest.x - from.x, dz = dest.z - from.z
    if (Math.hypot(dx, dz) < .65) return
    if (Date.now() > deadline) throw new Error('Could not reach ' + JSON.stringify(dest) + ' from ' + JSON.stringify(from))
    const yaw = Number(await game(page).getAttribute('data-yaw'))
    const forward = { x: Math.sin(yaw), z: -Math.cos(yaw) }, right = { x: Math.cos(yaw), z: Math.sin(yaw) }
    const f = dx * forward.x + dz * forward.z, r = dx * right.x + dz * right.z
    const longitudinal = Math.abs(f) > Math.abs(r)
    const amount = longitudinal ? f : r, axis = longitudinal ? forward : right
    const key = longitudinal ? (amount > 0 ? 'w' : 's') : (amount > 0 ? 'd' : 'a')
    const segment = Math.min(Math.abs(amount) - .22, 2.20)
    if (segment > 1.5) await page.keyboard.down('Shift')
    await page.keyboard.down(key)
    try {
      await expect.poll(async () => {
        const p = await position(page)
        return Math.sign(amount) * ((p.x - from.x) * axis.x + (p.z - from.z) * axis.z)
      }, { timeout: 3_500, intervals: [40, 60, 80], message: 'Physical ' + key + ' movement towards ' + JSON.stringify(dest) }).toBeGreaterThanOrEqual(segment)
    } finally { await page.keyboard.up(key); await page.keyboard.up('Shift') }
  }
}

const wrapped = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

async function look(page: Page, yaw: number, pitch: number) {
  const bounds = await game(page).locator('canvas').first().boundingBox()
  if (!bounds) throw new Error('The playable 3D canvas has no viewport')
  for (let i = 0; i < 12; i++) {
    const fromYaw = Number(await game(page).getAttribute('data-yaw')), fromPitch = Number(await game(page).getAttribute('data-pitch'))
    const turn = wrapped(yaw - fromYaw), tilt = pitch - fromPitch
    if (Math.abs(turn) < .065 && Math.abs(tilt) < .065) return
    const x = bounds.x + .50 * bounds.width, y = bounds.y + .47 * bounds.height
    const dx = Math.max(-260, Math.min(260, turn / .006)), dy = Math.max(-140, Math.min(140, -tilt / .0045))
    await page.mouse.move(x, y); await page.mouse.down()
    try { await page.mouse.move(x + dx, y + dy, { steps: 9 }) } finally { await page.mouse.up() }
    await expect.poll(async () => {
      const a = Number(await game(page).getAttribute('data-yaw')), p = Number(await game(page).getAttribute('data-pitch'))
      return Math.abs(wrapped(a - fromYaw)) + Math.abs(p - fromPitch)
    }, { intervals: [35, 60, 100] }).toBeGreaterThan(.015)
  }
  throw new Error('Could not aim the camera by dragging at the requested bearing')
}

async function talk(page: Page, flag: string) {
  await page.keyboard.press('e')
  await expect(game(page)).toHaveAttribute('data-' + flag, 'true')
  await page.keyboard.press('Escape')
  await expect(page.locator('.valley-dialogue')).toBeHidden()
}

async function resume(page: Page) {
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(game(page)).toBeVisible()
  if (await game(page).getAttribute('data-mode') === 'cover') {
    await page.getByRole('button', { name: /走进山谷|继续|接着/ }).first().click()
  }
  await expect(game(page)).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
}

type FilmWindow = Window & { valleyTestExposures?: string[] }
async function watchShutter(page: Page) {
  await page.addInitScript(() => {
    // Observe the real shutter. Nothing here can set a flag or produce a photograph.
    const cameraCopies = new WeakSet<HTMLCanvasElement>(), encoded: string[] = []
    ;(window as FilmWindow).valleyTestExposures = encoded
    const draw = CanvasRenderingContext2D.prototype.drawImage, encode = HTMLCanvasElement.prototype.toDataURL
    const fromWorld = (c: HTMLCanvasElement) => !!c.closest('.valley-app') || cameraCopies.has(c)
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: Parameters<typeof draw>) {
      Reflect.apply(draw, this, args)
      if (args[0] instanceof HTMLCanvasElement && fromWorld(args[0])) cameraCopies.add(this.canvas)
    } as typeof draw
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      const url = encode.apply(this, args)
      if (fromWorld(this)) encoded.push(url)
      return url
    }
  })
}

async function readEndingFilm(page: Page) {
  const image = page.locator('.valley-ending img[data-player-film]')
  await expect(image).toBeVisible()
  return image.evaluate(async el => {
    const film = el as HTMLImageElement
    await film.decode()
    const swatch = document.createElement('canvas')
    swatch.width = 64; swatch.height = 48
    const ctx = swatch.getContext('2d')!
    ctx.drawImage(film, 0, 0, 64, 48)
    const data = ctx.getImageData(0, 0, 64, 48).data, colors = new Set<number>()
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! > 200) colors.add(((data[i]! >> 4) << 8) + ((data[i + 1]! >> 4) << 4) + (data[i + 2]! >> 4))
    }
    return { source: film.currentSrc, width: film.naturalWidth, height: film.naturalHeight, colors: colors.size }
  })
}

test.use({
  viewport: { width: 1440, height: 900 },
})

test('can photograph the valley before the first third-person shadow pass', async ({ page }) => {
  const errors: string[] = []
  page.on('console', message => {
    if (/INVALID_OPERATION|Shader Error/i.test(message.text())) errors.push(message.text().slice(0, 180))
  })
  await watchShutter(page)
  await page.goto(entry, { waitUntil: 'domcontentloaded' })
  await game(page).evaluate(root => {
    const observer = new MutationObserver(() => {
      if (root.getAttribute('data-ready') !== 'true') return
      observer.disconnect()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code: 'KeyF' }))
    })
    observer.observe(root, { attributes: true, attributeFilter: ['data-ready'] })
  })
  await page.getByRole('button', { name: '走进山谷' }).click()
  await expect(game(page)).toHaveAttribute('data-mode', 'photo', { timeout: 60_000 })
  // Wait for a first-person draw, without ever switching to the walking camera.
  await page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  await page.keyboard.press('Space')
  const green = await page.evaluate(async () => {
    const image = new Image()
    image.src = (window as FilmWindow).valleyTestExposures?.at(-1) || ''
    await image.decode()
    const tile = document.createElement('canvas')
    tile.width = tile.height = 16
    const ctx = tile.getContext('2d')!
    ctx.drawImage(image, 0, 0, 16, 16)
    const pixels = ctx.getImageData(0, 0, 16, 16).data
    let sum = 0
    for (let i = 1; i < pixels.length; i += 4) sum += pixels[i]!
    return sum / 256
  })
  expect(errors).toEqual([])
  expect(green).toBeGreaterThan(10)
})

test('take the optional tea route and walk the stepping stones without an assigned tree visit', async ({ page }, info) => {
  await begin(page)
  const from = await position(page)
  await walk(page, path.fork)
  expect(distance(from, await position(page))).toBeGreaterThan(8)
  await walk(page, path.tea)
  await page.screenshot({ path: info.outputPath('tea-route.jpg'), type: 'jpeg', quality: 88 })
  await talk(page, 'tea')
  await expect(game(page)).toHaveAttribute('data-branch', 'false')
  await page.keyboard.press('f')
  await page.keyboard.press('Space')
  await expect(page.locator('.valley-message')).toContainText('试拍')
  await expect(game(page)).toHaveAttribute('data-photo', 'false')
  await page.keyboard.press('f')
  // The southern stepping stones are a second way across the same river.
  await walk(page, { x: 8.6, z: 2.6 })
  await walk(page, { x: 4.2, z: -2.7 })
  await walk(page, { x: -.25, z: -8.5 })
  const ford = crossings.find(c => c.z < 0)!
  const middle = { x: riverX(ford.z), z: ford.z }
  await walk(page, middle)
  // Deliberately run at the side of the stepping stones. Check the water
  // boundary, then step back to the middle and make it onto the far bank.
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  try {
    await expect.poll(async () => (await position(page)).z).toBeLessThan(ford.z - .75)
    await page.waitForTimeout(430)
  } finally { await page.keyboard.up('w'); await page.keyboard.up('Shift') }
  const edge = await position(page)
  expect(edge.z).toBeGreaterThanOrEqual(ford.z - ford.halfWidth + .28 - .005)
  expect(Math.abs(edge.x - middle.x)).toBeLessThan(1)
  await page.screenshot({path: info.outputPath('ford-boundary.jpg'), type:'jpeg', quality:88})
  await walk(page, middle)
  await walk(page, { x: -10.5, z: -8.5 })
  await expect(game(page)).toHaveAttribute('data-tea', 'true')
})

test('skip the teahouse, inspect the far side, expose a correctly framed photograph and post it', async ({ page }, info) => {
  test.setTimeout(260_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await watchShutter(page)
  await begin(page)
  await walk(page, path.gate)
  await talk(page, 'letter')
  await walk(page, path.fork)
  await walk(page, path.east)
  await walk(page, path.west)
  await expect(game(page)).toHaveAttribute('data-tea', 'false')

  // Walk around the trunk. At the rear, the new branch connects to its own tree.
  const grovePath = [{ x: -11.2, z: .1 }, path.view, { x: -18.4, z: -6.6 }, { x: -20.4, z: -11.3 }, { x: -20.6, z: -16.5 }]
  for (const point of grovePath) await walk(page, point)
  await walk(page, path.rear)
  await talk(page, 'branch')
  const checkpoint = await position(page)
  await resume(page)
  await expect(game(page)).toHaveAttribute('data-branch', 'true')
  await expect(game(page)).toHaveAttribute('data-letter', 'true')
  expect(distance(checkpoint, await position(page))).toBeLessThan(1.4)

  for (const point of grovePath.slice(1).reverse()) await walk(page, point)
  await page.keyboard.press('f')
  await expect(game(page)).toHaveAttribute('data-mode', 'photo')
  const here = await position(page)
  const bearing = Math.atan2(path.king.x - here.x, here.z - path.king.z)
  await look(page, bearing + Math.PI, 0)
  await page.keyboard.press('Space')
  await expect(page.locator('.valley-message')).toContainText('转动镜头')
  await expect(game(page)).toHaveAttribute('data-photo', 'false')
  await look(page, bearing, .24)
  await expect(page.locator('.valley-finder')).toHaveClass(/framed/)
  await expect(page.locator('.valley-message')).toBeHidden()
  await page.screenshot({ path: info.outputPath('in-viewfinder.jpg'), type: 'jpeg', quality: 88 })
  await page.keyboard.press('Space')
  await expect(game(page)).toHaveAttribute('data-photo', 'true')
  if (await game(page).getAttribute('data-mode') === 'photo') await page.keyboard.press('f')
  await look(page, 0, -.06)
  await walk(page, path.west)
  await walk(page, path.east)
  await walk(page, path.fork)
  await walk(page, { x: 0, z: 19 })
  await walk(page, path.gate)
  await page.keyboard.press('e')
  await expect(page.locator('.valley-ending')).toBeVisible()
  await expect(game(page)).toHaveAttribute('data-posted', 'true')
  await expect(game(page)).toHaveAttribute('data-tea', 'false')
  const film = await readEndingFilm(page)
  await page.screenshot({ path: info.outputPath('posted-film.jpg'), type: 'jpeg', quality: 88 })
  expect(film.width).toBeGreaterThan(160)
  expect(film.height).toBeGreaterThan(120)
  expect(film.colors).toBeGreaterThan(12)
  expect(await page.evaluate(url => (window as FilmWindow).valleyTestExposures?.includes(url), film.source)).toBe(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('.valley-ending')).toBeVisible()
  expect((await readEndingFilm(page)).source === film.source).toBe(true)
  expect(errors).toEqual([])
})
