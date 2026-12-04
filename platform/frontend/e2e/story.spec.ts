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
  await expect(page.locator('.journey-nav a')).toHaveCount(5)

  const map = page.locator('.story-map')
  await map.locator('summary').click()
  await expect(map.locator('li')).toHaveCount(8)
  await expect(map.locator('.story-map-scenes a')).toHaveCount(13)
  await expect(map.locator('.story-map-chapter strong').last()).toHaveText('山水约 · 天目长青')

  await expect(page.locator('article[data-scene]')).toHaveCount(sceneCodes.length)
  expect(await page.locator('article[data-scene]').evaluateAll(items => items.map(item => item.getAttribute('data-scene')))).toEqual(sceneCodes)
  for (const { task, scene } of taskScenes) {
    await expect(page.locator(`#scene-${scene} #chapter-${task} #activity-${task}`)).toHaveCount(1)
  }
  await expect(page.locator('#scene-02 a.story-product', { hasText: '天目青顶' })).toHaveAttribute('href', '#scene-06')
  await expect(page.locator('#scene-02 a.story-product', { hasText: '白果' })).toHaveAttribute('href', '#scene-10')

  for (const code of sceneCodes) {
    const heading = page.locator(`#scene-${code} .story-scene-copy h3`)
    await heading.scrollIntoViewIfNeeded()
    await expect(heading).toBeInViewport()
    await expect(page.locator('.story-scene-caption > span').first()).toHaveText(code)
    await expect(page.locator('.story-scene-image.active')).toHaveCount(1)
    await expect(page.locator('.story-scene-image.active')).toHaveCSS('opacity', '1')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (['02', '05A', '07'].includes(code)) await page.screenshot({ path: info.outputPath(`story-scene-${code}.png`) })
  }
  await page.locator('#scene-07 .story-scene-copy h3').scrollIntoViewIfNeeded()
  await expect(page.locator('.story-scene-image.active')).toHaveAttribute('src', '/lessons/tianmu/landmarks/dashuwang-2010.webp')
  for (const image of await page.locator('.story-scene-image, .story-scene-thumb img').all()) {
    await image.evaluate(element => { (element as HTMLImageElement).loading = 'eager' })
    await expect(image).toHaveJSProperty('complete', true)
    expect(await image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  }
  expect(errors).toEqual([])
})

test('reduced motion, a deep chapter link and returning from a learning task preserve access', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1#chapter-inquiry')
  const section = page.locator('#chapter-inquiry')
  await expect(section.locator('.story-chapter-copy h2')).toBeInViewport()
  await expect(page.locator('.story-journey')).toHaveClass(/story-still/)
  await expect(page.locator('.story-motion-toggle')).toBeDisabled()
  expect(await page.locator('.story-scene-image.active').evaluate(element => getComputedStyle(element).transform)).toBe('none')
  await section.locator('.story-button').focus()
  await page.keyboard.press('Enter')
  expect(new URL(page.url()).pathname).toBe('/')
  await expect(section.locator('.page-heading h3')).toContainText('专题探究')
  await section.locator('.story-chapter-copy h2').scrollIntoViewIfNeeded()
  await expect(page.locator('#chapter-inquiry .story-chapter-copy h2')).toBeInViewport()
})

test('scroll motion can be switched off and the choice is kept', async ({ page }) => {
  await page.goto('/?demo=1')
  const toggle = page.locator('.story-motion-toggle')
  await expect(page.locator('.story-journey')).not.toHaveClass(/story-still/)
  await toggle.scrollIntoViewIfNeeded()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.story-journey')).toHaveClass(/story-still/)
  await page.reload()
  await expect(page.locator('.story-journey')).toHaveClass(/story-still/)
  expect(await page.locator('.story-scene-image.active').evaluate(element => getComputedStyle(element).transform)).toBe('none')
})

test('topic scenes open their inquiry topic inside the story', async ({ page }) => {
  await page.goto('/?demo=1')
  await page.locator('#scene-06').getByRole('link', { name: '进入云雾茶专题' }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('theme')).toBe('tea')
  expect(new URL(page.url()).pathname).toBe('/')
  await expect(page.locator('#activity-inquiry')).toContainText('云雾茶适生条件报告')
  await expect(page.locator('#activity-inquiry')).toBeInViewport()
})
