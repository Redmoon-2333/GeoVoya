import { expect, test } from './student'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'

const hasSheet = (name: 'reserve' | 'tea') =>
  existsSync(new URL('../.runtime/field-maps/' + name + '.html', import.meta.url))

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
  await expect(page.locator('.folio-title-page')).toHaveCount(0)
  await expect(page.locator('.mountain-envelope > summary')).toBeVisible()
  await expect(page.locator('.chapter-rail a[href^="#scene-"],.chapter-rail a[href^="#chapter-"]')).toHaveCount(0)
  await expect(page.locator('.volume-turn')).toHaveCount(0)
  await expect(page.locator('.chapter-rail').getByText('场景导读')).toHaveCount(0)
  await expect(page.locator('.chapter-rail a[href="#story-prologue"]')).toHaveAccessibleName(/入山序/)
  await page.screenshot({ path: info.outputPath('story-opening.png') })
  if (page.viewportSize()!.width <= 760) {
    await page.getByRole('button', { name: '打开研学导航', exact: true }).click()
    await expect(page.locator('.study-sidebar')).toHaveClass(/open/)
    expect((await page.locator('.study-sidebar').boundingBox())!.height).toBe(page.viewportSize()!.height)
    await page.keyboard.press('Escape')
    await expect(page.locator('.study-sidebar')).not.toHaveClass(/open/)
  }
  await expect(page.locator('.chapter-navigation a')).toHaveCount(8)

  const map = page.locator('.letter-map')
  await expect(page.locator('.mountain-envelope > summary')).toBeVisible()
  await expect(map).toBeHidden()
  await page.locator('.mountain-envelope > summary').press('Enter')
  await expect(map).toBeVisible()
  await expect(page.locator('.expedition-index li')).toHaveCount(8)
  await expect(page.locator('.expedition-index .story-map-scenes a')).toHaveCount(14)
  await expect(page.locator('.expedition-index .story-map-chapter strong').last()).toHaveText('山水约 · 天目长青')

  await expect(page.locator('article[data-scene]')).toHaveCount(sceneCodes.length)
  expect(await page.locator('article[data-scene]').evaluateAll(items => items.map(item => item.getAttribute('data-scene')))).toEqual(sceneCodes)
  for (const { task, scene } of taskScenes) {
    await page.goto(`/?demo=1#activity-${task}`)
    await expect(page.locator(`#scene-${scene} #chapter-${task} #activity-${task}`)).toBeVisible()
  }
  await page.goto('/?demo=1#experience-02')
  const harvest = page.locator('#experience-02 .harvest-desk')
  // 找出原料后才出现该物产对应的研学地点。
  for (const [tree, part, route] of [['茶树', '嫩芽或嫩笋', '06'], ['银杏', '种子或种仁', '10'], ['竹', '嫩芽或嫩笋', '09']]) {
    await harvest.getByRole('button', { name: tree, exact:true }).click()
    await harvest.getByRole('button', { name: part, exact:true }).click()
    await expect(harvest.locator('a[href^="#experience-"]')).toHaveAttribute('href', '#experience-' + route)
  }

  for (const code of sceneCodes) {
    await page.goto(`/?demo=1#scene-${code}`)
    const title = page.locator(`.folio-title-page[data-folio="scene-${code}"]`)
    await expect(title).toBeVisible()
    await expect(title.locator('a.title-enter')).toHaveAttribute('href',code === '03' ? '#activity-methods' : '#experience-'+code)
    await expect(page.locator('#experience-'+code)).toBeHidden()
    await expect(page.locator('.volume-turn')).toHaveCount(0)
    await expect(page.locator('.folio-title-page:visible')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (['02', '05A', '07'].includes(code)) await page.screenshot({ path: info.outputPath(`story-scene-${code}.png`) })
  }
  await page.goto('/?demo=1#scene-07')
  await expect(page.locator('.mountain-book')).toHaveCSS('--folio-art', /dashuwang-2010.webp/)
  expect(errors).toEqual([])
})

