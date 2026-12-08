import { expect, test } from '@playwright/test'

const sceneCodes = ['01', '02', '03', '04', '05', '05A', '06', '07', '08', '09', '10', '11']
const taskScenes = [
  { task: 'methods', scene: '03' },
  { task: 'explore', scene: '05A' },
  { task: 'inquiry', scene: '08' },
  { task: 'outcomes', scene: '11' },
  { task: 'feedback', scene: '11' },
]

test('the story follows the prologue, six chapters and finale with the five tasks in their scenes', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/?demo=1')
  await expect(page.locator('.story-prologue h1')).toHaveText('天目·寻境')
  await expect(page.locator('#scene-00 .story-opening')).toContainText('浮云过岭，万木依山。')
  await expect(page.locator('.story-cover')).toHaveJSProperty('complete', true)
  expect(await page.locator('.story-cover').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await page.screenshot({ path: info.outputPath('story-opening.png') })
  if (page.viewportSize()!.width <= 760) {
    await page.getByRole('button', { name: '打开研学导航', exact: true }).click()
    await expect(page.locator('.study-sidebar')).toHaveClass(/open/)
    expect((await page.locator('.study-sidebar').boundingBox())!.height).toBe(page.viewportSize()!.height)
    await page.keyboard.press('Escape')
    await expect(page.locator('.study-sidebar')).not.toHaveClass(/open/)
  }
  await expect(page.locator('.chapter-navigation a')).toHaveCount(8)

  await page.getByRole('link', { name: '开启山林之旅' }).click()
  const map = page.locator('.letter-map')
  await expect(page.locator('.mountain-envelope > summary')).toBeVisible()
  await expect(map).toBeHidden()
  await page.locator('.mountain-envelope > summary').press('Enter')
  await expect(map).toBeVisible()
  await expect(page.locator('.expedition-index li')).toHaveCount(8)
  await expect(page.locator('.expedition-index .story-map-scenes a')).toHaveCount(13)
  await expect(page.locator('.expedition-index .story-map-chapter strong').last()).toHaveText('山水约 · 天目长青')

  await expect(page.locator('article[data-scene]')).toHaveCount(sceneCodes.length)
  expect(await page.locator('article[data-scene]').evaluateAll(items => items.map(item => item.getAttribute('data-scene')))).toEqual(sceneCodes)
  for (const { task, scene } of taskScenes) {
    await page.goto(`/?demo=1#activity-${task}`)
    await expect(page.locator(`#scene-${scene} #chapter-${task} #activity-${task}`)).toBeVisible()
  }
  await page.goto('/?demo=1#experience-02')
  await expect(page.locator('#scene-02 a.story-product', { hasText: '天目青顶' })).toHaveAttribute('href', '#scene-06')
  await expect(page.locator('#scene-02 a.story-product', { hasText: '白果' })).toHaveAttribute('href', '#scene-10')

  for (const code of sceneCodes) {
    await page.goto(`/?demo=1#scene-${code}`)
    const heading = page.locator(`#scene-${code} .story-scene-copy h3`)
    await heading.scrollIntoViewIfNeeded()
    await expect(heading).toBeInViewport()
    await expect(page.locator('article[data-scene]:visible')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (['02', '05A', '07'].includes(code)) await page.screenshot({ path: info.outputPath(`story-scene-${code}.png`) })
  }
  await page.goto('/?demo=1#scene-07')
  await expect(page.locator('.mountain-book')).toHaveCSS('--folio-art', /dashuwang-2010.webp/)
  expect(errors).toEqual([])
})

test('reduced motion, a deep chapter link and returning from a learning task preserve access', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1#chapter-inquiry')
  const section = page.locator('#chapter-inquiry')
  await expect(section.locator('.story-chapter-copy h2')).toBeInViewport()
  await expect(page.locator('.story-journey')).toHaveClass(/story-still/)
  await expect(page.locator('.story-motion-toggle')).toBeDisabled()
  await expect(page.locator('.folio-unroll')).toHaveCount(0)
  await page.locator('.folio-steps a[rel=next]').focus()
  await page.keyboard.press('Enter')
  expect(new URL(page.url()).pathname).toBe('/')
  await expect(section.locator('.page-heading h3')).toContainText('专题探究')
  await page.goBack()
  await expect(page.locator('#chapter-inquiry .story-chapter-copy h2')).toBeInViewport()
})

