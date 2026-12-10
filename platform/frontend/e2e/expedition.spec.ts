import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { observeExpedition, clickExpeditionTag } from './expeditionPointer'
import type { MethodQuestion } from '../src/course/methods'

const methods = JSON.parse(readFileSync(new URL('../src/course/identification.json', import.meta.url), 'utf8')) as {
  default_route: string[]
  questions: MethodQuestion[]
}

test.use({ launchOptions: { args: process.env.GEOVR_TEST_GPU === 'native' ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

const scene = (page: Page) => page.locator('.expedition')
const action = (page: Page, id: string) => page.locator(`[data-expedition-action="${id}"]`)

async function controls(page: Page) {
  const toggle = page.getByRole('button', { name: '辅助读题', exact: true })
  if (await toggle.isVisible()) await toggle.click()
}

async function moveByMap(page: Page, name: string) {
  await page.getByRole('button', { name: '路线与手记' }).click()
  await page.getByRole('button', { name, exact: true }).click()
}

test('the expedition shares the original scoring, records and ending gates', async ({ page }, info) => {
  test.setTimeout(300000)
  await page.emulateMedia({ reducedMotion: info.project.name.includes('desktop') && process.env.GEOVR_TEST_GPU === 'native' ? 'no-preference' : 'reduce' })
  if (info.project.name.includes('mobile')) {
    await page.addInitScript(() => {
      const context = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type, options) {
        if (type === 'webgl' || type === 'webgl2') return null
        return Reflect.apply(context, this, [type, options])
      } as typeof context
    })
  } else {
    await page.setViewportSize({ width: 1366, height: 768 })
    await observeExpedition(page)
  }
  const desktop = !info.project.name.includes('mobile')
  const useTag = (id: string) => desktop ? clickExpeditionTag(page, id) : action(page, id).click()
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/?demo=1')
  await expect(scene(page)).toHaveAttribute('data-stop', '00')
  await action(page, 'letter').waitFor({ state: 'attached' })
  if (desktop) await expect(scene(page).locator('canvas')).toHaveAttribute('data-viewpoint', '00')
  await useTag('letter')
  for (const code of ['01', '02', '03']) {
    await useTag('next')
    await expect(scene(page)).toHaveAttribute('data-stop', code)
  }
  await useTag('option:B')
  await useTag('check')
  await expect(scene(page).locator('.expedition-object-controls')).toContainText('再观察一下')
  await useTag('help')
  await expect(page.getByRole('dialog', { name: '当前题目的课程资料' })).toBeVisible()
  await page.getByRole('button', { name: '关闭资料' }).click()
  await expect(action(page, 'advance')).toHaveCount(0)
  for (const id of methods.default_route) {
    await expect(scene(page)).toHaveAttribute('data-question', id)
    const question = methods.questions.find(item => item.question_id === id)!
    if (Array.isArray(question.answer_keys)) {
      for (const key of question.answer_keys) await useTag('option:' + key)
    } else {
      for (const [slot, answer] of Object.entries(question.answer_keys)) {
        await useTag('source:' + answer)
        await useTag('slot:' + slot)
      }
    }
    await useTag('check')
    await expect(action(page, 'advance')).toBeEnabled()
    await useTag('advance')
  }
  await expect(scene(page)).toHaveAttribute('data-stop', '04')
  await useTag('feature:1')
  await useTag('next')
  await expect(scene(page)).toHaveAttribute('data-stop', '05')
  const canvas = await scene(page).locator('canvas').elementHandle()
  await useTag('observation')
  await expect(page).toHaveURL(/stop=05.*work=explore/)
  expect(await canvas!.evaluate(node => node.isConnected)).toBe(true)
  await expect(scene(page).locator('[data-desk-kind=observation]')).toBeVisible()
  if (!info.project.name.includes('mobile')) {
    await expect(scene(page).locator('.expedition-sheet-layer .expedition-fieldbook')).toHaveAttribute('data-mounted-station', '05')
  }
  await page.locator('#observation-fact').fill('画面中可见倒木与地表植被。')
  page.once('dialog', dialog => dialog.dismiss())
  await page.getByRole('button', { name: '合上手记' }).click({ noWaitAfter: true })
  await expect(page.locator('#observation-fact')).toHaveValue('画面中可见倒木与地表植被。')
  await page.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('观察记录已保存')
  await page.getByRole('button', { name: '合上手记' }).click()
  await expect(scene(page)).toHaveAttribute('data-stop', '05')
  await useTag('next')
  await expect(scene(page)).toHaveAttribute('data-stop', '05A')
  await expect(scene(page).locator('.expedition-field-note')).toContainText('已夹入实景记录')
  await useTag('lesson')
  const editor = page.locator('[data-desk-kind=section]')
  await editor.getByRole('button', { name: '850–1100 m' }).click()
  await expect(editor.getByRole('heading', { name: '常绿—落叶阔叶混交林' })).toBeVisible()
  await editor.getByLabel('我的带谱笔记').fill('比较不同海拔带的环境条件。')
  await editor.getByRole('button', { name: '保存课程笔记', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('课程笔记已保存')
  await page.getByRole('button', { name: '合上手记' }).click()
  if (desktop) {
    await useTag('globe')
    await expect(scene(page).locator('iframe.atlas-frame')).toBeVisible()
    await expect(scene(page).locator('.atlas-loading')).toHaveCount(0, { timeout: 30000 })
    await page.getByRole('button', { name: '合上手记' }).click()
  }
  async function readTopic(id: string) {
    await useTag(id)
    await expect(scene(page).locator('.question-band h2')).toBeVisible()
    await expect(page).toHaveURL(new RegExp('theme=' + id))
    await page.getByRole('button', { name: '合上手记' }).click()
  }
  for (const code of ['06', '07', '08']) {
    await useTag('next')
    await expect(scene(page)).toHaveAttribute('data-stop', code)
    if (code === '06') await readTopic('tea')
  }
  await useTag('inquiry')
  await expect(page).toHaveURL(/work=inquiry.*resource=/)
  await expect(scene(page).locator('[data-desk-kind=evidence]')).toBeVisible()
  await expect(page.locator('#analysis-observed')).toHaveValue('画面中可见倒木与地表植被。')
  await page.locator('#analysis-meaning').fill('可描述局部地表覆盖。')
  await page.locator('#analysis-missing').fill('缺少同取景点复拍记录。')
  await page.getByRole('button', { name: '保存并加入论证板', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('加入论证板')
  await page.getByRole('button', { name: '合上手记' }).click()
  for (const code of ['09', '10', '11']) {
    await useTag('next')
    await expect(scene(page)).toHaveAttribute('data-stop', code)
    if (code === '09') await readTopic('bamboo')
    if (code === '10') await readTopic('relict')
  }
  await useTag('outcomes')
  await expect(scene(page).locator('[data-desk-kind=letter]')).toBeVisible()
  await page.locator('#outcome-title').fill('给下一组的回信')
  await page.locator('#outcome-summary').fill('建议在同一取景点复拍。')
  await page.locator('#outcome-content').fill('目前资料仅能描述可见现象，建议同取景点和同季节复拍。')
  await expect(page.locator('.evidence-choice input').first()).toBeChecked()
  await page.getByRole('button', { name: '保存并归档', exact: true }).click()
  await expect(page.locator('.revision-row')).toHaveCount(1)
  await page.getByRole('button', { name: '合上手记' }).click()
  await action(page, 'bell').waitFor({ state: 'attached' })
  await expect(action(page, 'bell')).toBeDisabled()
  await useTag('feedback')
  await expect(scene(page).locator('[data-desk-kind=reflection]')).toBeVisible()
  await page.locator('#reflection-text').fill('我还缺同一地点、同一季节的照片。')
  await page.getByRole('button', { name: '保存反思', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('已保存')
  await page.getByRole('button', { name: '合上手记' }).click()
  await action(page, 'bell').waitFor({ state: 'attached' })
  await useTag('bell')
  await expect(scene(page).getByRole('heading', { name: '旧荫有回信' })).toBeVisible()
  await expect(scene(page).getByText('「我还缺同一地点、同一季节的照片」')).toBeVisible()
  expect(await canvas!.evaluate(node => node.isConnected)).toBe(true)
  expect(errors).toEqual([])
})

test('the desktop camera walks in both directions inside one loaded woodland', async ({ page }, info) => {
  test.skip(info.project.name.includes('mobile'), 'This framing check uses the desktop layout.')
  test.setTimeout(120000)
  await page.setViewportSize({ width: 1280, height: 880 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const errors: string[] = []
  let woodlandRequests = 0
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (request.url().endsWith('/expedition.glb')) woodlandRequests++ })
  await page.goto('/?demo=1')
  const canvas = scene(page).locator('canvas')
  await expect(canvas).toHaveAttribute('data-world', 'tianmu-woodland')
  await expect(canvas).toHaveAttribute('data-viewpoint', '00')
  const element = await canvas.elementHandle()
  const entrance = await canvas.getAttribute('data-camera')
  const journal = await canvas.evaluateHandle(node => {
    const camera = node as HTMLCanvasElement
    const positions: string[] = []
    const observer = new MutationObserver(() => positions.push(camera.dataset.camera || ''))
    observer.observe(camera, { attributes: true, attributeFilter: ['data-camera'] })
    return { positions, observer }
  })
  await controls(page)
  await action(page, 'letter').click()
  for (const to of ['01', '02', '03']) {
    const count = await journal.evaluate(value => value.positions.length)
    const start = await canvas.getAttribute('data-camera')
    await action(page, 'next').click()
    await expect(scene(page)).toHaveAttribute('data-stop', to)
    await expect(scene(page)).not.toHaveAttribute('data-passage', /.+/)
    const end = await canvas.getAttribute('data-camera')
    const observed = await journal.evaluate((value, skip) => value.positions.slice(skip), count)
    expect(observed.some(position => position && position !== start && position !== end)).toBe(true)
    expect(await element!.evaluate(node => node.isConnected)).toBe(true)
  }
  await moveByMap(page, '雨后接站')
  await expect(canvas).toHaveAttribute('data-viewpoint', '00')
  await expect(canvas).toHaveAttribute('data-camera', entrance!)
  const beforeNavigation = await journal.evaluate(value => value.positions.length)
  await page.locator('.journey-nav').getByRole('link', { name: /空间探索/ }).click()
  await expect(scene(page).locator('.expedition-fieldbook-mounted')).toHaveAttribute('data-mounted-station', '05', { timeout: 20000 })
  const destination = await canvas.getAttribute('data-camera')
  const navigationFrames = await journal.evaluate((value, skip) => value.positions.slice(skip), beforeNavigation)
  expect(navigationFrames.some(position => position && position !== entrance && position !== destination)).toBe(true)
  await journal.evaluate(value => value.observer.disconnect())
  await journal.dispose()
  expect(woodlandRequests).toBe(1)
  expect(errors).toEqual([])
})

test('a failed woodland asset keeps the station and scoring controls usable', async ({ page }, info) => {
  test.skip(info.project.name.includes('mobile'), 'The fallback uses the same asset URL.')
  await page.route('**/expedition.glb', route => route.fulfill({ status: 404 }))
  await page.goto('/?demo=1&stop=03')
  await expect(scene(page)).toHaveAttribute('data-webgl', 'false')
  await expect(scene(page).locator('.expedition-fallback')).toBeVisible()
  await action(page, 'option:A').click()
  await action(page, 'check').click()
  await expect(action(page, 'advance')).toBeEnabled()
})

test('refresh and the entrance let a returning student resume the trail', async ({ page }) => {
  await page.route('**/expedition.glb', route => route.fulfill({ status: 404 }))
  await page.goto('/?demo=1')
  await action(page, 'letter').click()
  await action(page, 'next').click()
  await expect(page).toHaveURL(/stop=01/)
  await action(page, 'next').click()
  await expect(page).toHaveURL(/stop=02/)
  await page.reload()
  await expect(scene(page)).toHaveAttribute('data-stop', '02')
  await page.goto('/?demo=1')
  await expect(action(page, 'next')).toBeEnabled()
  await page.getByRole('button', { name: '继续上次的山行' }).click()
  await expect(scene(page)).toHaveAttribute('data-stop', '02')
})

test('the route map traverses distinct camera poses including the return trail', async ({ page }, info) => {
  test.skip(info.project.name.includes('mobile'), 'All route positions are checked in the desktop game.')
  test.setTimeout(120000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1')
  const canvas = scene(page).locator('canvas')
  await expect(canvas).toHaveAttribute('data-world', 'tianmu-woodland')
  const stops = [
    ['雨后接站', '00'], ['双峰远眺台', '01'], ['山脚货铺', '02'], ['古道巡护路线', '03.0'],
    ['老殿檐下', '04'], ['半山观测台', '05'], ['山体剖面台', '05A'], ['云下茶坡', '06'],
    ['老大树王围栏', '07'], ['活杉巡护台', '08'], ['竹林边界', '09'], ['银杏观测点', '10'], ['回程站', '11'],
  ]
  const poses = new Map<string, number[]>()
  for (const [name, position] of stops) {
    await moveByMap(page, name!)
    await expect(canvas).toHaveAttribute('data-viewpoint', position!)
    const coordinates = (await canvas.getAttribute('data-camera'))!.split(',').map(Number)
    expect(coordinates.every(Number.isFinite)).toBe(true)
    poses.set(position!, coordinates)
  }
  expect(new Set([...poses.values()].map(position => position.join(','))).size).toBe(stops.length)
  expect(Math.abs(poses.get('06')![0] - poses.get('00')![0])).toBeGreaterThan(5)
  expect(Math.hypot(poses.get('11')![0] - poses.get('00')![0], poses.get('11')![2] - poses.get('00')![2])).toBeLessThan(4)
  await controls(page)
  await expect(action(page, 'bell')).toBeDisabled()
})
