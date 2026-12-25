import type { Locator } from '@playwright/test'
import { expect, test, type Page } from './student'

async function drag(page: Page, target: Locator, from: number, to: number, y = .5, up = 0) {
  await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const box = (await target.boundingBox())!
  const point = (t: number) => ({
    x: box.x + box.width * (from + (to - from) * t),
    y: box.y + box.height * y - up * t,
  })
  if (test.info().project.use.hasTouch) {
    // Chromium 的真实触摸事件链能检验浏览器是否接管了纵向滚动。
    const session = await page.context().newCDPSession(page)
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] })
    for (let i = 1; i <= 6; i++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(i / 6)] })
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await session.detach()
  } else {
    await page.mouse.move(point(0).x, point(0).y)
    await page.mouse.down()
    await page.mouse.move(point(1).x, point(1).y, { steps: 6 })
    await page.mouse.up()
  }
  return box
}

test('山货移出投放区不计入辨认，插图空白处保留触屏滚动', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'reduce' })
  await page.goto('/?demo=1#experience-02')
  const tray = page.locator('#scene-02 .harvest-desk')
  const tea = tray.getByRole('button',{name:'茶树',exact:true})
  await drag(page, tea.locator('.goods-grip'), .5, 2.25)
  await expect(page.locator('.goods-float')).toHaveCount(0)
  await expect(tray.getByRole('navigation')).toContainText('已辨认 0 / 6')
  await expect(page.locator('#scene-02 .field-note-strip button')).toBeDisabled()
  if (test.info().project.use.hasTouch) {
    const before = await drag(page, tea, .55, .56, .6, 120)
    await expect.poll(async () => (await tea.boundingBox())!.y).toBeLessThan(before.y - 30)
    await tea.tap()
  } else await tea.click()
  await expect(tea).toHaveAttribute('aria-pressed','true')
  await tray.getByRole('button',{name:'嫩芽或嫩笋'}).press('Enter')
  await expect(tray.getByRole('button',{name:'天目青顶'})).toHaveAttribute('aria-pressed','true')
  await expect(tray.getByRole('navigation')).toContainText('已辨认 1 / 6')
})

test('在照片上拖动分界线，滑杆与手记同步，触屏仍可纵向滚动', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1#experience-07')
  const scene = page.locator('#scene-07')
  const photos = scene.locator('.photo-wipe')
  const slider = scene.getByRole('slider', { name: '拖动影像分界线' })
  await expect(slider).toHaveValue('50')
  await drag(page, photos, .5, .75)
  await expect(slider).toHaveValue('75')
  await expect(scene.locator('.field-note-strip')).toContainText('围栏')
  await scene.locator('.folio-work').screenshot({ path: info.outputPath('photo.png') })
  await slider.press('ArrowLeft')
  await expect(slider).toHaveValue('74')
  if (test.info().project.use.hasTouch) {
    const before = await drag(page, photos, .5, .51, .7, 120)
    await expect.poll(async () => (await photos.boundingBox())!.y).toBeLessThan(before.y - 30)
    await expect(slider).toHaveValue('74')
  } else {
    await drag(page, photos, .74, -.05)
    await expect(slider).toHaveValue('0')
  }
})

test('鞭尖越过林缘后才提示越界，再往前才能看到新笋', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?demo=1#experience-09')
  const scene = page.locator('#scene-09')
  const soil = scene.getByRole('img', { name: '竹林边界与地下竹鞭生长剖面' })
  const slider = scene.getByRole('slider', { name: '拖动观察竹鞭越界' })
  const note = scene.locator('.field-note-strip')
  await slider.press('ArrowRight')
  await slider.press('ArrowRight')
  await expect(slider).toHaveValue('52')
  await expect(note).toContainText('仍在竹林一侧')
  await slider.press('ArrowRight')
  await expect(slider).toHaveValue('53')
  await expect(note).toContainText('还看不到新笋')
  await drag(page, soil, .52, .86, .7)
  await expect(note).toContainText('新笋破土')
  await scene.locator('.folio-work').screenshot({ path: info.outputPath('bamboo.png') })
  await note.getByRole('button', { name: '记入手记' }).click()
  await expect(note.getByRole('button')).toHaveText('已记入手记')
  await drag(page, soil, .86, .22, .7)
  await expect(note).toContainText('仍在竹林一侧')
  await expect(note.getByRole('button')).toBeEnabled()
})
