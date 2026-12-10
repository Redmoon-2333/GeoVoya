import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { Scene } from 'three'
import type { MethodQuestion } from '../src/course/methods'

const course = JSON.parse(readFileSync(new URL('../src/course/identification.json', import.meta.url), 'utf8')) as {
  default_route: string[]
  questions: MethodQuestion[]
}
const entry = (query = '') => (process.env.GEOVR_ATLAS_ENTRY || '/') + '?demo=1&mode=reader' + query
const atlas = (page: Page) => page.locator('.atlas-app')
const lab = (page: Page) => page.locator('.specimen-lab')
const tag = (page: Page, id: string) => lab(page).locator(`[data-specimen-action="${id}"]`)
const task = (page: Page, id: string) => page.locator(`[data-task="${id}"]`)

test.use({
  actionTimeout: 20_000,
  launchOptions: { args: process.env.GEOVR_TEST_GPU === 'native' ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
})
test.beforeEach(async ({ page }, info) => {
  test.skip(info.project.name.includes('mobile'), 'These routes use the classroom desktop layout.')
  await page.setViewportSize({ width: 1366, height: 768 })
})

async function withoutWebGL(page: Page) {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type, ...args) {
      if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null
      return Reflect.apply(original, this, [type, ...args])
    } as typeof original
  })
}

async function inspect(page: Page, code: string) {
  await expect(atlas(page)).toHaveAttribute('data-stop', code)
  await page.locator('.atlas-inspect').click()
  await expect(page.locator('.atlas-desk')).toBeVisible()
}
async function nextStop(page: Page, code: string) {
  await page.locator('.field-next button').click()
  await inspect(page, code)
}
async function backToTool(page: Page) { await page.getByRole('button', { name: '返回现场工具' }).click() }

async function identify(page: Page) {
  await expect(lab(page)).toHaveAttribute('data-question', 'L1')
  await tag(page, 'option:B').click()
  await tag(page, 'check').click()
  await expect(lab(page).getByRole('status')).toContainText('再观察')
  await expect(tag(page, 'advance')).toHaveCount(0)
  await tag(page, 'help').click()
  await expect(page.getByRole('region', { name: '鉴定参考' })).toBeVisible()
  await tag(page, 'help').click()
  for (const id of course.default_route) {
    const q = course.questions.find(question => question.question_id === id)!
    await expect(lab(page)).toHaveAttribute('data-question', id)
    await expect(page.locator('.sl-photo img')).toBeVisible()
    if (Array.isArray(q.answer_keys)) {
      for (const key of q.answer_keys) await tag(page, 'option:' + key).click()
    } else {
      for (const [slot, value] of Object.entries(q.answer_keys)) {
        await tag(page, 'source:' + value).click()
        await tag(page, 'slot:' + slot).click()
      }
    }
    await tag(page, 'check').click()
    await expect(tag(page, 'advance')).toBeEnabled()
    await tag(page, 'advance').click()
  }
}

