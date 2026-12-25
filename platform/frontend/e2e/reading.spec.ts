import { expect, test } from './student'

test('卷目保留本页位置和已收录的观察，可以直接跳到专题或路线图', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1#experience-08')
  await page.locator('#cedar-view').fill('亭边的树冠有一处能看见天空。')
  await page.getByRole('button', { name: '收录全景观察', exact: true }).click()
  const trigger = page.getByRole('button', { name: '卷目', exact: true })
  const directory = page.getByRole('dialog', { name: '研学卷目' })
  await trigger.click()
  const here = directory.locator('a[aria-current]')
  await expect(here).toBeFocused()
  await expect(here).toContainText('有手记')
  await expect(here).toHaveAttribute('href', '#experience-08')
  await page.keyboard.press('Escape')
  await expect(directory).toBeHidden()
  await expect(trigger).toBeFocused()
  await trigger.click()
  await directory.locator('a[href="#activity-inquiry"]').click()
  await expect(directory).toBeHidden()
  await expect(page.locator('#activity-inquiry')).toBeVisible()
  await trigger.click()
  await directory.getByRole('link', { name: '查看研学路线图' }).click()
  await expect(page.locator('#route-paper')).toBeInViewport()
  await expect(page.locator('.chapter-rail')).toBeInViewport()
})

test('小屏浏览章节时，翻页和小目都不盖住操作区', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/?demo=1#scene-07')
    await expect(page.locator('.title-enter')).toBeInViewport()
    await page.locator('.title-enter').click()
    await expect(page.locator('#experience-07')).toBeVisible()
    await page.locator('.folio-steps .next').click()
    await expect(page.locator('#cedar-view')).toBeVisible()
    await page.evaluate(() => window.scrollTo(0, 580))
    await expect(page.locator('.chapter-rail')).toBeInViewport()
    const rail = (await page.locator('.chapter-rail').boundingBox())!
    let edge = 0
    for (const selector of ['.index-link', '.rail-items', '.folio-steps .previous', '.folio-steps .next', '.xiaomu-launcher']) {
      const box = (await page.locator(selector).boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(edge - 1)
      expect(box.y).toBeGreaterThanOrEqual(rail.y - 1)
      expect(box.y + box.height).toBeLessThanOrEqual(rail.y + rail.height + 1)
      edge = box.x + box.width
    }
    expect(edge).toBeLessThanOrEqual(width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})
