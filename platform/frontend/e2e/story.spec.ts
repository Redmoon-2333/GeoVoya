import { expect, test } from '@playwright/test'

const chapters = [
  { id: 'methods', title: '认一棵树', scene: 'detail' },
  { id: 'explore', title: '走进森林', scene: 'floor' },
  { id: 'inquiry', title: '寻找线索', scene: 'canopy' },
  { id: 'outcomes', title: '连起证据', scene: 'detail' },
  { id: 'feedback', title: '回望变化', scene: 'floor' },
]

test('story chapters follow the learning sequence and change the pinned scene when scrolled', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/?demo=1')
  await expect(page.locator('.story-prologue h1')).toHaveText('天目·寻境')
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
  const links = page.locator('.story-index .module-card')
  await expect(links).toHaveCount(5)

  for (const [index, chapter] of chapters.entries()) {
    await expect(links.nth(index)).toHaveAttribute('href', `#chapter-${chapter.id}`)
    await expect(links.nth(index)).toContainText(chapter.title)
    await links.nth(index).click()
    const section = page.locator(`#chapter-${chapter.id}`)
    await expect(section.locator('.story-chapter-copy h2')).toBeInViewport()
    await expect(page.locator('.story-scene-image.active')).toHaveAttribute('src', `/media/forest-${chapter.scene}.webp`)
    await expect(page.locator('.story-scene-image.active')).toHaveCSS('opacity', '1')
    await expect(links.nth(index)).toHaveAttribute('aria-current', 'location')
    await expect(section.locator('.story-button')).toHaveAttribute('href', `#activity-${chapter.id}`)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (chapter.id === 'methods' || chapter.id === 'inquiry') {
      await page.screenshot({ path: info.outputPath(`story-${chapter.id}.png`) })
    }
  }

  const first = page.locator('#chapter-methods')
  await first.scrollIntoViewIfNeeded()
  await expect(page.locator('.story-scene-image.active')).toHaveAttribute('src', '/media/forest-detail.webp')
  expect(errors).toEqual([])
})

test('reduced motion, a deep chapter link and returning from a learning task preserve access', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1#chapter-inquiry')
  const section = page.locator('#chapter-inquiry')
  await expect(section.locator('.story-chapter-copy h2')).toBeInViewport()
  await expect(page.locator('.story-scene-image.active')).toHaveAttribute('src', '/media/forest-canopy.webp')
  expect(await page.locator('.story-scene-image.active').evaluate(element => getComputedStyle(element).transform)).toBe('none')
  await section.locator('.story-button').focus()
  await page.keyboard.press('Enter')
  expect(new URL(page.url()).pathname).toBe('/')
  await expect(section.locator('.page-heading h3')).toContainText('专题探究')
  await page.locator('.story-index a').nth(2).click()
  await expect(page).toHaveURL(/#chapter-inquiry$/)
  await expect(page.locator('#chapter-inquiry .story-chapter-copy h2')).toBeInViewport()
  await expect(page.locator('.story-scene-image.active')).toHaveAttribute('src', '/media/forest-canopy.webp')
})
