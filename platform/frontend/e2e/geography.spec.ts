import { test, expect, studentStorageKey, type Page } from './student'
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { analyzeQuadrat } from '../src/course/quadratAnalysis'
import { checkPlot, horizontalArea, insidePlot } from '../src/course/quadratGeometry'

test('plot boundaries use horizontal metres and include stems on either winding of a valid edge', () => {
  const points = [{ x: 2, z: 2 }, { x: 7, z: 2 }, { x: 7, z: 7 }, { x: 2, z: 7 }]
  for (const loop of [points, [...points].reverse()]) {
    expect(checkPlot(loop)).toBe('')
    expect(horizontalArea(loop)).toBe(25)
    expect(insidePlot({ x: 2, z: 5 }, loop)).toBe(true)
    expect(insidePlot({ x: 1.9, z: 5 }, loop)).toBe(false)
  }
  expect(checkPlot([points[0]!, points[2]!, points[1]!, points[3]!])).toContain('交叉')
  expect(checkPlot([{ x: -3, z: 2 }, ...points.slice(1)])).toContain('林道')
  expect(checkPlot([{ x: 23, z: 2 }, ...points.slice(1)])).toContain('溪沟')
})

test('the Sanliting analysis distinguishes an empty cell, an unidentified tree and missing measurements', () => {
  const grid = analyzeQuadrat.grid().rows
  expect(grid).toHaveLength(16)
  expect(grid.reduce((total, cell) => total + cell.ids.length, 0)).toBe(35)
  expect(grid.find(cell => cell.label === '（4，3）')?.ids).toEqual([])
  const identified = analyzeQuadrat.dominance().rows.flatMap(row => row.ids)
  expect(identified).toHaveLength(34)
  expect(identified).not.toContain(36)
  expect(analyzeQuadrat.layers().rows.flatMap(row => row.ids)).toHaveLength(32)
  expect(analyzeQuadrat.crowns().rows).toHaveLength(33)
})

const lessonPages = JSON.parse(readFileSync(new URL('../src/course/geography-pages.json', import.meta.url), 'utf8')) as { id: string; title: string }[]

test('draw a plot, count stems manually, correct missed records and keep the field note', async ({ page }) => {
  // The fallback uses the same metre coordinates and business rules without requiring a GPU.
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type.includes('webgl') ? null : Reflect.apply(original, this, [type, ...args])
      },
    })
  })
  await page.goto('/geography/quadrat?demo=1&survey=sanliting')
  await expect(page.getByRole('heading', {name:'先认识这一方林地'})).toBeVisible({timeout:30000})
  await page.getByRole('button', {name:'草本层', exact:true}).click()
  await expect(page.locator('.briefing-scale')).toContainText('1 × 1 m')
  await page.getByRole('button', {name:/进入林地，开始划方/}).click()
  const plan = page.locator('.forest-viewport svg')
  await plan.scrollIntoViewIfNeeded()
  for (const [x, z] of [[0.5, 0.5], [3.1, 0.5], [4.8, 4.8], [0.5, 4.8]] as const) {
    const screen = await plan.evaluate((el, point) => {
      const matrix = (el as SVGSVGElement).getScreenCTM()!
      const target = new DOMPoint(point.x, point.z).matrixTransform(matrix)
      return { x: target.x, y: target.y }
    }, { x, z })
    await page.mouse.click(screen.x, screen.y)
  }
  const coords = await page.locator('.vertex-register tbody tr').evaluateAll(rows => rows.map(row => {
    const cells = row.querySelectorAll('td')
    return {x:Number(cells[0]!.textContent), z:Number(cells[1]!.textContent)}
  }))
  await page.getByRole('button', { name: '调整 B 角' }).click()
  await expect(page.getByRole('button', {name:'闭合样方'})).toBeDisabled()
  await page.getByText('坐标落桩 · 精确定位角点', {exact:true}).click()
  await expect(page.getByRole('spinbutton', {name:'Z / m'})).toHaveValue(String(coords[1]!.z))
  await page.getByRole('spinbutton', {name:'X / m'}).fill('4.8')
  await page.getByRole('button', {name:'移动 B 角'}).click()
  coords[1]!.x = 4.8
  await expect(page.locator('.draw-register')).toContainText(horizontalArea(coords).toFixed(1)+' m²')
  await page.getByRole('button', { name: '闭合样方', exact: true }).click()
  const feedback = page.locator('.quad-feedback')
  await page.getByRole('button', { name: '核对本方计数' }).click()
  await expect(feedback).toContainText('还有 4 株')
  await plan.getByRole('button', { name: '调查树木24', exact: true }).click()
  await expect(feedback).toContainText('样绳外')
  for (const id of [1, 2, 3, 4, 4]) {
    await plan.getByRole('button', { name: '调查树木' + id, exact: true }).click()
  }
  await expect(feedback).toContainText('重复点选')
  await expect(page.locator('.draw-register')).toContainText('4 株')
  await page.getByRole('button', { name: '核对本方计数' }).click()
  await page.getByLabel('选址与计数依据').fill('沿同一坡向选地，用树干基部判断边界。')
  await page.getByRole('button', { name: '收录到调查手记', exact: true }).click()
  await page.reload()
  await expect(page.locator('.quad-saved')).toContainText('登记 4 株达标乔木')
  await expect(page.locator('.quad-saved')).toContainText('沿同一坡向选地')
  await page.getByRole('button', { name: '重新划方', exact: true }).click()
  await page.getByRole('button', { name: '确认重新划方' }).click()
  await expect(page.locator('.draw-register')).toContainText('0 / 4')
  await expect(page.locator('.quad-saved')).toContainText('登记 4 株达标乔木')
})

