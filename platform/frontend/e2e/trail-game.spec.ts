import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { join } from 'node:path'
import { chapterBeats } from '../src/course/trailChapters'
import { specimenBeats } from '../src/course/trailSpecimens'
import type { TrailBeat } from '../src/course/trailTypes'

const app = (page: Page) => page.locator('.trail-game')
const canvas = (page: Page) => page.locator('canvas.trail-canvas')
const evidence = { id: 'photo-canopy', label: '仰视林冠' }
const message = '阿芜，下次请沿枝条找到树干，再比较同一机位的林冠。'

type ExposureWindow = Window & { trailExposures?: string[] }

// Observe native canvas copies so a bundled photo re-encoded as a data URL
// cannot pass the student's own exposure check.
async function observeExposures(page: Page) {
  await page.addInitScript(() => {
    const exposed = new WeakSet<HTMLCanvasElement>()
    const results: string[] = []
    ;(window as ExposureWindow).trailExposures = results
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: Parameters<typeof draw>) {
      Reflect.apply(draw, this, args)
      if (args[0] instanceof HTMLCanvasElement && args[0].matches('.trail-game[data-beat="reshoot-king"] canvas.trail-canvas')) {
        exposed.add(this.canvas)
      }
    } as typeof draw
    const encode = HTMLCanvasElement.prototype.toDataURL
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      const url = encode.apply(this, args)
      if (exposed.has(this)) results.push(url)
      return url
    }
  })
}

async function decodedTreePrint(page: Page) {
  const image = page.locator('.trail-ending').getByRole('img', { name: '玩家在三维场景中拍摄的老大树王' })
  await expect(image).toBeVisible()
  return image.evaluate(async el => {
    const film = el as HTMLImageElement
    await film.decode()
    const swatch = document.createElement('canvas')
    swatch.width = 64
    swatch.height = 48
    const pen = swatch.getContext('2d')!
    pen.drawImage(film, 0, 0, swatch.width, swatch.height)
    const data = pen.getImageData(0, 0, swatch.width, swatch.height).data
    const colors = new Set<number>()
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! > 200) colors.add((data[i]! >> 4) * 256 + (data[i + 1]! >> 4) * 16 + (data[i + 2]! >> 4))
    }
    return { source: film.currentSrc, width: film.naturalWidth, height: film.naturalHeight, colors: colors.size }
  })
}

// Projection markers expose the world positions, but do not receive pointer events.
// Require the physical canvas to be the element at every hit point.
async function targetPoint(page: Page, id: string) {
  const marker = app(page).locator('[data-prop="' + id + '"]')
  await expect(marker).toBeVisible()
  const position = () => marker.evaluate(el => {
    const bounds = el.getBoundingClientRect()
    const x = bounds.left + bounds.width / 2
    const y = bounds.top + bounds.height / 2
    return { x, y, canvas: document.elementFromPoint(x, y)?.matches('canvas.trail-canvas') }
  })
  await expect.poll(async () => (await position()).canvas, { message: id + ' must have an unobstructed canvas hit point' }).toBe(true)
  return position()
}

async function tap(page: Page, id: string) {
  const p = await targetPoint(page, id)
  await page.mouse.click(p.x, p.y)
}

async function drag(page: Page, id: string, to: { x: number; y: number }) {
  const from = await targetPoint(page, id)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  try { await page.mouse.move(to.x, to.y, { steps: 16 }) }
  finally { await page.mouse.up() }
}

async function holdFrame(page: Page, beat: TrailBeat) {
  const p = await targetPoint(page, beat.answer[0]!)
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  try { await expect(app(page)).not.toHaveAttribute('data-beat', beat.id, { timeout: 15_000 }) }
  finally { await page.mouse.up() }
}

async function capture(page: Page, info: TestInfo, name: string) {
  const filename = '.trail-' + name + '.jpg'
  const prefix = process.env.GEOVR_TRAIL_CAPTURE_DIR
  await page.screenshot({ path: prefix ? join(prefix, filename) : info.outputPath(filename), type: 'jpeg', quality: 88 })
}