test('scroll motion can be switched off and the choice is kept', async ({ page }) => {
  await page.goto('/?demo=1')
  await page.getByRole('link',{name:'开启山林之旅'}).click()
  const toggle = page.locator('.story-motion-toggle')
  await expect(page.locator('.story-journey')).not.toHaveClass(/story-still/)
  await toggle.scrollIntoViewIfNeeded()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.story-journey')).toHaveClass(/story-still/)
  await page.reload()
  await expect(page.locator('.story-journey')).toHaveClass(/story-still/)
  await expect(page.locator('.folio-unroll')).toHaveCount(0)
})

test('topic scenes open their inquiry topic inside the story', async ({ page }) => {
  await page.goto('/?demo=1#experience-06')
  const scene = page.locator('#scene-06')
  await scene.getByText('云雾茶适生条件报告', { exact: true }).click()
  await scene.getByLabel('我的判断和证据').fill('湿润缓坡的排水条件更适合茶树')
  await scene.getByRole('button', { name: '收录专题草记' }).click()
  await page.goto('/?demo=1#experience-11')
  await expect(page.locator('#scene-11')).toContainText('湿润缓坡的排水条件更适合茶树')
})

test('geography handoff assets and the mountain weather lesson work from scene 05', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1#scene-05')

  await expect(page.locator('#scene-05 .scene-cover')).toBeVisible()
  const logo = page.getByRole('link', { name: '天目寻境，课程入口' }).locator('img')
  const expectedLogo = page.viewportSize()!.width >= 1231 ? 'geovoya-wordmark.png' : 'geovoya-mark.png'
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.currentSrc)).toContain(expectedLogo)
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)

  for (const code of ['03', '08']) {
    await page.goto(`/?demo=1#experience-${code}`)
    await page.locator(`#scene-${code} .scene-references > summary`).click()
    const image = page.locator(`#scene-${code} .story-scene-thumb img`)
    await image.scrollIntoViewIfNeeded()
    await expect(image).toBeVisible()
    await expect.poll(() => image.evaluate((item: HTMLImageElement) => item.naturalWidth)).toBeGreaterThan(0)
  }

  await page.goto('/?demo=1#story-ch3')
  await page.locator('.folio-steps a[rel=next]').click()
  const scene = page.locator('#scene-05')
  const nav = page.getByRole('group', { name: '山间寒暖录篇目' })
  const lesson = scene.frameLocator('iframe[title="山间寒暖录互动正文"]')
  await nav.getByRole('button', { name: '五候寻踪' }).click()
  const steps = page.getByRole('navigation', { name: '卷内翻页' })
  const previous = steps.getByRole('button', { name: '上一页：观测仪器' })
  const next = steps.getByRole('button', { name: '下一页：登高问暖' })
  await expect(previous).toBeInViewport()
  await expect(next).toBeInViewport()
  const bounds = await next.boundingBox()
  expect(Math.abs(bounds!.y + bounds!.height/2 - page.viewportSize()!.height/2)).toBeLessThan(2)
  await next.click()
  await expect(lesson.locator('#warm')).toBeVisible()
  await nav.getByRole('button', { name: '一日寒暑' }).click()
  await lesson.locator('#dayMetric').selectOption({ label: '相对湿度' })
  await expect(lesson.locator('#dayChart svg')).toBeVisible()
  await expect(page).toHaveURL(/#experience-05$/)
  const layout = await scene.evaluate(el => {
    const cover = el.querySelector('.scene-cover')!.getBoundingClientRect()
    const experience = el.querySelector('.story-scene-work')!.getBoundingClientRect()
    return cover.height === 0 && experience.width >= innerWidth * .9
  })
  expect(layout).toBe(true)
  await expect(scene.locator('.story-scene-links, .scene-references')).toHaveCount(0)
  await page.goto('/lessons/mountain-weather/index.html?demo=1#intro')
  await expect(page.getByRole('heading', { name: '山间寒暖录', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('mountain-weather-opening.png') })

  for (const label of ['展卷入山', '循迹寻踪', '拾级问暖', '静观一日']) {
    await page.getByRole('link', { name: label }).click()
  }
  const chart = page.locator('#dayChart svg')
  await expect(chart).toBeVisible()
  const originalChart = await chart.innerHTML()
  await page.locator('#dayMetric').selectOption({ label: '相对湿度' })
  await expect.poll(() => chart.innerHTML()).not.toBe(originalChart)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.locator('#dayChart').scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('mountain-weather-chart.png') })

  const response = await page.request.get(new URL('research/report.pdf', page.url()).href)
  expect(response.ok()).toBe(true)
  expect((await response.body()).subarray(0, 4).toString()).toBe('%PDF')
  const csv = await page.request.get(new URL('research/thermal_monthly.csv', page.url()).href)
  expect(csv.ok()).toBe(true)
  expect(await csv.text()).toContain('time_CST,300,600,900,1200,1500')

  await page.getByRole('link', { name: '返回场景 05' }).click()
  await expect(page).toHaveURL(/\?demo=1#scene-05$/)
  await expect(scene.getByRole('heading', { name: '循径拾秋辨山色' })).toBeInViewport()
  expect(errors).toEqual([])
})

