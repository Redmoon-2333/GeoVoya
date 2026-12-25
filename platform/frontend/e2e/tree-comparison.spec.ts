import { expect, test, studentStorageKey } from './student'

test('老大树王按两个自选点平移对照，原片和复拍计划可以分别回看', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion:'reduce' })
  await page.goto('/?demo=1#experience-07')
  const scene = page.locator('#experience-07')
  const desk = scene.locator('.tree-comparison')
  const wipe = desk.locator('.photo-wipe')
  const journal = scene.locator('.field-note-strip')
  const first = desk.getByRole('button',{name:'在历史影像上标记参照点'})
  const second = desk.getByRole('button',{name:'在团队记录上标记参照点'})
  const align = desk.getByRole('button',{name:'对齐标记'})
  const slider = desk.getByRole('slider',{name:'拖动影像分界线'})
  await expect(desk.getByRole('link',{name:'rheins · CC BY 3.0'})).toHaveAttribute('href',/^https:\/\/commons\.wikimedia\.org\//)
  await expect(desk).toContainText('研学团队实地拍摄')
  await expect(desk).toContainText('围栏内的树干与“老大树王”标牌')
  await expect(align).toBeDisabled()
  await expect(journal.getByRole('button')).toBeDisabled()
  const size = (await first.boundingBox())!
  const tap = { position:{x:size.width*.30,y:size.height*.90} }
  if (isMobile) await first.tap(tap)
  else await first.click(tap)
  await expect(desk.locator('.original').first()).toContainText('左下')
  await expect(align).toBeDisabled()
  await second.press('Enter')
  await second.press('Shift+ArrowRight')
  await second.press('ArrowDown')
  await align.press('Enter')
  await expect(slider).toBeFocused()
  await expect(desk.getByRole('status')).toContainText('团队照片已平移')
  await expect(journal).toContainText('历史影像画面左下、团队记录画面中央')
  await slider.press('ArrowRight')
  // 检查两个标记重叠且两层画幅不变，不能用改变树干宽度来制造对齐。
  const metrics = await wipe.evaluate(el => {
    const points = Array.from(el.querySelectorAll('.pin'), p => p.getBoundingClientRect())
    const layers = Array.from(el.querySelectorAll('img'), img => img.getBoundingClientRect())
    return {
      distance: Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y),
      change: Math.abs(layers[0].width-layers[1].width)+Math.abs(layers[0].height-layers[1].height),
      shift: layers[0].x-layers[1].x,
    }
  })
  expect(metrics.distance).toBeLessThan(1)
  expect(metrics.change).toBeLessThan(1)
  expect(metrics.shift).toBeLessThan(-10)
  const note = '两张照片里的围栏位置不同。树干宽窄也可能受拍摄位置影响。'
  const plan = '在围栏外找回原先的机位，记录离地高度和取景方向。'
  await desk.getByLabel('我选的参照物与观察').fill(note)
  await desk.getByLabel('复拍计划').fill(plan)
  await journal.getByRole('button',{name:'记入手记',exact:true}).click()
  const key = await studentStorageKey(page,'geovoya:tree-comparison-v1')
  const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!),key)
  expect(saved).toMatchObject({aligned:true, plan, observation:note})
  expect(saved.marks[1]).toEqual({x:55,y:51})
  await page.reload()
  await expect(journal.getByRole('button',{name:'已记入手记'})).toBeDisabled()
  await expect(desk.getByLabel('复拍计划')).toHaveValue(plan)
  await desk.getByRole('button',{name:'恢复原位'}).click()
  await expect(wipe.locator('.recent')).toHaveCSS('transform','matrix(1, 0, 0, 1, 0, 0)')
  await desk.getByRole('button',{name:'清除标记'}).click()
  await expect(align).toBeDisabled()
  await expect(desk.locator('.pin')).toHaveCount(0)
  await expect(desk.getByLabel('我选的参照物与观察')).toHaveValue(note)
  expect(await desk.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.goto('/?demo=1#experience-11')
  const record = page.locator('.field-journal')
  await expect(record).toContainText(note)
  await expect(record).toContainText(plan)
  await expect(record).toContainText('已按标记平移对照')
})