async function openLesson(page: Page, id = 'CL01') {
  await page.goto(`/geography/tianmu?demo=1&page=${id}`)
  await expect(page.locator('.tm-page-heading h2')).toHaveText(lessonPages.find(item => item.id === id)!.title)
  await expect(page.locator('.tianmu-lesson')).toHaveAttribute('aria-busy', 'false')
}

async function openAtlas(page: Page, resumeFreeExploration = true) {
  if (resumeFreeExploration) {
    await page.addInitScript(key => sessionStorage.setItem(key, 'yes'), await studentStorageKey(page, 'earthStudyUnlocked'))
  }
  await page.goto('/geography/atlas?demo=1')
  await expect(page.locator('.atlas-loading')).toHaveCount(0)
  const atlas = page.frameLocator('.atlas-frame')
  await expect(atlas.locator('#boot')).toHaveClass('hidden')
  await expect(atlas.locator('#stage canvas')).toBeVisible()
  if (resumeFreeExploration) {
    await expect(atlas.locator('#replayLearning')).toBeVisible()
    if (await atlas.locator('#closeRef').isVisible()) await atlas.locator('#closeRef').click()
  }
  return atlas
}

async function disableWebGL(page: Page) {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type, options) {
      if (type === 'webgl' || type === 'webgl2') return null
      return Reflect.apply(context, this, [type, options])
    } as typeof context
  })
}

test('all 26 mountain lessons render charts and local media through the course navigation', async ({ page }, info) => {
  test.setTimeout(150000)
  const errors: string[] = [], failed: string[] = [], api: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => { if (response.url().includes('/lessons/') && response.status() >= 400) failed.push(response.url()) })
  page.on('request', request => { if (request.url().includes('/api/v1') && !new URL(request.url()).pathname.startsWith('/api/v1/auth/')) api.push(request.url()) })
  await openLesson(page)
  for (const [index, lesson] of lessonPages.entries()) {
    await expect(page.locator('.tm-page-heading h2')).toHaveText(lesson.title)
    await expect(page).toHaveURL(new RegExp(`page=${lesson.id}`))
    await expect(page.locator('.tm-content')).toContainText('参考文献')
    await expect(page.locator('.tm-content .tm-photo-credit, .tm-content .tm-source-note, .tm-content .tm-site-sources')).toHaveCount(0)
    await expect.poll(() => page.locator('.tianmu-lesson img').evaluateAll(images => images
      .filter(image => (image as HTMLElement).offsetWidth)
      .filter(image => !(image as HTMLImageElement).complete || !(image as HTMLImageElement).naturalWidth)
      .map(image => (image as HTMLImageElement).src))).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), lesson.id).toBe(true)
    if (['CL01', 'SO01', 'VE01'].includes(lesson.id)) {
      await page.locator('.tm-main').screenshot({ path: info.outputPath(`${lesson.id}.png`) })
    }
    if (index < lessonPages.length - 1) await page.locator('.tm-page-footer [data-page]').last().click()
  }
  expect(errors).toEqual([]); expect(failed).toEqual([]); expect(api).toEqual([])
})

