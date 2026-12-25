import { test, expect } from './student'

const forest = 'rgb(22, 62, 50)'
const paper = 'rgb(247, 244, 232)'
const ink = 'rgb(32, 61, 50)'

test('天目山资料的独立路由和研学页都能辨认样点、笔记与冷暖气流', async ({ page }, info) => {
  await page.goto('/geography/tianmu?demo=1&page=CL01')
  const lesson = page.locator('.tianmu-lesson')
  await expect(lesson).toHaveAttribute('aria-busy', 'false')
  await expect(lesson).toHaveCSS('background-color', paper)
  const sample = lesson.locator('.tm-samples [data-alt$="|1500"]')
  await sample.click()
  await expect(lesson.locator('.tm-live-value')).toContainText('9.84')
  await expect(sample).toHaveCSS('background-color', forest)
  await expect(sample).toHaveCSS('color', paper)
  await lesson.evaluate(el => el.scrollIntoView({ block: 'start' }))
  await page.screenshot({ path: info.outputPath('sample.png') })
  await lesson.locator('.tm-page-footer [data-action="note"]').click()
  await expect(lesson.locator('[data-dialog="note"] textarea')).toHaveCSS('color', ink)
  await page.screenshot({ path: info.outputPath('note.png') })
  await page.goto('/?demo=1&study=tianmu&page=CL04#activity-explore')
  await expect(lesson.locator('.tm-weather-label')).toBeVisible()
  const swatches = await lesson.locator('.tm-air-cool, .tm-air-warm')
    .evaluateAll(items => items.map(el => getComputedStyle(el).backgroundColor))
  expect(swatches).toEqual(['rgb(140, 210, 229)', 'rgb(223, 139, 119)'])
  await lesson.locator('.tm-weather-stage').screenshot({ path: info.outputPath('rain.png') })
})

test('星球图鉴保留地图场景，独立入口和内嵌引导都能查看和切换景观', async ({ page }, info) => {
  // 可选在线参考图不可用时，仍能操作本地三维场景和引导。
  await page.route('https://services.arcgis.com/**', route => route.abort())
  for (const standalone of [true, false]) {
    await page.goto(standalone ? '/lessons/vegetation-atlas/index.html' : '/geography/atlas?demo=1')
    const atlas = standalone ? page : page.frameLocator('.atlas-frame')
    await expect(atlas.locator('#guideTitle')).toContainText('从西天目山出发')
    await expect(atlas.locator('#boot')).toHaveClass('hidden')
    await expect(atlas.locator('#stage canvas')).toBeVisible()
    await expect(atlas.locator('#learningGuide .guidePanel')).toHaveCSS('background-color', paper)
    await expect(atlas.locator('#guideToggle')).toHaveCSS('color', ink)
    await expect(atlas.locator('#guideNext')).toHaveCSS('background-color', forest)
    await expect(atlas.locator('#guideBack')).toBeDisabled()
    if (standalone) await page.screenshot({ path: info.outputPath('globe.png') })
    else await page.locator('.atlas-workspace').screenshot({ path: info.outputPath('globe-inline.png') })
    await atlas.locator('#guideToggle').click()
    await expect(atlas.locator('#guideToggle')).toContainText('显示景观')
    await atlas.locator('#guideNext').click()
    await expect(atlas.locator('#guideNumber')).toContainText('02 / 15')
  }
})

test('寒暖录按原顺序翻阅九节，观测值和图表在独立页及嵌入页均可读', async ({ page }, info) => {
  test.setTimeout(90000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/lessons/mountain-weather/index.html?demo=1')
  // 独立课件在首屏初始化，必须使用课件自身的前进链接。
  for (const name of ['intro', 'instrument', 'stations', 'warm', 'day', 'wet', 'cold', 'forest', 'archive']) {
    if (name !== 'intro') await page.locator('main > section:not([hidden]) a[href="#' + name + '"]').click()
    await expect(page.locator('#' + name)).toBeVisible()
    if (name === 'stations') {
      await page.locator('#mount .pin').first().click()
      await page.locator('.station-ledger summary').click()
      await expect(page.locator('#stationInfo')).toHaveCSS('background-color', paper)
      await expect(page.locator('.station-ledger')).toContainText('18.52')
    }
    if (name === 'day') {
      await expect(page.locator('#dayMetric')).toHaveCSS('color-scheme', 'light')
      await expect(page.locator('#dayChart svg')).toBeVisible()
    }
    if (name === 'archive') {
      await page.locator('.archive-scroll').first().click()
      await expect(page.locator('#labChart svg')).toBeVisible()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name).toBe(true)
    if (['intro', 'stations', 'day', 'wet', 'archive'].includes(name)) {
      await page.evaluate(async () => { await document.fonts.ready })
      await page.screenshot({ path: info.outputPath(name + '.png'), fullPage: true })
    }
  }
  await page.goto('/?demo=1#experience-05')
  await page.getByRole('button', { name: '一日寒暑', exact: true }).click()
  const frame = page.frameLocator('.weather-volume iframe')
  await expect(frame.locator('#dayChart svg')).toBeVisible()
  await expect(frame.locator('#dayMetric')).toHaveCSS('color-scheme', 'light')
  await frame.locator('#dayMetric').selectOption({ label: '相对湿度' })
  await expect(frame.locator('#dayChart .legend')).toContainText('相对湿度')
  await page.locator('.weather-volume iframe').screenshot({ path: info.outputPath('day-inline.png') })
})