test.use({
  viewport: { width: 1440, height: 900 },
  reducedMotion: 'reduce',
  launchOptions: { args: process.env.GEOVR_TEST_GPU === 'native' ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
})

test('walk the continuous valley, solve its specimens and post a personal letter by picking 3D objects', async ({ page }, info) => {
  test.skip(info.project.name.includes('mobile'), 'The expedition is intended for a classroom desktop.')
  test.setTimeout(360_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await observeExposures(page)
  await page.goto((process.env.GEOVR_ATLAS_ENTRY || '/') + '?demo=1', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: '进入山谷' }).click()
  await expect(app(page)).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
  let world = (await canvas(page).elementHandle())!
  const observedStations = new Set<number>()
  const codes = ['00', '01', '02', '03', '04', '05', '05A', '06', '07', '08', '09', '10', '11']
  for (let station = 0; station <= 12; station++) {
    const beats = station === 3 ? specimenBeats : chapterBeats[String(station)]!
    for (const beat of beats) {
      if (beat.id === 'return-to-sender') {
        await expect(app(page)).toHaveAttribute('data-beat', 'personal-print')
        await tap(page, evidence.id)
      }
      await test.step(beat.id, async () => {
        await expect(app(page)).toHaveAttribute('data-beat', beat.id)
        await expect(app(page)).toHaveAttribute('data-station', codes[station]!)
        observedStations.add(station)
        expect(await world.evaluate(node => node === document.querySelector('canvas.trail-canvas'))).toBe(true)
        if (beat.id === 'windfall-letter') {
          await targetPoint(page, 'envelope')
          await capture(page, info, 'first-letter')
          await tap(page, 'wedge')
          await expect(app(page)).toContainText(beat.miss)
          await expect(app(page)).toHaveAttribute('data-solved', '0')
          await expect(app(page)).toHaveAttribute('data-beat', beat.id)
        }
        if (beat.id === 'notch-bearing') {
          // A quick click/release must cancel the shutter.
          await tap(page, beat.answer[0]!)
          await page.waitForTimeout(800)
          await expect(app(page)).toHaveAttribute('data-beat', beat.id)
        }
        if (beat.id === 'basket-samples') {
          await tap(page, 'walnut')
          await tap(page, 'ginkgo-nut')
          await expect(app(page)).toContainText(beat.miss)
          await page.reload({ waitUntil: 'domcontentloaded' })
          await expect(app(page)).toHaveAttribute('data-beat', beat.id, { timeout: 40_000 })
          await expect(app(page)).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
          await expect(page.locator('.trail-counter')).toHaveAttribute('aria-label', '收集进度 1 / 3')
          world = (await canvas(page).elementHandle())!
          // These two remaining samples only finish the task if walnut survived reload.
          await tap(page, 'dried-shoot')
          await tap(page, 'tea')
          return
        }
        if (beat.id === 'cedar-triptych') {
          await tap(page, 'scale-ball')
          await expect(app(page)).toContainText(beat.miss)
          await expect(app(page)).toHaveAttribute('data-beat', beat.id)
        }
        if (beat.id === 'camphor-crosscheck') {
          const emptyPatch = await canvas(page).evaluate(node => {
            const b = node.getBoundingClientRect()
            return { x: b.left + b.width * .25, y: b.top + b.height * .25 }
          })
          await drag(page, 'scent-slip', emptyPatch)
          await expect(app(page)).toHaveAttribute('data-beat', beat.id)
          await drag(page, 'scent-slip', await targetPoint(page, 'seal-by-scent'))
          await expect(app(page)).toContainText(beat.miss)
          await expect(app(page)).toHaveAttribute('data-beat', beat.id)
        }
        if (beat.id === 'release-rain' || beat.id === 'reshoot-king') {
          await targetPoint(page, beat.answer[0]!)
          if (beat.id === 'reshoot-king') {
            await page.getByRole('button', { name: /举起旧照/ }).click()
            await expect(page.getByRole('button', { name: /放下旧照/ })).toHaveAttribute('aria-pressed', 'true')
          }
          await capture(page, info, beat.id === 'release-rain' ? 'tea-slope' : 'old-tree')
          if (beat.id === 'reshoot-king') await page.getByRole('button', { name: /放下旧照/ }).click()
        }
        if (beat.id === 'return-to-sender') {
          await page.locator('[data-write-letter]').click()
          await page.locator('#trail-message').fill(message)
          await page.locator('[data-close-log]').click()
        }
        switch (beat.verb) {
          case 'frame':
            await holdFrame(page, beat)
            break
          case 'drag':
            await drag(page, beat.answer[0]!, await targetPoint(page, beat.answer[1]!))
            break
          default:
            for (const id of beat.verb === 'multi' ? [...beat.answer].reverse() : beat.answer) await tap(page, id)
        }
      })
    }
  }
  await expect(page.locator('.trail-ending')).toBeVisible()
  await expect(page.locator('.trail-ending')).toContainText(evidence.label)
  await expect(page.locator('.trail-ending')).toContainText(message)
  expect(observedStations.size).toBe(13)
  const film = await decodedTreePrint(page)
  expect(film.source.startsWith('data:image/')).toBe(true)
  expect(film.width).toBeGreaterThan(160)
  expect(film.height).toBeGreaterThan(120)
  expect(film.colors).toBeGreaterThan(12)
  expect(await page.evaluate(url => (window as ExposureWindow).trailExposures?.includes(url), film.source)).toBe(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('.trail-ending')).toContainText(message)
  const reopened = await decodedTreePrint(page)
  expect(reopened.source === film.source).toBe(true)
  expect(reopened.colors).toBe(film.colors)
  expect(errors).toEqual([])
})

test('restore the 3D canvas and finish a partly filled basket after losing a graphics context', async ({ page }, info) => {
  test.skip(info.project.name.includes('mobile'), 'The expedition is intended for a classroom desktop.')
  await page.goto((process.env.GEOVR_ATLAS_ENTRY || '/') + '?demo=1')
  await page.getByRole('button', { name: '进入山谷' }).click()
  await tap(page, 'envelope')
  await expect(app(page)).toHaveAttribute('data-beat', 'notch-bearing')
  await holdFrame(page, chapterBeats['1']![0]!)
  await expect(app(page)).toHaveAttribute('data-beat', 'basket-samples')
  await tap(page, 'walnut')
  const progress = page.locator('.trail-counter')
  await expect(progress).toHaveAttribute('aria-label', '收集进度 1 / 3')
  const original = (await canvas(page).elementHandle())!
  const lost = await original.evaluate(node => {
    const gl = (node as HTMLCanvasElement).getContext('webgl2')
    const extension = gl?.getExtension('WEBGL_lose_context')
    extension?.loseContext()
    return Boolean(extension)
  })
  expect(lost).toBe(true)
  await expect(app(page)).toHaveAttribute('data-ready', 'false')
  await page.getByRole('button', { name: '重新进入三维' }).click()
  await expect(app(page)).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
  expect(await original.evaluate(node => node.isConnected)).toBe(false)
  await expect(app(page)).toHaveAttribute('data-beat', 'basket-samples')
  await expect(progress).toHaveAttribute('aria-label', '收集进度 1 / 3')
  await tap(page, 'tea')
  await tap(page, 'dried-shoot')
  await expect(app(page)).toHaveAttribute('data-beat', 'first-look')
})

test('the normal-motion camera walks towards the props and carries the old print to the next viewpoint', async ({ page }, info) => {
  test.skip(info.project.name.includes('mobile'), 'The expedition is intended for a classroom desktop.')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto((process.env.GEOVR_ATLAS_ENTRY || '/') + '?demo=1')
  await page.getByRole('button', { name: '进入山谷' }).click()
  const before = await targetPoint(page, 'wedge')
  await page.mouse.move(before.x, before.y)
  await page.mouse.wheel(0, -180)
  await expect.poll(async () => {
    const after = await targetPoint(page, 'wedge')
    return Math.hypot(before.x - after.x, before.y - after.y)
  }).toBeGreaterThan(3)
  await tap(page, 'envelope')
  await expect(app(page)).toHaveAttribute('data-beat', 'notch-bearing')
  await page.getByRole('button', { name: /举起旧照/ }).click()
  await expect(page.getByRole('button', { name: /放下旧照/ })).toHaveAttribute('aria-pressed', 'true')
  // Let the guided camera finish its travel before exposing the plate.
  await expect.poll(async () => {
    const a = await targetPoint(page, 'saddle')
    await page.waitForTimeout(100)
    const b = await targetPoint(page, 'saddle')
    return Math.hypot(a.x - b.x, a.y - b.y)
  }).toBeLessThan(.3)
  await holdFrame(page, chapterBeats['1']![0]!)
  await expect(app(page)).toHaveAttribute('data-beat', 'basket-samples')
  await expect(page.getByRole('button', { name: /放下旧照/ })).toHaveAttribute('aria-pressed', 'true')
})