test('open the arriving letter and follow identification before the sunny-slope panorama', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/?demo=1#scene-00')
  await expect(page.locator('.folio-title-page')).toHaveCount(0)
  await expect(page.locator('.folio-steps')).toHaveCount(0)
  await page.locator('.mountain-envelope summary').click()
  await expect(page.getByRole('heading',{name:'西天目山研学邀请函'})).toBeVisible()
  await expect(page.locator('.expedition-index a[href="#experience-03"]')).toHaveText('03 古寺杉阴何人植')
  await page.locator('.expedition-index a[href="#story-ch2"]').click()
  await page.getByRole('link',{name:'开始望闻问切'}).click()
  await expect(page.locator('#activity-methods')).toBeVisible()
  const nodes = page.locator('.rail-path li a')
  await expect(nodes.nth(1)).toHaveAttribute('href','#activity-methods')
  await expect(nodes.nth(2)).toHaveAttribute('href','#experience-03')
  await expect(nodes.nth(2)).toHaveText('03 古寺杉阴何人植')
  const next = page.locator('.folio-steps .next')
  await expect(next).toHaveAccessibleName('下一页：古寺杉阴何人植')
  await expect(page.locator('.folio-steps')).toHaveText('')
  await next.click()
  await expect(page.getByRole('button',{name:'进入全景'})).toBeVisible()
  await expect(page.locator('.folio-steps .previous')).toHaveAttribute('href','#activity-methods')
  await expect(next).toHaveAttribute('href','#experience-04')
  await next.click()
  await expect(page.locator('.folio-steps .previous')).toHaveAccessibleName('上一页：古寺杉阴何人植')
})

test('reduced motion, a deep chapter link and returning from a learning task preserve access', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1#chapter-inquiry')
  const section = page.locator('#chapter-inquiry')
  await expect(page.locator('.folio-title-page[data-folio="chapter-inquiry"]')).toBeVisible()
  await expect(page.locator('.story-journey')).toHaveClass(/story-still/)
  await expect(page.locator('.story-motion-toggle')).toHaveCount(0)
  await expect(page.locator('.volume-turn')).toHaveCount(0)
  await page.locator('.folio-steps a[rel=next]').focus()
  await page.keyboard.press('Enter')
  expect(new URL(page.url()).pathname).toBe('/')
  await expect(section.locator('#activity-inquiry')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.folio-title-page[data-folio="chapter-inquiry"]')).toBeVisible()
})

test('邀请函不显示动画开关，仍尊重已关闭动画的旧设置', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/?demo=1#story-departure')
  await expect(page.locator('.mountain-envelope')).toBeVisible()
  await expect(page.getByText(/场景动画/)).toHaveCount(0)
  await expect(page.locator('.story-journey')).not.toHaveClass(/story-still/)
  await page.evaluate(() => localStorage.setItem('geovoya:story-motion','off'))
  await page.reload()
  await expect(page.locator('.story-journey')).toHaveClass(/story-still/)
  await expect(page.locator('.volume-turn')).toHaveCount(0)
})

test('章节正文不再单列影像与资料出处', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'reduce' })
  for (const code of sceneCodes.filter(code => !['03','05','08'].includes(code))) {
    await page.goto('/?study=quadrat#experience-'+code)
    const scene = page.locator('#experience-'+code)
    await expect(scene).toBeVisible()
    await expect(scene.locator('.scene-references')).toHaveCount(0)
  }
})

