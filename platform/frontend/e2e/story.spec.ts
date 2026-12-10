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
  await page.goto('/?demo=1&view=course')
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
  await page.goto('/?demo=1&view=course')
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
  await page.goto('/?demo=1&view=course')
  await page.locator('#scene-06').getByRole('link', { name: '进入云雾茶专题' }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('theme')).toBe('tea')
  expect(new URL(page.url()).pathname).toBe('/')
  await expect(page.locator('#activity-inquiry')).toContainText('云雾茶适生条件报告')
  await expect(page.locator('#activity-inquiry')).toBeInViewport()
})

test('the forest transition follows scroll in both directions and a scene link lands directly', async ({ page }) => {
  await page.goto('/?demo=1#scene-03')
  const stage = page.locator('.story-scene')
  const caption = stage.locator('.story-scene-caption > span').first()
  await expect(caption).toHaveText('03')
  await expect(stage.locator('img.active')).toHaveAttribute('src', '/story/forest-steps.webp')

  const position = await page.locator('#scene-03').evaluate(scene => scene.getBoundingClientRect().top + scrollY)
  const height = page.viewportSize()!.height
  await page.evaluate(y => scrollTo(0, y), position - height * .54)
  await expect(stage).toHaveAttribute('data-transition', 'trunk')
  await expect(stage.locator('.story-transition-veil')).toBeVisible()
  await expect(caption).toHaveText('02')
  await page.evaluate(y => scrollTo(0, y), position - height * .36)
  await expect(caption).toHaveText('03')
  await page.evaluate(y => scrollTo(0, y), position - height * .54)
  await expect(caption).toHaveText('02')
})

test('scene controls show their examples and the profile opens the existing band challenge', async ({ page }) => {
  await page.goto('/?demo=1#scene-09')
  const bamboo = page.getByRole('region', { name: '竹鞭扩张机制示意' })
  await expect(bamboo.getByRole('button', { name: '上一步' })).toBeDisabled()
  await bamboo.getByRole('button', { name: '下一步' }).click()
  await expect(bamboo).toContainText('地下竹鞭可以沿土层向林缘外延伸')
  await bamboo.getByRole('button', { name: '下一步' }).click()
  await expect(bamboo.getByRole('button', { name: '下一步' })).toBeDisabled()
  const tree = page.getByRole('region', { name: '古银杏更新方式比较' })
  await tree.getByRole('button', { name: '种子更新' }).click()
  await expect(tree).toContainText('种子萌发后形成幼苗')

  await page.getByRole('link', { name: '打开山地剖面与带谱排序' }).click()
  await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('profile')
  const list = page.locator('#activity-explore .sort-list')
  const first = await list.locator('li strong').first().textContent()
  await list.locator('li').first().getByRole('button', { name: /^下移/ }).click()
  await expect(list.locator('li strong').nth(1)).toHaveText(first!.trim())
  if (page.viewportSize()!.width > 760) {
    await list.locator('li').nth(1).locator('[draggable=true]').dragTo(list.locator('li').first())
    await expect(list.locator('li strong').first()).toHaveText(first!.trim())
  }
})

test('the route and observation workflow work when the landscape is static', async ({ page }, info) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...options: unknown[]) {
        return type.startsWith('webgl') ? null : Reflect.apply(getContext, this, [type, ...options])
      },
    })
  })
  await page.goto('/?demo=1&view=course')
  await expect(page.locator('.mountain-journey')).toHaveAttribute('data-landscape', 'static')
  await expect(page.locator('.brand-mark')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await page.getByRole('button', { name: /打开路线/ }).click()
  const map = page.getByRole('dialog', { name: '研学路线' })
  await expect(map.getByRole('link')).toHaveCount(13)
  await map.getByRole('link', { name: /古寺杉阴何人植/ }).click()
  await expect(map).not.toBeVisible()
  await expect.poll(() => new URL(page.url()).hash).toBe('#scene-03')
  await page.getByRole('link', { name: '驻足观察与作答' }).click()

  const task = page.locator('#activity-methods')
  const next = task.getByRole('button', { name: '下一题', exact: true })
  const check = task.getByRole('button', { name: '检查答案', exact: true })
  await task.getByRole('radio', { name: '只猜名字' }).check()
  await check.click()
  await expect(task.locator('.method-task')).toHaveAttribute('data-result', 'retry')
  await expect(next).toBeDisabled()
  await task.getByRole('radio', { name: '先看整体树形与生长位置' }).check()
  await check.click()
  await expect(task.locator('.method-task')).toHaveAttribute('data-result', 'correct')
  await expect(task.locator('.method-field-track li[aria-current]')).toHaveAttribute('data-answered', 'true')
  await expect(task.getByRole('heading', { name: '先观察哪里？' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('observation-confirmed.png') })
  await next.click()
  await expect.poll(() => new URL(page.url()).searchParams.get('question')).toBe('L2')
  await expect(task.locator('.method-task > h2')).toBeFocused()
  await expect(page.locator('.mountain-journey')).toHaveAttribute('data-landscape', 'static')
})
