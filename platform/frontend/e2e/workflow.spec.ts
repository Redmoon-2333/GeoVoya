import { test, expect, type Page } from './student'
import { readFile } from 'node:fs/promises'

async function navigate(page: Page, title: string) {
  // 手机展开导航后，顶部工具栏会暂时停用。
  const tool = page.locator('.sidebar-tools').getByRole('link', { name: title, exact: true })
  if (await tool.isVisible()) {
    await tool.click()
    return
  }
  const menu = page.getByRole('button', { name: '打开研学导航', exact: true })
  if (await menu.isVisible()) await menu.click()
  await page.locator('.journey-nav').getByRole('link', { name: new RegExp(title) }).click()
}

test('课程资料库按需下载素材清单，阅读页不逐张显示署名', async ({ page }) => {
  await page.goto('/?study=library#activity-tools')
  await expect(page.locator('.library-toolbar')).toBeVisible()
  await expect(page.locator('.knowledge-source')).toHaveCount(0)
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载素材清单' }).click()
  const file = await pending
  expect(file.suggestedFilename()).toBe('GeoVoya-课程素材清单.txt')
  const content = await readFile(await file.path(), 'utf8')
  for (const name of ['Σ64', 'S. Rae', 'Merlin', 'Yxh1433', 'iNaturalist', '植物智', 'creativecommons.org/licenses/by/4.0']) {
    expect(content).toContain(name)
  }
  expect(content).not.toMatch(/\b[a-z]:[\\/]|undefined|CAM_001\b|普通照片-ziyao/i)
})