test('field scrolls compare stations and collect evidence in the finale', async ({ page }) => {
  await page.goto('/?demo=1#scene-05')
  await page.locator('.folio-steps a[rel=next]').click()
  await page.getByRole('button', { name:'五候寻踪', exact:true }).click()
  const weather = page.frameLocator('.weather-volume iframe')
  await weather.locator('#mount .pin').nth(1).click()
  const sheet = weather.locator('.station-ledger')
  await sheet.locator('summary').click()
  await expect(sheet.getByLabel('观察站')).toHaveValue('1')
  await sheet.getByLabel('对照站').selectOption('2')
  await expect(sheet).toContainText('15.80')
  await expect(sheet).toContainText('17.14')
  await sheet.getByRole('button', { name: '记入手记' }).click()
  await page.goto('/?demo=1#experience-11')
  await expect(page.locator('#scene-11 .field-scroll')).toContainText('600 m')
  await page.reload()
  await expect(page.locator('#scene-11 .field-scroll')).toContainText('600 m')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('chapter rail jumps between weather stops and sibling scenes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1&study=explore#experience-05')
  const rail = page.getByRole('navigation', {name: '卷页导航'})
  const stops = rail.getByRole('group', {name: '山间寒暖录篇目'})
  await expect(stops.getByRole('button')).toHaveCount(9)
  await stops.getByRole('button', {name: '观测仪器'}).click()
  await expect(stops.getByRole('button', {name: '观测仪器'})).toHaveAttribute('aria-current','page')
  await rail.getByLabel('跳转本章卷页').selectOption('experience-05A')
  await expect(rail.locator('a[aria-current="page"]')).toHaveAttribute('href','#experience-05A')
  await rail.getByRole('link',{name:'山间寒暖录',exact:true}).click()
  await expect(stops.getByRole('button',{name:'观测仪器'})).toHaveAttribute('aria-current','page')
})

test('paired fieldwork panels stay aligned when their content changes', async ({ page }) => {
  await page.setViewportSize({width: 1440, height: 900})
  await page.emulateMedia({reducedMotion:'reduce'})
  for (const [code, selector] of [['01','.geo-atlas'], ['05A','.belt-lab'], ['06','.folio-work'], ['11','.field-journal']] as const) {
    await page.goto('/?demo=1#experience-'+code)
    const pair = page.locator('#experience-'+code+' '+selector).first()
    await expect(pair).toBeVisible()
    async function checkEdges() {
      await expect.poll(() => pair.evaluate(el => {
        const [left, right] = Array.from(el.children, child => child.getBoundingClientRect())
        return left && right && right.left >= left.right - 1
          ? Math.max(Math.abs(left.top-right.top), Math.abs(left.bottom-right.bottom)) : Infinity
      })).toBeLessThanOrEqual(1)
    }
    await checkEdges()
    if (code === '01') {
      await pair.getByRole('button', {name:'山名史料',exact:true}).click()
      await checkEdges()
    }
  }
})

test('standalone weather stations share the course journal', async ({ page }) => {
  const course = await page.context().newPage()
  await course.goto('/?demo=1#experience-11')
  await expect(course.locator('#scene-11 .field-scroll')).toBeVisible()
  await page.goto('/lessons/mountain-weather/index.html?demo=1')
  await page.getByRole('link', { name: '展卷入山' }).click()
  await page.getByRole('link', { name: '循迹寻踪' }).click()
  const sheet = page.locator('#stations .station-ledger')
  await sheet.locator('summary').click()
  await sheet.getByLabel('观察站').selectOption('3')
  await expect(sheet).toContainText('14.58')
  await sheet.getByRole('button', { name:'记入手记' }).click()
  await expect(sheet.getByRole('button', { name:'已记入手记' })).toBeDisabled()
  await expect(course.locator('#scene-11 .field-scroll')).toContainText('1200 m')
})