test('investigate thirteen sites and deliver the student’s own evidence-backed letter', async ({ page }) => {
  test.setTimeout(300_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(entry(), { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: /循荫入山/ })).toBeVisible()
  await page.getByRole('button', { name: '展开山图' }).click()
  await expect(atlas(page)).toHaveAttribute('data-webgl', 'true', { timeout: 60_000 })
  const originalWorld = await page.locator('.atlas-canvas').elementHandle()
  await page.locator('.atlas-pin').click()
  await expect(page.locator('.field-letter')).toContainText('旧相册')
  await nextStop(page, '01')
  await page.locator('#atlas-pan').press('End')
  await expect(page.locator('#atlas-pan')).toHaveValue('100')
  await nextStop(page, '02')
  await page.locator('.field-basket button').nth(1).click()
  await expect(page.locator('.field-basket button').nth(1)).toHaveAttribute('aria-pressed', 'true')
  await nextStop(page, '03')
  await identify(page)
  await inspect(page, '04')
  await page.locator('.field-postcard').click()
  await expect(page.locator('.field-postcard')).toContainText('2010 年 4 月')
  await nextStop(page, '05')
  await task(page, 'observation').click()
  const fact = '台阶左边能看到倒木，旁边有地表植被。'
  await page.locator('#observation-fact').fill(fact)
  page.once('dialog', dialog => dialog.dismiss())
  await page.getByRole('button', { name: '返回现场工具' }).click()
  await expect(page.locator('#observation-fact')).toHaveValue(fact)
  await page.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('观察记录已保存')
  await backToTool(page)
  await nextStop(page, '05A')
  await page.locator('#atlas-altitude').press('ArrowRight')
  await task(page, 'lesson').click()
  await page.getByLabel('我的带谱笔记').fill('在同一坡面按海拔比较林冠层次。')
  await page.getByRole('button', { name: '保存课程笔记', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('课程笔记已保存')
  await backToTool(page)
  await page.getByRole('button', { name: '翻看全球图鉴' }).click()
  await expect(page.locator('iframe.atlas-frame')).toBeVisible()
  await backToTool(page)
  await nextStop(page, '06')
  await page.getByRole('button', { name: '在坡脚落雨' }).click()
  await page.getByRole('button', { name: /查阅专题/ }).click()
  await expect(page).toHaveURL(/theme=tea/)
  await expect(page.locator('.question-band h2')).toBeVisible()
  await backToTool(page)
  await nextStop(page, '07')
  await page.locator('#atlas-wipe').press('Home')
  await expect(page.locator('#atlas-wipe')).toHaveValue('0')
  await nextStop(page, '08')
  await expect(page.locator('.field-evidence blockquote')).toHaveText(fact)
  await task(page, 'evidence').click()
  await expect(page.locator('#analysis-observed')).toHaveValue(fact)
  await page.locator('#analysis-meaning').fill('可描述该处地表的覆盖情况。')
  await page.locator('#analysis-missing').fill('缺少同一位置复拍的照片。')
  await page.getByRole('button', { name: '保存并加入论证板', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('加入论证板')
  await backToTool(page)
  await nextStop(page, '09')
  await page.locator('#atlas-soil').press('End')
  await expect(page.locator('#atlas-soil')).toHaveValue('100')
  await nextStop(page, '10')
  await page.getByRole('button', { name: '树基', exact: true }).click()
  await expect(page.locator('.transect')).toContainText('基部萌枝')
  await nextStop(page, '11')
  await expect(task(page, 'finish')).toBeDisabled()
  await page.locator('.handover-list').getByRole('button', { name: /成果交流/ }).click()
  const title = '留给下一组的杉林取景线索'
  const reflection = '下次沿台阶找到倒木，在同一季节复拍。'
  await page.locator('#outcome-title').fill(title)
  await page.locator('#outcome-summary').fill('先以倒木为参照，再比较林冠的光照。')
  await page.locator('#outcome-content').fill('这一处的地表覆盖可见，跨时间的变化还需同位置复查。')
  await expect(page.locator('.evidence-choice input').first()).toBeChecked()
  await page.getByRole('button', { name: '保存并归档', exact: true }).click()
  await expect(page.locator('.revision-row')).toHaveCount(1)
  await backToTool(page)
  await expect(task(page, 'finish')).toBeDisabled()
  await page.locator('.handover-list').getByRole('button', { name: /学习反馈/ }).click()
  await page.locator('#reflection-text').fill(reflection)
  await page.getByRole('button', { name: '保存反思', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('已保存')
  await backToTool(page)
  await task(page, 'finish').click()
  await expect(page.getByRole('heading', { name: '山中有回信' })).toBeVisible()
  await expect(page.locator('.atlas-return h2')).toHaveText(title)
  await expect(page.locator('.atlas-return blockquote')).toHaveText(reflection)
  expect(await originalWorld!.evaluate(node => node.isConnected)).toBe(true)
  await page.reload()
  await expect(page.locator('.atlas-return h2')).toHaveText(title)
  await page.getByRole('button', { name: '翻看调查记录' }).click()
  await expect(page.getByRole('dialog')).toContainText('已完成 5 / 5')
  expect(errors).toEqual([])
})

test('legacy question links, unfinished pairings and return to the cover survive reload', async ({ page }) => {
  await withoutWebGL(page)
  await page.goto(entry('&stop=03&question=L3'))
  await expect(lab(page)).toHaveAttribute('data-question', 'L1')
  for (const id of ['L1', 'L2']) {
    await expect(lab(page)).toHaveAttribute('data-question', id)
    await tag(page, 'option:A').click()
    await tag(page, 'check').click()
    await tag(page, 'advance').click()
  }
  await tag(page, 'source:W-LS-CONE-01').click()
  await tag(page, 'slot:cone').click()
  await page.reload()
  await expect(lab(page)).toHaveAttribute('data-question', 'L3')
  await expect(tag(page, 'slot:cone')).toHaveAttribute('data-filled', 'true')
  await page.getByRole('button', { name: '收起调查工具' }).click()
  await page.getByRole('button', { name: '返回山行封面' }).click()
  await page.getByRole('button', { name: '接续上次调查' }).click()
  await expect(atlas(page)).toHaveAttribute('data-stop', '03')
  await page.goto(entry('&stop=11&end=1'))
  await expect(page.locator('.atlas-return')).toHaveCount(0)
  await inspect(page, '11')
  await expect(task(page, 'finish')).toBeDisabled()
  await expect(atlas(page)).toHaveAttribute('data-webgl', 'false')
})

type CameraTrace = { sceneIDs: string[]; positions: string[] }
type ObservedWindow = Window & { __THREE_DEVTOOLS__?: EventTarget; atlasTrace?: CameraTrace }

test('a graphics context loss preserves a judgement on the open specimen desk', async ({ page }) => {
  await page.goto(entry('&stop=03&inspect=1'))
  await expect(atlas(page)).toHaveAttribute('data-webgl', 'true', { timeout: 60_000 })
  await tag(page, 'option:A').click()
  const lost = await page.locator('canvas.atlas-canvas').evaluate(canvas => {
    const gl = (canvas as HTMLCanvasElement).getContext('webgl2')
    const extension = gl?.getExtension('WEBGL_lose_context')
    extension?.loseContext()
    return !!extension
  })
  test.skip(!lost, 'This driver does not expose the simulated context loss extension.')
  await expect(atlas(page)).toHaveAttribute('data-webgl', 'false')
  await expect(tag(page, 'option:A')).toHaveAttribute('aria-pressed', 'true')
  await tag(page, 'check').click()
  await tag(page, 'advance').click()
  await expect(lab(page)).toHaveAttribute('data-question', 'L2')
})

test('camera movement and mesh picking use one live landscape', async ({ page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    const browser = window as ObservedWindow
    const trace: CameraTrace = { sceneIDs: [], positions: [] }
    browser.atlasTrace = trace
    const events = new EventTarget()
    browser.__THREE_DEVTOOLS__ = events
    events.addEventListener('observe', event => {
      const scene = (event as CustomEvent<Scene>).detail
      if (!scene.isScene) return
      scene.onAfterRender = (renderer, _, camera) => {
        if (!renderer.domElement.classList.contains('atlas-canvas')) return
        if (!trace.sceneIDs.includes(scene.uuid)) trace.sceneIDs.push(scene.uuid)
        const position = camera.position.toArray().map(value => value.toFixed(2)).join(',')
        if (trace.positions.at(-1) !== position) trace.positions.push(position)
      }
    })
  })
  await page.goto(entry('&stop=00'))
  await expect(atlas(page)).toHaveAttribute('data-webgl', 'true', { timeout: 60_000 })
  await page.getByRole('button', { name: '全图', exact: true }).click()
  const map = page.getByRole('dialog')
  await expect(map.locator('.atlas-stop-list button')).toHaveCount(13)
  await map.getByRole('button', { name: /古道巡护路线/ }).click()
  await expect(atlas(page)).toHaveAttribute('data-stop', '03')
  await expect.poll(() => page.evaluate(() => (window as ObservedWindow).atlasTrace?.positions.length ?? 0)).toBeGreaterThan(3)
  // The pin projects the top of the landmark. Click the actual mesh beneath
  // it, using ordinary pointer movement and the game's hover affordance.
  await expect(async () => {
    const canvas = page.locator('.atlas-canvas')
    const point = await page.locator('.atlas-pin').evaluate(pin => {
      const bounds = pin.parentElement!.getBoundingClientRect()
      return { x: bounds.left + parseFloat(pin.style.left), y: bounds.top + parseFloat(pin.style.top) }
    })
    for (const offset of [30, 48, 65, 84, 105, 130, 158]) {
      const spot = { x: point.x, y: point.y + offset }
      if (await page.evaluate(p => document.elementFromPoint(p.x, p.y)?.classList.contains('atlas-canvas'), spot)) {
        await page.mouse.move(spot.x, spot.y)
        if (await canvas.evaluate(node => node.style.cursor === 'pointer')) {
          await page.mouse.click(spot.x, spot.y)
          await expect(lab(page)).toBeVisible()
          return
        }
      }
    }
    throw new Error('No unobstructed, pickable tree under the specimen marker')
  }).toPass({ timeout: 15_000 })
  expect(await page.evaluate(() => (window as ObservedWindow).atlasTrace?.sceneIDs.length)).toBe(1)
})