test('sample selection, notes, bookmarks and archive links restore the same lesson', async ({ page }) => {
  await openLesson(page)
  await page.locator('.tm-samples [data-alt$="|1500"]').click()
  await expect(page.locator('.tm-sample-info')).toContainText('1500 m')
  await expect(page.locator('.tm-live-value')).toContainText('9.84')
  await page.locator('.tm-page-footer [data-action="save"]').click()
  await page.locator('.tm-page-footer [data-action="note"]').click()
  const editor = page.locator('[data-dialog="note"]')
  await editor.getByLabel('我的观察', { exact: true }).fill('1500 m 样点气温为 9.84 ℃，继续比较同一研究的低海拔样点。')
  await editor.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(editor).not.toBeVisible()
  await page.reload()
  await expect(page.locator('.tm-page-footer [data-action="save"]')).toContainText('已收藏')
  await page.locator('.lesson-continuation').getByRole('link', { name: /回看科考档案/ }).click()
  const records = page.locator('.geography-records')
  await expect(records).toContainText('1500 m 样点气温为 9.84')
  const download = page.waitForEvent('download')
  await records.getByRole('button', { name: /导出探究记录/ }).click()
  const file = await (await download).path()
  expect(await readFile(file!, 'utf8')).toContain('9.84')
  await records.locator('a.note-row').click()
  await expect(page).toHaveURL(/geography\/tianmu.*page=CL01/)
  await page.locator('.tm-page-footer [data-action="note"]').click()
  await expect(editor.getByLabel('我的观察', { exact: true })).toHaveValue(/1500 m 样点气温/)
  await editor.getByRole('button', { name: '取消', exact: true }).click()
  await page.locator('.module-subnav').getByRole('link', { name: '星球植被图鉴', exact: true }).click()
  await expect(page.locator('.atlas-frame')).toBeVisible()
})

test('failed lesson loading can retry and failed note persistence keeps the editor', async ({ page }) => {
  await page.route('**/lessons/tianmu/data.json', route => route.fulfill({ status: 503, body: '' }))
  await page.goto('/geography/tianmu?demo=1')
  await expect(page.getByRole('alert')).toContainText('课程资料暂时打不开')
  await page.unroute('**/lessons/tianmu/data.json')
  await page.getByRole('button', { name: '重新加载课程', exact: true }).click()
  await expect(page.locator('.tm-page-heading h2')).toHaveText('气温')
  await page.locator('.tm-page-footer [data-action="note"]').click()
  const editor = page.locator('[data-dialog="note"]')
  await editor.getByLabel('我的观察', { exact: true }).fill('这条记录保存失败时应留在编辑框。')
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === window.geovoyaRecordKey('geovoya:tianmu-causes-v9')) throw new DOMException('Quota exceeded', 'QuotaExceededError')
      original.call(this, key, value)
    }
  })
  await editor.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(editor).toBeVisible()
  await expect(editor.getByLabel('我的观察', { exact: true })).toHaveValue('这条记录保存失败时应留在编辑框。')
  await expect(page.locator('[data-slot="notice"]')).toContainText('暂未')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem(window.geovoyaRecordKey('geovoya:tianmu-causes-v9'))!).notes.CL01)).toBeUndefined()
})