test('spatial scene controls work from the map to the field notebook', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1#scene-01')
  await page.locator('.folio-steps a[rel=next]').click()
  const map = page.locator('#scene-01 .geo-atlas')
  await map.getByRole('button', { name: '宁波市', exact:true }).click()
  await expect(map).toContainText('再找找杭州')
  await map.getByRole('button', { name:'杭州市', exact:true }).press('Enter')
  await map.getByRole('button', { name:'临安区', exact:true }).press('Enter')
  await map.getByRole('button', { name:'定位仙人顶' }).click()
  await expect(map).toContainText('1506')
  await map.getByRole('checkbox').check()
  await page.locator('#scene-01').getByRole('button',{name:'记入手记',exact:true}).click()
  await page.goto('/?demo=1#experience-11')
  await expect(page.locator('#scene-11')).toContainText('仙人顶（约')
  await page.goto('/?demo=1#experience-02')
  await page.locator('#scene-02').getByRole('button',{name:/翻转竹匾/}).click()
  await page.locator('#scene-02 .harvest').getByRole('button',{name:/白果/}).click()
  await expect(page.locator('#scene-02')).toContainText('银杏的种子')
  await page.goto('/?demo=1#experience-06')
  await page.locator('#scene-06 .slope-map').getByRole('button',{name:'山腰缓坡'}).click()
  await page.locator('#scene-06').getByRole('button',{name:'在这里种茶'}).click()
  await expect(page.locator('#scene-06')).toContainText('较合适')
  await page.goto('/?demo=1#experience-08')
  await page.locator('#scene-08 .ph-bars').getByRole('button',{name:'1000 m'}).click()
  await expect(page.locator('#scene-08')).toContainText('pH 4.51')
  await page.goto('/?demo=1#experience-10')
  await page.locator('#scene-10').getByRole('button',{name:'种子更新',exact:true}).press('Enter')
  await expect(page.locator('#scene-10')).toContainText('种子萌发形成幼苗')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

test('open the invitation, follow the itinerary and explore the mountain terrain', async ({ page }, info) => {
  await page.goto('/?demo=1')
  await page.getByRole('link', { name: '开启山林之旅' }).click()
  await page.locator('.mountain-envelope summary').click()
  await expect(page.locator('.mountain-envelope')).toHaveAttribute('open', '')
  await expect(page.locator('.invitation-sheet .expedition-index')).toBeVisible()
  const itinerary = page.locator('.route-drawing')
  await expect(itinerary.getByRole('link')).toHaveCount(8)
  await itinerary.screenshot({ path: info.outputPath('folded-itinerary.png') })
  await itinerary.getByRole('link', { name: /第一章/ }).click()
  const ridge = page.locator('.ridge-landscape')
  await expect(ridge).toHaveClass(/has-entered/)
  const position = await page.evaluate(() => scrollY)
  await expect(ridge.locator('.ridge-title')).toHaveCSS('opacity', '1')
  await expect(ridge.locator('.ridge-locator')).toHaveCSS('opacity', '1')
  expect(await page.evaluate(() => scrollY)).toBe(position)
  await page.locator('.folio-steps a[rel=next]').click()
  const atlas = page.locator('.geo-atlas')
  const topics = atlas.getByRole('navigation', { name: '自由探索地图热点' })
  await topics.getByRole('button', { name: '地质时间轴' }).click()
  const slider = atlas.getByRole('slider')
  await slider.focus()
  await slider.press('ArrowRight')
  await expect(atlas.locator('.atlas-entry')).toContainText('晚侏罗世至早白垩世')
  await topics.getByRole('button', { name: '山名史料' }).click()
  await expect(atlas.locator('.atlas-entry')).toContainText('元和郡县图志')
  await topics.getByRole('button', { name: '保护区范围' }).click()
  await expect(atlas.getByRole('checkbox')).toBeChecked()
  for (const image of await atlas.locator('.leaflet-image-layer').all()) {
    expect(await image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  }
  await atlas.locator('.terrain-map').screenshot({ path: info.outputPath('mountain-terrain.png') })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