test('望秋山、观新生和科考档案保留整幅背景，窄屏翻页键随卷目排列', async ({page,isMobile}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  for (const id of ['scene-05','scene-09','module-tools']) {
    await page.goto('/?demo=1#'+id)
    const book=page.locator('.mountain-book')
    const heading=id==='module-tools' ? page.locator('.story-ledger-heading') : page.locator('.folio-title-page')
    await expect(heading).toBeVisible()
    if (isMobile) await expect(book.locator('.folio-steps .next')).toHaveCSS('position','static')
    const art=await book.evaluate(async node=>{
      const css=getComputedStyle(node,'::before')
      const img=new Image()
      img.src=getComputedStyle(node).getPropertyValue('--folio-art').trim().slice(4,-1).replace(/["']/g,'')
      await img.decode()
      return {width:img.naturalWidth, size:css.backgroundSize}
    })
    expect(art.width).toBeGreaterThan(1200)
    if (id==='scene-09') expect(art.size).not.toContain('cover')
    if (id==='module-tools') {
      await expect(heading).not.toContainText('把发现带回来')
      await expect(page.locator('.story-ledger')).toHaveCSS('background-color','rgba(0, 0, 0, 0)')
    }
  }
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
  await expect(page.locator('.folio-title-page[data-folio="scene-05"]')).toBeVisible()
  const logo = page.getByRole('link', { name: '天目寻境，课程入口' }).locator('img')
  const expectedLogo = page.viewportSize()!.width >= 1231 ? 'geovoya-wordmark.png' : 'geovoya-mark.png'
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.currentSrc)).toContain(expectedLogo)
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)

  for (const code of ['03', '08']) {
    await page.goto(`/?demo=1#experience-${code}`)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    await expect(page.locator('.scene-references')).toHaveCount(0)
    const image = page.locator(`#scene-${code} .geography-tour .tour-poster`)
    await image.scrollIntoViewIfNeeded()
    await expect(image).toBeVisible()
    await expect.poll(() => image.evaluate((item: HTMLImageElement) => item.naturalWidth)).toBeGreaterThan(0)
  }

  await page.goto('/?demo=1#story-ch3')
  await page.locator('.title-enter:visible').click()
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
  await expect(page.locator('#experience-05')).toBeVisible()
  const fullWidth = await scene.locator('.story-scene-work').evaluate(el => el.getBoundingClientRect().width >= innerWidth * .9)
  expect(fullWidth).toBe(true)
  await expect(scene.locator('.story-scene-links, .scene-references')).toHaveCount(0)
  await page.goto('/lessons/mountain-weather/index.html?demo=1#intro')
  await expect(page.getByRole('heading', { name: '山间寒暖录', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  for (const selector of ['#intro h1', '#thermalStep1 h3', '#thermalStep1 label b', '#choices button']) {
    const style = await page.locator(selector).first().evaluate(el => {
      const style = getComputedStyle(el)
      return [style.fontFamily.split(',')[0], style.fontWeight, style.textShadow]
    })
    expect(style).toEqual(['TianmuReading', '400', 'none'])
  }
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

  for (const filename of ['report.pdf', 'thermal_monthly.csv', 'clean_data.csv', 'moisture_results.zip']) {
    const response = await page.request.get(new URL('research/' + filename, page.url()).href)
    // Some static SPA hosts serve their HTML shell for an unknown path.
    expect(!response.ok() || response.headers()['content-type']?.includes('text/html')).toBeTruthy()
  }
  await expect(page.locator('#labMetric option[value="3"]')).toHaveText('饱和水汽压差（VPD）kPa')
  await expect(page.locator('#hour')).toHaveAttribute('max', '7')
  await expect(page.locator('a[download], button[onclick="exportLab()"]')).toHaveCount(0)

  await page.getByRole('link', { name: '返回场景 05' }).click()
  await expect(page).toHaveURL(/\?demo=1#scene-05$/)
  await expect(page.locator('.folio-title-page[data-folio="scene-05"]')).toBeVisible()
  expect(errors).toEqual([])
})

test('登高问暖保留两站读数，折线数值与纵轴分开，宽屏问题完整一行', async ({page, isMobile}) => {
  await page.emulateMedia({ reducedMotion:'reduce' })
  if (!isMobile) await page.setViewportSize({width:1307,height:901})
  await page.goto('/?study=quadrat#experience-05')
  const menu=page.getByRole('group',{name:'山间寒暖录篇目'})
  await menu.getByRole('button',{name:'登高问暖'}).click()
  const lesson=page.frameLocator('iframe[title="山间寒暖录互动正文"]')
  const scene=lesson.locator('#thermalJourney')
  await scene.getByRole('button',{name:/循石径而上/}).click()
  await scene.locator('label').filter({hasText:'寒意渐深'}).click()
  await scene.locator('#thermalReveal').click()
  await expect(scene.locator('#thermalStep2')).toBeVisible()
  await expect(scene.locator('.footmark')).toHaveCSS('opacity','1')
  await expect(scene.locator('.peakmark')).toHaveCSS('opacity','1')
  await expect(scene.locator('.thermal-land .thermal-marker')).toHaveCount(0)
  if (isMobile) {
    const previous=page.locator('.folio-steps .previous')
    await expect(previous).toHaveCSS('position','static')
    const button=await previous.boundingBox()
    const result=await scene.locator('.thermal-results').boundingBox()
    expect(button!.y+button!.height).toBeLessThan(result!.y)
  }
  const chart=lesson.locator('#tempChartBox')
  await expect(chart).not.toContainText('局地近地面气温受植被')
  for (const n of [2,3,4,5]) {
    if (n>2) await chart.locator('#moreTemp').click()
    await expect(chart.locator('.chart circle')).toHaveCount(n)
    const tick=await chart.locator('svg text').filter({hasText:'19.2'}).boundingBox()
    const point=await chart.locator('svg text').filter({hasText:'18.52'}).boundingBox()
    expect(tick!.x+tick!.width).toBeLessThan(point!.x)
  }
  if (!isMobile) await page.setViewportSize({width:1920,height:901})
  const question=chart.locator('.thermal-question')
  await expect(question).toContainText('温度递减率')
  if (!isMobile) await expect.poll(() => question.evaluate(node=>{
    const range = document.createRange()
    range.selectNodeContents(node)
    return range.getClientRects().length
  })).toBe(1)
  expect(await question.evaluate(node=>node.scrollWidth<=node.clientWidth)).toBe(true)
  expect(await scene.evaluate(node=>node.ownerDocument.documentElement.scrollWidth<=node.ownerDocument.documentElement.clientWidth)).toBe(true)
})

test('热量账本的刻度与柱、读数分开，藏卷尾部只留靠右的返回按钮', async ({page,isMobile}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  if (!isMobile) await page.setViewportSize({width:1920,height:901})
  await page.goto('/?demo=1#experience-05')
  const menu = page.getByRole('group',{name:'山间寒暖录篇目'})
  const lesson = page.frameLocator('iframe[title="山间寒暖录互动正文"]')
  await menu.getByRole('button',{name:'寒意几重'}).click()
  await lesson.getByRole('button',{name:'打开热量账本'}).click()
  for (const id of ['coldChart','gddChart']) {
    const plot = lesson.locator('#'+id+' svg.chart')
    await expect(plot.locator('rect')).toHaveCount(5)
    await expect(plot.locator('.reading')).toHaveCount(5)
    await expect.poll(() => plot.evaluate(svg => {
      const axis = [...svg.querySelectorAll('text[text-anchor="end"]')]
      const marks = [...svg.querySelectorAll('rect, .reading')]
      return Math.min(...marks.map(n => n.getBoundingClientRect().left)) -
        Math.max(...axis.map(n => n.getBoundingClientRect().right))
    })).toBeGreaterThan(0)
  }
  await menu.getByRole('button',{name:'山野藏卷'}).click()
  const archive=lesson.locator('#archive')
  await expect(archive).not.toContainText('观测仍在继续')
  const restart=archive.getByRole('button',{name:'再入山林'})
  await expect(restart).toBeVisible()
  expect(await restart.evaluate(button => {
    const bounds=button.closest('section')!.getBoundingClientRect()
    return button.getBoundingClientRect().left > bounds.left+bounds.width/2
  })).toBe(true)
})

test('field scrolls compare stations and collect evidence in the finale', async ({ page }) => {
  await page.goto('/?demo=1#experience-05')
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
  const nodes = rail.getByRole('listitem')
  await expect(nodes.first().getByRole('link')).toHaveAttribute('href', '#story-ch3')
  await expect(rail.locator('.rail-arrow[aria-hidden="true"]')).toHaveCount(await nodes.count() - 1)
  await stops.getByRole('button', {name: '观测仪器'}).click()
  await expect(stops.getByRole('button', {name: '观测仪器'})).toHaveAttribute('aria-current','page')
  await expect(rail.getByRole('combobox')).toHaveCount(0)
  await rail.locator('.rail-path a[href="#experience-05A"]').click()
  await expect(rail.locator('a[aria-current="page"]')).toHaveAttribute('href','#experience-05A')
  await rail.locator('.rail-path a[href="#experience-05"]').click()
  await expect(stops.getByRole('button',{name:'观测仪器'})).toHaveAttribute('aria-current','page')
})

test('a public weather volume is collected explicitly, reopens at its page and belongs only to the collecting student', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/?demo=1&weatherVolume=shelf#experience-05')
  const frame = page.frameLocator('.weather-volume iframe')
  await expect(frame.locator('#archive')).toBeVisible()
  await expect(frame.locator('.archive-scroll')).toHaveCount(3)
  await expect(frame.locator('.archive-volume:visible')).toHaveCount(0)
  const pack = page.getByRole('dialog',{name:'研学背包'})
  await page.getByRole('button',{name:'研学背包',exact:true}).click()
  await pack.getByRole('button',{name:'藏卷袋',exact:true}).click()
  await expect(pack).toContainText('已收入 0 / 3 卷')
  await pack.getByRole('button',{name:'合上背包'}).click()
  await frame.locator('[data-volume="1"]').click()
  const figures = frame.locator('#volume1')
  await expect(figures.getByRole('button', {name:'收入研学背包', exact:true})).toBeEnabled()
  await expect(page).toHaveURL(/weatherVolume=figures#experience-05/)
  await page.reload()
  await figures.getByRole('button', {name:'收入研学背包', exact:true}).click()
  await expect(figures.getByRole('button', {name:'已收入研学背包', exact:true})).toBeDisabled()
  await page.getByRole('button',{name:'研学背包',exact:true}).click()
  await pack.getByRole('button',{name:'藏卷袋',exact:true}).click()
  await expect(pack).toContainText('已收入 1 / 3 卷')
  await pack.getByRole('button',{name:'合上背包'}).click()
  await page.goto('/?demo=1&weatherVolume=notes#experience-05')
  await frame.locator('#volume2').getByRole('button', {name:'收入研学背包',exact:true}).click()
  await page.goto('/?demo=1&weatherVolume=charts#experience-05')
  await frame.locator('#volume0').getByRole('button', {name:'收入研学背包',exact:true}).click()
  await page.goto('/?demo=1#experience-02')
  const original = page.url()
  await page.getByRole('button',{name:'研学背包',exact:true}).click()
  await pack.getByRole('button',{name:'藏卷袋',exact:true}).click()
  await expect(pack).toContainText('已收入 3 / 3 卷')
  await pack.getByRole('button',{name:/格物图谱/}).click()
  const book = pack.frameLocator('iframe')
  await book.getByLabel('指标').selectOption('1')
  await expect(book.locator('#labMessage')).toContainText('相对湿度')
  await expect(book.locator('#labChart svg')).toBeVisible()
  await pack.getByRole('button',{name:'返回藏卷袋'}).click()
  await expect(pack.getByRole('button',{name:/格物图谱/})).toBeFocused()
  await pack.getByRole('button',{name:/科研手记/}).click()
  await expect(book.locator('#volume2')).toContainText('共同观测期')
  await pack.getByRole('button',{name:'返回藏卷袋'}).click()
  await pack.getByRole('button',{name:/山野图鉴/}).click()
  await expect(book.locator('#figures img')).toHaveCount(8)
  const firstFigure = book.locator('#figures button').first()
  await firstFigure.click()
  await expect(firstFigure).toHaveAttribute('aria-expanded','true')
  await expect(page).toHaveURL(original)
  await firstFigure.press('Escape')
  await expect(pack.getByRole('button',{name:/山野图鉴/})).toBeFocused()
  await pack.getByRole('button',{name:/山野图鉴/}).click()
  await pack.getByRole('link',{name:'前往原场景'}).click()
  await expect(page).toHaveURL(/weatherVolume=figures#experience-05/)
  await expect(pack).toBeHidden()
  await expect(figures.getByRole('button', {name:'已收入研学背包', exact:true})).toBeDisabled()
  await page.request.post('/api/v1/auth/logout',{data:{}})
  const account = await page.request.post('/api/v1/auth/register',{data:{username:'weather_'+randomUUID().slice(0,8),password:randomUUID()}})
  expect(account.ok()).toBe(true)
  await page.goto('/?demo=1&weatherVolume=figures#experience-05')
  await page.reload()
  await expect(figures.getByRole('button', {name:'收入研学背包',exact:true})).toBeEnabled()
  await page.getByRole('button',{name:'研学背包',exact:true}).click()
  await pack.getByRole('button',{name:'藏卷袋',exact:true}).click()
  await expect(pack).toContainText('已收入 0 / 3 卷')
})

test('chapter crossings unroll the scroll and sections fade directly to their content', async ({ page }) => {
  const steps = page.getByRole('navigation', { name: '卷内翻页' })
  const rail = page.getByRole('navigation', { name: '卷页导航' })
  const scroll = page.locator('.volume-turn[data-mode="chapter"]')
  const fade = page.locator('.volume-turn[data-mode="fade"]')
  await page.goto('/?demo=1#experience-01')
  await expect(steps.locator('[rel=next]')).toHaveAttribute('href', '#experience-02')
  await steps.locator('[rel=next]').click()
  await expect(fade).toBeAttached()
  await expect(fade).toHaveText('')
  await expect(page.locator('#experience-02')).toBeVisible()
  await expect(page.locator('.folio-title-page')).toHaveCount(0)
  await expect(fade).toHaveCount(0)

  await steps.locator('[rel=next]').click()
  await expect(scroll).toBeAttached()
  await expect(scroll).toContainText('寻幽径')
  await expect(page.locator('.folio-title-page[data-folio="scene-03"]')).toBeVisible()
  await expect(scroll).toHaveCount(0)
  await steps.locator('[rel=prev]').click()
  await expect(scroll).toContainText('访山珍')
  await expect(page.locator('#experience-02')).toBeVisible()
  await expect(scroll).toHaveCount(0)

  await rail.locator('.rail-path a[href="#experience-01"]').click()
  await expect(fade).toBeAttached()
  await expect(page.locator('.geo-atlas')).toBeVisible()
  await expect(page.locator('.folio-title-page')).toHaveCount(0)
})

test('weather headings and in-lesson links share the text-free section fade', async ({ page }) => {
  await page.goto('/?demo=1#experience-05')
  const stops = page.getByRole('group', {name:'山间寒暖录篇目'})
  const frame = page.frameLocator('.weather-volume iframe')
  const fade = page.locator('.volume-turn[data-mode="fade"]')
  await stops.getByRole('button', {name:'观测仪器'}).click()
  await expect(fade).toBeAttached()
  await expect(fade).toHaveText('')
  await expect(frame.locator('#instrument')).toBeVisible()
  await expect(fade).toHaveCount(0)
  await frame.locator('#instrument a[href="#stations"]').first().click()
  await expect(fade).toBeAttached()
  await expect(frame.locator('#stations')).toBeVisible()
  await expect(stops.getByRole('button',{name:'五候寻踪'})).toHaveAttribute('aria-current','page')
})

test('daylight artwork fits the viewport and humidity predictions reveal their data', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/?demo=1#experience-05')
  const rail = page.getByRole('group', {name:'山间寒暖录篇目'})
  const frame = page.frameLocator('.weather-volume iframe')
  await rail.getByRole('button', {name:'一日寒暑'}).click()
  const art = frame.locator('#dayScene')
  await expect(art).toBeVisible()
  const viewport = page.viewportSize()!
  const imageBounds = (await art.boundingBox())!
  expect(imageBounds.height).toBeLessThan(viewport.height)
  if (viewport.width >= 900) {
    expect(imageBounds.y).toBeGreaterThanOrEqual(0)
    expect(imageBounds.y + imageBounds.height).toBeLessThanOrEqual(viewport.height + 1)
  }
  await expect(art.locator('#dayRead')).toBeVisible()
  await rail.getByRole('button', {name:'林间寻润'}).click()
  const choices = frame.locator('#choices button')
  await expect(choices).toHaveCount(3)
  const first = (await choices.nth(0).boundingBox())!
  const second = (await choices.nth(1).boundingBox())!
  expect(second.y).toBeGreaterThanOrEqual(first.y+first.height-1)
  await choices.last().click()
  await frame.locator('#wetReveal').click()
  const result = frame.locator('#wetResult')
  await expect(result.locator('svg').first()).toBeVisible()
  if (viewport.width >= 900) {
    expect((await result.boundingBox())!.x).toBeGreaterThanOrEqual(first.x + first.width - 1)
  }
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
      // 山名资料在定位主峰后开放，沿地图逐级进入再比较两侧高度。
      for (const name of ['杭州市', '临安区', '定位仙人顶']) {
        await pair.locator('.terrain-map').getByRole('button', { name, exact: true }).click()
      }
      await pair.getByRole('button', {name:'山名史料',exact:true}).click()
      await expect(pair.locator('.atlas-entry')).toContainText('元和郡县图志')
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
  await page.goto('/?demo=1#experience-01')
  const map = page.locator('#scene-01 .geo-atlas')
  await map.getByRole('button', { name: '宁波市', exact:true }).click()
  await expect(map).toContainText('再找找杭州')
  await map.getByRole('button', { name:'杭州市', exact:true }).press('Enter')
  await map.getByRole('button', { name:'临安区', exact:true }).press('Enter')
  await map.getByRole('button', { name:'定位仙人顶' }).click()
  await expect(map).toContainText('1506')
  const range = map.getByRole('checkbox')
  if (hasSheet('reserve')) await expect(range).toHaveCount(0)
  else await range.check()
  await page.locator('#scene-01').getByRole('button',{name:'记入手记',exact:true}).click()
  await page.goto('/?demo=1#experience-11')
  await expect(page.locator('#scene-11')).toContainText('仙人顶（约')
  await page.goto('/?demo=1#experience-02')
  const harvest = page.locator('#experience-02 .harvest-desk')
  await harvest.getByRole('button',{name:'银杏',exact:true}).click()
  await harvest.getByRole('button',{name:'种子或种仁'}).click()
  await expect(harvest.getByRole('button',{name:'白果'})).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('#scene-02 .field-note-strip')).toContainText('银杏的种子')
  await page.goto('/?demo=1#experience-06')
  const slope = page.locator('#scene-06 .slope-map')
  const teaMap = slope.getByRole('button', {name:'查看茶园分布'})
  const hillside = slope.getByRole('button', {name:'山腰缓坡'})
  const plant = page.locator('#scene-06').getByRole('button',{name:'在这里种茶'})
  async function consultTeaMap() {
    await teaMap.click()
    const tea = page.frameLocator('#scene-06 iframe.map-study')
    await expect(tea.locator('#map.leaflet-container')).toBeVisible()
    await expect(tea.locator('#zoning')).toHaveCount(0)
    await page.getByRole('button', {name:'返回坡地选址'}).click()
    await expect(teaMap).toBeFocused()
  }
  if (hasSheet('tea')) {
    await expect(teaMap).toBeInViewport()
    await consultTeaMap()
    await expect(plant).toHaveCount(0)
    await expect(slope.locator('[aria-pressed="true"]')).toHaveCount(0)
  }
  await hillside.click()
  if (hasSheet('tea')) {
    await consultTeaMap()
    await expect(hillside).toHaveAttribute('aria-pressed','true')
  }
  await plant.click()
  if (hasSheet('tea')) await consultTeaMap()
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
  await page.goto('/?demo=1#story-departure')
  await page.locator('.mountain-envelope summary').click()
  await expect(page.locator('.mountain-envelope')).toHaveAttribute('open', '')
  await expect(page.locator('.invitation-sheet .expedition-index')).toBeVisible()
  const itinerary = page.locator('.route-drawing')
  await expect(itinerary.getByRole('link')).toHaveCount(8)
  await itinerary.screenshot({ path: info.outputPath('folded-itinerary.png') })
  await itinerary.getByRole('link', { name: /第一章/ }).click()
  await expect(page.locator('.volume-turn[data-mode="chapter"]')).toBeAttached()
  await expect(page.locator('.volume-turn')).toHaveCount(0)
  await page.locator('.folio-title-page[data-folio="scene-01"] .title-enter').click()
  const atlas = page.locator('.geo-atlas')
  const terrain = atlas.locator('.terrain-map')
  const range = atlas.getByRole('button', { name:'保护区范围' })
  const trail = atlas.getByRole('navigation', { name:'地图层级' })
  await expect(trail.getByRole('button', { name:/临安/ })).toBeDisabled()
  for (const label of ['杭州市','临安区','定位仙人顶']) {
    await expect(range).toHaveCount(0)
    await expect(atlas.getByRole('checkbox')).toHaveCount(0)
    await terrain.getByRole('button', { name: label, exact:true }).click()
  }
  await expect(range).toBeVisible()
  const topics = atlas.getByRole('navigation', { name: '自由探索地图热点' })
  await topics.getByRole('button', { name: '地质时间轴' }).click()
  const slider = atlas.getByRole('slider')
  await slider.focus()
  await slider.press('ArrowRight')
  await expect(atlas.locator('.atlas-entry')).toContainText('晚侏罗世至早白垩世')
  await topics.getByRole('button', { name: '山名史料' }).click()
  await expect(atlas.locator('.atlas-entry')).toContainText('元和郡县图志')
  await topics.getByRole('button', { name: '保护区范围' }).click()
  const sheet = page.locator('#experience-01 iframe.map-study')
  if (hasSheet('reserve')) {
    await expect(sheet.contentFrame().locator('#map.leaflet-container')).toBeVisible()
    await expect(sheet.contentFrame().getByRole('checkbox',{name:/茶园/})).toHaveCount(0)
    await page.getByRole('button', { name:'返回地形图' }).click()
    await expect(range).toBeVisible()
    await expect(terrain.getByRole('button',{name:'定位仙人顶'})).toBeInViewport()
  } else {
    await expect(atlas.getByRole('checkbox')).toBeChecked()
  }
  for (const image of await atlas.locator('.leaflet-image-layer').all()) {
    expect(await image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  }
  await atlas.locator('.terrain-map').screenshot({ path: info.outputPath('mountain-terrain.png') })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