test('the embedded lesson starts in V11 order and exposes the climate topics and vegetation overview', async ({ page }) => {
  await page.goto('/geography/tianmu?demo=1')
  await expect(page.locator('.tm-page-heading h2')).toHaveText('气温')
  const sections = page.getByRole('navigation', { name: '成因资料栏目' })
  await expect(sections.locator('.tm-section-tab')).toHaveText(['01气候条件', '02土壤差异', '03植被分布', '04成因归纳'])
  const climate = page.getByRole('navigation', { name: '气候条件资料' })
  await expect(climate.getByRole('button')).toHaveText(['气温', '湿度', '降水', '地形雨', '局地环境'])
  for (const [index, topic] of ['湿度', '降水', '地形雨', '局地环境', '气温'].entries()) {
    const id = index === 4 ? 'CL01' : `CL0${index + 2}`
    await climate.getByRole('button', { name: topic, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`page=${id}`))
    await expect(climate.getByRole('button', { name: topic, exact: true })).toHaveAttribute('aria-current', 'true')
  }
  await sections.getByRole('button', { name: /植被分布/ }).click()
  await expect(page).toHaveURL(/page=VE01/)
  await expect(page.locator('.tm-page-heading h2')).toHaveText('植被的垂直变化总览')
  await expect(page.locator('.tm-content .tm-picture-viewer').first()).toBeVisible()
  await expect(page.locator('.tm-reading-tools').getByRole('button')).toHaveText('展开图表')
  await expect(page.locator('.tm-bibliography h3')).toHaveText('参考文献')
  const forestImage = page.locator('.tm-content img[src$="/forest-succession.png"]')
  await expect(forestImage).toHaveCount(0)
  await sections.getByRole('button', { name: /成因归纳/ }).click()
  await page.getByRole('navigation', { name: '成因归纳资料' }).getByRole('button', { name: '森林变化', exact: true }).click()
  await expect(page).toHaveURL(/page=EX02/)
  await expect(page.locator('.tm-figure:has(img[src$="/forest-succession.png"]) + .tm-reading-grid')).toBeAttached()
  await forestImage.scrollIntoViewIfNeeded()
  await expect.poll(() => forestImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1536)
  await expect(page.locator('.tm-reading-tools').getByRole('button')).toHaveText('展开图表')
})

test('the complete directory opens a specific resource and chart focus can restore the mountain', async ({ page }) => {
  await openLesson(page, 'VE03')
  const help = page.getByRole('button', { name: '课程操作指引', exact: true })
  const directory = page.getByRole('button', { name: '完整目录', exact: true })
  const tour = page.locator('.tm-driver-popover')
  await help.click()
  await expect(tour.locator('.driver-popover-title')).toHaveText('1. 选择资料栏目')
  await expect(page.locator('.tm-section-nav')).toHaveClass(/driver-active-element/)
  await tour.getByRole('button', { name: '下一步 →' }).click()
  await expect(tour.locator('.driver-popover-title')).toHaveText('2. 打开具体资料')
  await expect(page.locator('.tm-subnav')).toHaveClass(/driver-active-element/)
  await tour.getByRole('button', { name: '下一步 →' }).click()
  await expect(tour.locator('.driver-popover-title')).toHaveText('3. 操作图表与插图')
  await tour.getByRole('button', { name: '上一步' }).click()
  await page.locator('.tm-subnav').getByRole('button', { name: '垂直带谱', exact: true }).click()
  await expect(tour).toHaveCount(0)
  await expect(page).toHaveURL(/page=VE01/)
  await directory.click()
  const catalog = page.locator('[data-dialog="catalog"]')
  await catalog.getByLabel('搜索主题、图表或来源', { exact: true }).fill('传感器土壤湿度')
  await catalog.getByRole('button', { name: /传感器土壤湿度/ }).click()
  await expect(catalog).not.toBeVisible()
  await expect(page).toHaveURL(/page=SO02/)
  await expect(page.locator('.tm-page-heading h2')).toHaveText(lessonPages.find(item => item.id === 'SO02')!.title)
  await page.getByRole('button', { name: '展开图表', exact: true }).click()
  await expect(page.locator('.tm-aside')).not.toBeVisible()
  await page.getByRole('button', { name: '恢复山体', exact: true }).click()
  await expect(page.locator('.tm-aside')).toBeVisible()
  await page.locator('.tm-section-nav').getByRole('button', { name: /植被分布/ }).click()
  await expect(page).toHaveURL(/page=VE01/)
})

test('the local environment page keeps the full course guide and its separate scene guide', async ({ page }) => {
  await openLesson(page, 'CL05')
  const tour = page.locator('.tm-driver-popover')
  await page.getByRole('button', { name: '课程操作指引', exact: true }).click()
  await expect(tour.locator('.driver-popover-title')).toHaveText('1. 选择资料栏目')
  await expect(page.locator('.tm-section-nav')).toHaveClass(/driver-active-element/)
  await tour.getByRole('button', { name: '下一步 →' }).click()
  await expect(tour.locator('.driver-popover-title')).toHaveText('2. 打开具体资料')
  await expect(page.locator('.tm-subnav')).toHaveClass(/driver-active-element/)
  await tour.getByRole('button', { name: '下一步 →' }).click()
  await expect(page.locator('.tm-local-controls')).toHaveClass(/driver-active-element/)
  await page.keyboard.press('Escape')
  await expect(tour).toHaveCount(0)
  await page.getByRole('button', { name: '场景操作指引', exact: true }).click()
  await expect(page.getByRole('region', { name: '局地环境操作引导' })).toContainText('第一步：选择观察场景')
})