test('observation to archived outcome persists with real feedback and exports', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/explore?node=sample-01')
  await expect(page.locator('#observation-fact')).toBeVisible()
  await page.locator('#observation-fact').fill('测试记录：照片中可见倒木与地表植物。')
  await page.locator('#observation-evidence').fill('测试依据：画面中部和地表。')
  await page.locator('#observation-question').fill('需要同一采集点的长期比较。')
  await page.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('观察记录已保存')
  await expect(page.locator('.journey-nav')).toContainText('空间探索进行中')
  await page.reload()
  await expect(page.locator('#observation-fact')).toHaveValue('测试记录：照片中可见倒木与地表植物。')
  await page.getByRole('button', { name: '收藏这份资料', exact: true }).click()
  await expect(page.getByRole('button', { name: '已收藏', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: '放大照片', exact: true }).click()
  await expect(page.locator('.photo-dialog')).toBeVisible()
  await expect(page.locator('.photo-dialog img')).toHaveJSProperty('complete', true)
  expect(await page.locator('.photo-dialog img').evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await page.getByRole('button', { name: '关闭放大照片', exact: true }).click()
  await expect(page.locator('.photo-dialog')).not.toBeVisible()
  await expect(page.locator('.source-details')).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText('团队提供 · ziyao')
  await page.getByRole('button', { name: '并排对比照片', exact: true }).click()
  await expect(page.locator('.photo-viewer figure')).toHaveCount(2)
  await page.getByLabel('选择对比照片').selectOption('photo-canopy')
  await expect(page.locator('.photo-viewer figure').nth(1).locator('img')).toHaveAttribute('alt', '仰视林冠')
  await page.getByRole('button', { name: '用这份资料分析问题', exact: true }).click()
  await expect(page).toHaveURL(/\/inquiry\?.*tab=workbench.*resource=/)
  await expect(page.locator('#analysis-observed')).toBeVisible()
  await navigate(page, '科考档案馆')
  await expect(page.locator('.sidebar-tools a[aria-current="page"]')).toHaveCount(1)
  await expect(page.locator('.sidebar-tools a[aria-current="page"]')).toHaveAccessibleName('科考档案馆')
  await expect(page.locator('.resource-card')).toContainText('等待分析')
  await navigate(page, '专题探究')
  await expect(page).toHaveURL(/\/inquiry\?.*tab=workbench/)
  await expect(page.getByRole('tab', { name: '证据工作台', exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.journey-nav a.active')).toHaveCount(1)
  await expect(page.locator('.journey-nav a.active')).toContainText('专题探究')
  await page.locator('#analysis-observed').fill('测试事实：画面可见倒木与地表植物。')
  await page.locator('#analysis-meaning').fill('测试分析：可用于描述此画面的地表覆盖。')
  await page.locator('#analysis-missing').fill('测试局限：缺少同点位的时间序列。')
  await page.locator('#analysis-role').selectOption('background')
  await page.locator('#analysis-scope').fill('仅适用于当前照片')
  await page.getByRole('button', { name: '保存并加入论证板', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('加入论证板')
  await page.getByRole('tab', { name: /研究论证板/ }).click()
  await expect(page).toHaveURL(/\/inquiry\?.*tab=board/)
  await expect(page.getByRole('tab', { name: /研究论证板/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.journey-nav a.active')).toHaveCount(1)
  await expect(page.locator('.journey-nav a.active')).toContainText('专题探究')
  await page.goto('/archive?tab=board')
  await expect(page).toHaveURL(/\/inquiry\?.*tab=board/)
  await expect(page.getByRole('tab', { name: /研究论证板/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.argument-item')).toHaveCount(1)
  await expect(page.locator('.argument-details')).toContainText('缺少同点位的时间序列')
  await navigate(page, '成果交流')
  await page.locator('#outcome-title').fill('测试成果：林下观察与证据')
  await page.locator('#outcome-summary').fill('测试观点：先描述现象，再检验解释。')
  await page.locator('#outcome-content').fill('测试正文：照片用于描述可见现象，成因和长期变化需要进一步调查。')
  await page.locator('.evidence-choice input').check()
  await page.getByRole('button', { name: '保存草稿', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('成果草稿已保存')
  await page.getByRole('button', { name: '保存并归档', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('个人成果已归档')
  await expect(page.locator('.revision-row')).toHaveCount(2)
  await page.locator('.revision-row').last().locator('summary').click()
  await expect(page.locator('.revision-row').last()).toContainText('测试正文')
  await page.locator('input[type=file]').setInputFiles({ name: 'research-notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Local attachment test') })
  await expect(page.locator('.attachment-row')).toContainText('research-notes.txt')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('link', { name: '导出已保存版本', exact: true }).click()
  const download = await downloadPromise
  const exported = await readFile((await download.path())!, 'utf8')
  expect(exported).toContain('测试成果：林下观察与证据')
  expect(exported).toContain('测试事实：画面可见倒木与地表植物。')
  expect(exported).toContain('普通照片-ziyao / IMG_20260820_111143.jpg')
  await navigate(page, '学习反馈')
  await expect(page.locator('.feedback-summary')).toContainText('个基础任务')
  await page.locator('#reflection-text').fill('测试反思：我的解释需要时间序列和对照。')
  await page.getByRole('button', { name: '保存反思', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('学习反思已保存')
  await page.reload()
  await expect(page.locator('#reflection-text')).toHaveValue('测试反思：我的解释需要时间序列和对照。')
  const reportPromise = page.waitForEvent('download')
  await page.getByRole('link', { name: '导出过程记录', exact: true }).click()
  const report = await reportPromise
  expect(await readFile((await report.path())!, 'utf8')).toContain('测试反思：我的解释需要时间序列和对照。')
  expect(errors).toEqual([])
})

test('spatial teaching diagrams stay labelled and the guide reports a missing AI configuration', async ({ page }) => {
  await page.goto('/explore')
  await expect(page.locator('.photo-viewer img')).toBeVisible()
  await expect(page.locator('.guide-panel')).toHaveCount(0)
  await page.getByRole('button', { name: /打开小目导学/ }).click()
  await expect(page.locator('.guide-service-bar')).toContainText('AI 未连接')
  const reply = page.waitForResponse(r => r.url().endsWith('/api/v1/guide/ask') && r.request().method() === 'POST')
  await page.getByRole('button', { name: '什么是植被垂直地带性？', exact: true }).click()
  expect((await reply).status()).toBe(503)
  await expect(page.locator('.guide-panel [role="alert"]')).toContainText('小目暂时无法回答')
  await expect(page.locator('.guide-answer-mode')).toHaveCount(0)
  await page.getByRole('button', { name: '收起小目', exact: true }).click()
  await page.getByRole('tab', { name: '360° 全景', exact: true }).click()
  await expect(page.locator('.panorama-container')).toHaveAttribute('data-loaded', 'true')
  await expect(page.locator('.panorama-hotspot-button')).toHaveCount(3)
  await page.getByRole('button', { name: '林冠观察', exact: true }).click()
  await expect(page.locator('.panorama-hotspot-note')).toContainText('林冠')
  await page.getByRole('tab', { name: /数字沙盘/ }).click()
  await expect(page.locator('.spatial-heading')).toContainText('植被带示意')
  await page.getByRole('tab', { name: /山地剖面/ }).click()
  await expect(page.locator('.mountain-canvas')).toHaveClass(/profile/)
  await navigate(page, '专题探究')
  await page.locator('.topic-picker > summary').click()
  await page.locator('.topic-grid').getByRole('link', { name: /毛竹扩张/ }).click()
  await expect(page.locator('.draft-inquiry')).toContainText('问题链')
  await expect(page.locator('.resource-card')).toHaveCount(0)
  const data = await (await page.request.get('/api/v1/bootstrap')).json()
  for (const node of data.catalog.nodes) {
    expect(node.latitude).toBeNull()
    expect(node.longitude).toBeNull()
    expect(node.altitude_m).toBeNull()
    expect(node.panorama_url).toBeNull()
  }
  expect(data.catalog.capabilities.generative_ai).toBe(false)
})

test('failed save preserves input and unsaved navigation can be cancelled', async ({ page }) => {
  await page.goto('/explore?node=sample-01')
  await page.locator('#observation-fact').fill('测试输入：连接失败后不能丢失。')
  await page.route('**/api/v1/observations/**', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: '测试连接中断，未保存。' }) }))
  await page.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('测试连接中断')
  await expect(page.locator('#observation-fact')).toHaveValue('测试输入：连接失败后不能丢失。')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.locator('.node-strip button').nth(1).click()
  await expect(page.locator('#observation-fact')).toHaveValue('测试输入：连接失败后不能丢失。')
  await expect(page.locator('.photo-toolbar h2')).toHaveText('林下与地表')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('tab', { name: '数字沙盘', exact: true }).click()
  await expect(page.locator('#observation-fact')).toHaveValue('测试输入：连接失败后不能丢失。')
  await page.unroute('**/api/v1/observations/**')
  await page.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('观察记录已保存')
  await page.reload()
  await expect(page.locator('#observation-fact')).toHaveValue('测试输入：连接失败后不能丢失。')
})

test('six views render with real images and no horizontal overflow', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const views = [['/', 'overview'], ['/explore', 'explore'], ['/inquiry', 'inquiry'], ['/archive', 'archive'], ['/outcomes', 'outcomes'], ['/feedback', 'feedback']]
  for (const [url, name] of views) {
    await page.goto(url!)
    await expect(page.locator('.main-content h1:visible')).toBeVisible()
    const images = page.locator('.main-content img:visible')
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded()
      await expect(image).toHaveJSProperty('complete', true)
      expect(await image.evaluate((element) => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    }
    await page.evaluate(() => window.scrollTo(0, 0))
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    if (testInfo.project.name === 'mobile') {
      const launcher = await page.getByRole('button', { name: '打开小目导学', exact: true }).boundingBox()
      expect(launcher).toBeTruthy()
      const viewport = page.viewportSize()!
      expect(viewport.width - launcher!.x - launcher!.width).toBeCloseTo(17, 0)
      expect(viewport.height - launcher!.y - launcher!.height).toBeCloseTo(17, 0)
    }
    await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true })
  }
  if (testInfo.project.name === 'mobile') {
    await page.getByRole('button', { name: '打开研学导航', exact: true }).click()
    await expect(page.locator('.study-sidebar')).toHaveClass(/open/)
    await page.locator('.journey-nav').getByRole('link', { name: /空间探索/ }).click()
    await expect(page.locator('.study-sidebar')).not.toHaveClass(/open/)
    await page.getByRole('button', { name: '打开研学导航', exact: true }).click()
    await page.locator('.sidebar-next').click()
    await expect(page.locator('.study-sidebar')).not.toHaveClass(/open/)
  }
  expect(errors).toEqual([])
})

test('a guide reply does not request focus after the page goes into the background', async ({ page }) => {
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/v1/guide/ask', async route => {
    await pending
    await route.fulfill({ json: { answer: '后台回答已到达。', sources: ['课程资料'], mode: 'generative' } })
  })
  await page.goto('/explore')
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await page.getByRole('button', { name: '什么是植被垂直地带性？', exact: true }).click()
  await expect(page.locator('.guide-chat')).toContainText('正在请小目回答…')
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    Object.defineProperty(document, 'hasFocus', { configurable: true, value: () => false })
    const state = window as unknown as { backgroundFocusCalls: number }
    state.backgroundFocusCalls = 0
    const focus = HTMLElement.prototype.focus
    HTMLElement.prototype.focus = function(options) { state.backgroundFocusCalls++; focus.call(this, options) }
  })
  release()
  await expect(page.locator('.guide-chat')).toContainText('后台回答已到达')
  expect(await page.evaluate(() => (window as unknown as { backgroundFocusCalls: number }).backgroundFocusCalls)).toBe(0)
})
