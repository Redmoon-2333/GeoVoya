import { test, expect, type Page } from './student'
import { mockGuideModel } from './guideModel'
import { readFile } from 'node:fs/promises'

async function dragFirstNote(page: Page, touch: boolean) {
  const board = page.locator('.sort-board')
  const handle = board.locator('.sort-handle').first()
  const target = board.getByRole('button', { name: '放入图丙' })
  await expect(handle).toBeVisible()
  await board.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  if (!touch) {
    await handle.dragTo(target)
    return
  }
  // 让移动端浏览器自行派发指针事件，验证手指拖动时页面不会夺走手势。
  const session = await page.context().newCDPSession(page)
  const start = (await handle.boundingBox())!
  const end = (await target.boundingBox())!
  const point = (box: typeof start) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(start)] })
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(end)] })
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await session.detach()
}

test('plant notes accept a drag, taps, keyboard and dropdowns in the same answer', async ({ page, hasTouch, browserName }, info) => {
  const requests = await mockGuideModel(page, '先找比例尺。')
  await page.goto('/methods?demo=1&question=L3')
  const handles = page.locator('.sort-handle')
  const selects = page.locator('.sort-board select')
  const check = page.getByRole('button', { name: '检查答案', exact: true })
  await expect(check).toBeDisabled()
  await expect(page.locator('.method-specimen .method-images figcaption strong')).toHaveText(['图甲 · 柳杉树皮参考', '图乙 · 柳杉成熟球果与种子', '图丙 · 柳杉枝叶参考'])
  await dragFirstNote(page, Boolean(hasTouch) && browserName === 'chromium')
  await expect(selects.nth(0)).toHaveValue('W-LS-LEAF-01')
  await expect(handles.nth(0)).toHaveAttribute('aria-pressed', 'false')

  if (hasTouch) {
    await handles.nth(1).tap()
    await expect(handles.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: '放入图甲' }).tap()
  } else {
    await handles.nth(1).click()
    await expect(handles.nth(1)).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: '放入图甲' }).click()
  }
  await expect(selects.nth(1)).toHaveValue('W-LS-BARK-01')
  await handles.nth(2).press('Enter')
  await expect(page.getByRole('button', { name: '放入图甲' })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Space')
  await expect(selects.nth(2)).toHaveValue('W-LS-CONE-01')
  await expect(check).toBeDisabled()
  await selects.nth(3).selectOption('W-LS-BARK-01')
  await check.click()
  await expect(page.locator('.method-result')).toContainText('右下角')
  await check.click()
  await expect(page.locator('.sort-board [aria-invalid=true]')).toHaveCount(1)
  await expect(selects.last()).toHaveAttribute('aria-invalid', 'true')

  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await page.getByRole('button', { name: '给我一点提示', exact: true }).click()
  await expect.poll(() => requests.length).toBe(1)
  const context = requests[0]!.context
  expect(context.draft?.data.answer).toMatchObject({ scale: 'W-LS-BARK-01' })
  expect(context.draft?.data.targets).toContainEqual({ id: 'W-LS-CONE-01', text: '图乙' })
  expect(JSON.stringify(context)).not.toContain('answer_keys')
  await page.getByRole('button', { name: '收起小目', exact: true }).click()
  await selects.last().selectOption('W-LS-CONE-01')
  await expect(page.locator('.method-result')).toHaveCount(0)
  await check.click()
  await expect(page.locator('.method-result')).toContainText('回答正确')
  await expect(page.locator('.sort-board')).toContainText('已归类 4 / 4')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: '关闭小目反馈', exact: true }).click()
  await page.locator('.sort-board').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await page.locator('.sort-board').screenshot({ path: info.outputPath('plant-sorting.png') })
  await page.reload()
  await expect(page.locator('.methods-progress')).toContainText('1 / 10')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出学习记录', exact: true }).click()
  const markdown = await readFile((await (await download).path())!, 'utf8')
  expect(markdown).toContain('可估测大小 → 图乙')
  expect(markdown).not.toContain('W-LS-CONE-01')
})