test('mountain diagrams and mobile controls fit at narrow and tablet widths', async ({ page }, info) => {
  const widths = info.project.name.startsWith('mobile') ? [390, 320] : [1440, 768]
  for (const width of widths) {
    await page.setViewportSize({ width, height: 1000 })
    for (const id of ['CL01', 'CL04', 'CL05', 'SO01', 'VE01', 'SY01']) {
      await openLesson(page, id)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} ${id}`).toBe(true)
      if (id === 'CL04') {
        await page.locator('[data-lab-mode="tianmu"]').click()
        await expect(page.locator('[data-lab-condition]')).toContainText('夏季低层西南气流')
        await page.locator('[data-lab-phase="3"]').click()
        await expect(page.locator('[data-lab-counter]')).toContainText('4 / 5')
      }
      if (id === 'VE01') {
        const viewer = page.locator('.tm-content [data-viewer]').first()
        const before = await viewer.locator('.tm-picture-plane').getAttribute('style')
        await viewer.getByRole('button', { name: '向右旋转', exact: true }).click()
        expect(await viewer.locator('.tm-picture-plane').getAttribute('style')).not.toBe(before)
      }
      await page.evaluate(() => scrollTo(0, 0))
      await page.screenshot({ path: info.outputPath(`${width}-${id}.png`), fullPage: true })
    }
  }
})

test('atlas guides learners through the 15 steps before unlocking free exploration', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await disableWebGL(page)
  await page.route('https://services.arcgis.com/**', route => route.abort())
  const atlas = await openAtlas(page, false)
  const next = atlas.locator('#guideNext')
  const choices = atlas.locator('.guideOption')
  const answers = [1, 1, 0, 1]
  await expect(atlas.locator('#guideTitle')).toHaveText('从西天目山出发')
  await expect(atlas.locator('#toggleGrid')).not.toBeVisible()
  for (let step = 1; step <= 15; step++) {
    await expect(atlas.locator('#guideNumber')).toContainText(`${String(step).padStart(2, '0')} / 15`)
    if (await choices.count()) {
      await expect(next).toBeDisabled()
      await choices.nth(answers.shift()!).click()
      await expect(next).toBeEnabled()
    }
    await next.click()
  }
  expect(answers).toHaveLength(0)
  const dock = atlas.locator('.dock')
  await expect(atlas.locator('#tourCount')).toHaveText('01 / 06')
  await expect(dock).toHaveClass(/tourFocus/)
  const highlightedDock = await dock.evaluate(element => element.getBoundingClientRect().toJSON())
  await atlas.locator('#tourSkip').click()
  await expect(dock).not.toHaveClass(/tourFocus/)
  expect(await dock.evaluate(element => element.getBoundingClientRect().toJSON())).toEqual(highlightedDock)
  await atlas.locator('#knowledgeOpen').click()
  await expect(atlas.locator('#knowledgeDialog')).toBeVisible()
  await atlas.locator('#kbClose').click()
  await atlas.locator('#referenceBtn').click()
  await expect(atlas.locator('#ecoState')).toHaveText('地图加载失败，请检查网络后点击“重新读取”。')
  await atlas.locator('#ecoExpand').click()
  await expect(atlas.locator('#mapLightbox')).toBeVisible()
  await expect(atlas.locator('#ecoFullLegendSlot #ecoLegend button')).toHaveCount(14)
  await atlas.locator('#mapLightClose').click()
  await expect(atlas.locator('#mapLightbox')).toBeHidden()
  await atlas.locator('#referenceBtn').click()
  await atlas.locator('#replayLearning').click()
  await expect(atlas.locator('#guideTitle')).toHaveText('从西天目山出发')
  await expect(atlas.locator('#guideToggle')).toBeVisible()
  expect(errors).toEqual([])
})

test('atlas paints a textured globe, responds to drag, modes and biome selection', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const atlas = await openAtlas(page)
  const canvas = atlas.locator('#stage canvas')
  await expect.poll(async () => {
    const image = await canvas.screenshot()
    const { channels } = await sharp(image).resize(100, 100).stats()
    return Math.max(...channels.slice(0, 3).map(channel => channel.stdev))
  }).toBeGreaterThan(25)
  const initial = await canvas.screenshot()
  const box = (await canvas.boundingBox())!
  await page.mouse.move(box.x + box.width * .35, box.y + box.height * .47)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * .35 + 90, box.y + box.height * .47 + 30, { steps: 10 })
  await page.mouse.up()
  expect((await canvas.screenshot()).equals(initial)).toBe(false)
  await atlas.locator('[data-mode="lat"]').click()
  await expect(atlas.locator('#routeControls')).toBeVisible()
  await expect(atlas.locator('#probe')).not.toBeVisible()
  await atlas.locator('#tripAfrica').click()
  await expect(atlas.locator('#stepTitle')).toContainText('刚果盆地')
  await atlas.locator('[data-mode="temp"]').click()
  await expect(atlas.locator('#legend')).toBeVisible()
  await expect(atlas.locator('#legend')).toContainText('教学示意')
  if (await atlas.locator('#biomeMenu').isVisible()) await atlas.locator('#biomeMenu').click()
  await atlas.locator('[data-biome="taiga"]').click()
  await expect(atlas.locator('[data-biome="taiga"]')).toHaveClass(/active/)
  if (info.project.name.startsWith('mobile')) await expect(atlas.locator('.side')).not.toBeVisible()
  await atlas.locator('[data-mode="nature"]').click()
  await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); scrollTo(0, 0) })
  await page.screenshot({ path: info.outputPath('atlas.png'), fullPage: true })
  await page.setViewportSize({ width: info.project.name.startsWith('mobile') ? 320 : 768, height: 1000 })
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await canvas.screenshot({ path: info.outputPath('atlas-narrow.png') })
  await page.evaluate(() => { (document.activeElement as HTMLElement)?.blur(); scrollTo(0, 0) })
  await page.screenshot({ path: info.outputPath('atlas-narrow-page.png'), fullPage: true })
  if (!info.project.name.startsWith('mobile')) {
    await page.getByRole('button', { name: '全屏查看图鉴', exact: true }).click()
    await expect(page.locator('.atlas-workspace')).toHaveJSProperty('offsetWidth', 768)
    await page.getByRole('button', { name: '退出图鉴全屏', exact: true }).click()
    await expect(page.locator('.atlas-workspace:fullscreen')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})

test('atlas remains interactive without WebGL or optional online references', async ({ page }, info) => {
  await disableWebGL(page)
  await page.route(/^https:\/\//, route => route.abort())
  const atlas = await openAtlas(page)
  await expect(atlas.locator('#errorBar')).toContainText('二维纹理球面')
  await atlas.locator('#toggleGrid').click()
  await expect(atlas.locator('#toggleGrid')).toHaveClass(/active/)
  await atlas.locator('[data-mode="rain"]').click()
  await expect(atlas.locator('#legend')).toBeVisible()
  expect((await atlas.locator('#stage canvas').screenshot()).length).toBeGreaterThan(5000)
  await page.screenshot({ path: info.outputPath('atlas-fallback.png'), fullPage: true })
})

test('switching lessons repeatedly releases the previous renderer and preserves records', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await openLesson(page, 'SO01')
  for (let index = 0; index < 3; index++) {
    await page.locator('.module-subnav').getByRole('link', { name: '星球植被图鉴', exact: true }).click()
    await expect(page.locator('.atlas-loading')).toHaveCount(0)
    await expect(page.locator('[data-tianmu-root]')).toHaveCount(0)
    await page.locator('.module-subnav').getByRole('link', { name: '垂直地带性', exact: true }).click()
    await expect(page.locator('.tm-page-heading h2')).toBeVisible()
    await expect(page.locator('.atlas-frame')).toHaveCount(0)
    await expect(page.locator('[data-tianmu-root]')).toHaveCount(1)
  }
  expect(errors).toEqual([])
})
