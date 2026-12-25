import { readFile } from 'node:fs/promises'
import { expect, test } from './student'

const link = 'https://www.720yun.com/vr/316jegtasf1'

test('问古杉从历史照片走进柳杉全景，观察记录与土样读数分别进入小组手记', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let visits = 0
  // 只替代外站响应，课程中的翻页、保存、恢复和导出走真实逻辑。
  await page.route('https://www.720yun.com/**', route => {
    visits++
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<p>柳杉衰退</p>' })
  })
  await page.goto('/?demo=1#experience-07')
  await page.locator('.folio-steps .next').click()
  const scene = page.locator('#experience-08')
  const tour = scene.getByRole('region', { name: '柳杉衰退全景导览' })
  const start = tour.getByRole('button', {name: '进入全景'})
  await expect(start).toBeVisible()
  await expect(tour.getByRole('link', { name: '单独打开' })).toHaveAttribute('href', link)
  await expect(tour.locator('iframe')).toHaveCount(0)
  expect(visits).toBe(0)
  await start.click()
  const player = tour.locator('iframe')
  await expect(player).toHaveAttribute('src', link)
  await expect(player.contentFrame().getByText('柳杉衰退')).toBeVisible()
  await expect(tour.getByRole('button', {name: '收起全景'})).toBeFocused()
  await tour.getByRole('button', {name: '收起全景'}).click()
  await expect(player).toHaveCount(0)
  await expect(start).toBeFocused()
  const field = scene.getByLabel('柳杉全景观察')
  const save = scene.getByRole('button',{name:'收录全景观察',exact:true})
  await field.fill('   ')
  await expect(save).toBeDisabled()
  const note = '亭畔枯杉，树冠右侧能看见天空，左侧的枝条被挡住。'
  await field.fill(note)
  await save.click()
  await expect(scene.getByRole('button',{name:'已收录全景观察'})).toBeDisabled()
  await scene.getByRole('button',{name:'800 m',exact:true}).click()
  await scene.getByRole('button',{name:'记入手记',exact:true}).click()
  await page.reload()
  await expect(field).toHaveValue(note)
  await start.click()
  await page.locator('.folio-steps .next').click()
  await expect(page.locator('#activity-inquiry')).toBeVisible()
  await expect(page.locator('iframe[title="柳杉衰退"]')).toHaveCount(0)
  await page.goto('/?demo=1#experience-11')
  const journal = page.locator('.field-journal')
  await expect(journal).toContainText(note)
  await expect(journal).toContainText('pH 5.23')
  const download = page.waitForEvent('download')
  await journal.getByRole('button', {name:'导出手记供小组交流'}).click()
  const text = await readFile(await (await download).path(), 'utf8')
  expect(text).toContain('全景观察 · ' + note)
  expect(text).toContain('pH 5.23')
})
