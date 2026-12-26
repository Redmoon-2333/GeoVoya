import type { Locator } from '@playwright/test'
import { test, expect, studentStorageKey, type Page } from './student'

const open = '/#experience-02'
const button = (scope: Locator, name: string) => scope.getByRole('button', { name, exact:true })

async function expectDeskFits(desk: Locator) {
  await expect(desk).toBeVisible()
  expect(await desk.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true)
}

// 让把手、投放位置同时出现在视窗内，不依赖固定像素和桌面两栏布局。
async function deliver(page: Page, item: Locator, destination: Locator) {
  const grip = item.locator('.goods-grip')
  await expect(grip).toBeVisible()
  const middle = async (el: Locator) => {
    const box = (await el.boundingBox())!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  const midpoint = ((await middle(grip)).y + (await middle(destination)).y) / 2
  await page.evaluate(y => window.scrollBy({top:y - innerHeight / 2 - 55, behavior:'instant'}), midpoint)
  const a = await middle(grip), b = await middle(destination)
  const ghost = page.locator('.goods-float')
  if (test.info().project.use.hasTouch) {
    // 真实触摸事件链会经过浏览器滚动判定，不能只触发合成的 drop 事件。
    const session = await page.context().newCDPSession(page)
    try {
      await session.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[a] })
      for (let i = 1; i <= 6; i++) {
        const point = { x:a.x + (b.x-a.x)*i/6, y:a.y + (b.y-a.y)*i/6 }
        await session.send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[point] })
      }
      await expect(ghost).toBeVisible()
      await session.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] })
    } finally { await session.detach() }
  } else {
    await page.mouse.move(a.x,a.y)
    await page.mouse.down()
    await page.mouse.move(b.x,b.y,{steps:6})
    await expect(ghost).toBeVisible()
    await page.mouse.up()
  }
  await expect(ghost).toHaveCount(0)
}

test('取用部位选错后可以重试，已辨认山货和单件收藏按账号恢复', async ({ page }) => {
  await page.emulateMedia({ reducedMotion:'reduce' })
  await page.goto(open)
  const desk = page.locator('#experience-02 .harvest-desk')
  const progress = desk.getByRole('navigation')
  const tea = button(desk, '茶树')
  const journal = page.locator('#experience-02 .field-note-strip')
  await expect(progress.getByRole('button',{name:/分装三宝/})).toBeDisabled()
  await expect(progress.getByRole('button',{name:/山货簿/})).toBeDisabled()
  await expect(desk.getByRole('group',{name:'六种山货'}).getByRole('button')).toHaveCount(6)
  await expectDeskFits(desk)
  await deliver(page, tea, button(desk,'种子或种仁'))
  await expect(desk.getByRole('status')).toContainText('再看看')
  await expect(progress).toContainText('已辨认 0 / 6')
  await expect(journal.getByRole('button')).toBeDisabled()
  await expect(button(desk,'收藏这件物产')).toHaveCount(0)
  await deliver(page, tea, button(desk,'嫩芽或嫩笋'))
  await expect(progress).toContainText('已辨认 1 / 6')
  await expect(button(desk,'天目青顶')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(desk,'嫩芽或嫩笋')).toBeDisabled()
  await expect(journal).toContainText('茶树的嫩芽、嫩叶用于制茶')
  await button(desk,'收藏这件物产').press('Enter')
  await page.reload()
  await expect(button(desk,'已收藏到物产袋')).toBeDisabled()
  await expect(progress).toContainText('已辨认 1 / 6')
  await button(desk,'辨认下一件').press('Space')
  await expect(button(desk,'银杏')).toHaveAttribute('aria-pressed', 'true')

  const key = await studentStorageKey(page,'geovoya:linan-harvest-v1')
  const bag = await studentStorageKey(page,'geovoya:local-products')
  const values = await page.evaluate(keys => keys.map(k => localStorage.getItem(k)), [key,bag,'geovoya:linan-harvest-v1'])
  expect(JSON.parse(values[0]!)).toMatchObject({ found:[0], focus:3, verified:false })
  expect(JSON.parse(values[1]!)).toEqual([0])
  expect(values[2]).toBeNull()

  // 模拟旧存档里有重复编号，不能误解锁山货簿或连带删掉物产袋。
  await page.evaluate(k => {
    const prior = JSON.parse(localStorage.getItem(k)!)
    localStorage.setItem(k, JSON.stringify({ ...prior,found:[0,0],verified:true }))
  },key)
  await page.reload()
  await expect(progress).toContainText('已辨认 0 / 6')
  await expect(progress.getByRole('button',{name:/山货簿/})).toBeDisabled()
  await button(desk,'茶树').press('Enter')
  await button(desk,'嫩芽或嫩笋').press('Enter')
  await expect(button(desk,'已收藏到物产袋')).toBeDisabled()
})

test('分装时拒绝超量，标出错放的山货，复核并重来后保留整袋收藏和手记', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(open)
  const desk = page.locator('#experience-02 .harvest-desk')
  const progress = desk.getByRole('navigation')
  const journal = page.locator('#experience-02 .field-note-strip')
  const press = (name:string) => button(desk,name).press('Enter')
  // 用独立的课程答案核对 UI，不从产品的判定函数反向生成用例。
  for (const [tree,part,result] of [
    ['茶树','嫩芽或嫩笋','天目青顶'], ['山核桃树','种子或种仁','山核桃'],
    ['山茱萸','果实或果肉','药枣'], ['银杏','种子或种仁','白果'],
    ['猕猴桃藤','果实或果肉','猕猴桃'], ['竹','嫩芽或嫩笋','石笋干'],
  ]) {
    await press(tree)
    await press(part)
    await expect(button(desk,result)).toHaveAttribute('aria-pressed','true')
    await expect(journal).toContainText(result)
    if (tree === '茶树') await press('收藏这件物产')
    if (tree === '山核桃树') {
      await desk.locator('summary').press('Enter')
      await expect(desk.locator('details p')).toContainText('流失表土')
    }
  }
  await press('开始分装')
  await expect(desk).toBeFocused()
  await expect(button(desk,'核对清单')).toBeDisabled()
  await expectDeskFits(desk)
  await deliver(page, button(desk,'白果'), button(desk,'老三宝'))
  await expect(button(desk,'取回白果')).toBeVisible()
  for (const item of ['山核桃','石笋干']) {
    await press(item)
    await press('老三宝')
  }
  await press('天目青顶')
  await press('老三宝')
  await expect(desk.getByRole('status')).toContainText('已满')
  await expect(progress).toContainText('已分装 3 / 6')
  await expect(button(desk,'取回天目青顶')).toHaveCount(0)
  await page.reload()
  await expect(progress).toContainText('已分装 3 / 6')
  await expect(button(desk,'取回白果')).toBeVisible()
  await expect(button(desk,'天目青顶')).toHaveAttribute('aria-pressed','true')
  for (const item of ['天目青顶','药枣','猕猴桃']) {
    await press(item)
    await press('新三宝')
  }
  await press('核对清单')
  await expect(desk.getByRole('status')).toContainText('白果')
  await expect(desk.locator('.goods-item.needs-review')).toHaveCount(2)
  await expect(button(desk,'白果')).toContainText('再核对')
  await expect(button(desk,'天目青顶')).toContainText('再核对')
  await expect(progress.getByRole('button',{name:/山货簿/})).toBeDisabled()
  await press('取回白果')
  await expect(button(desk,'核对清单')).toBeDisabled()
  await press('天目青顶')
  await press('老三宝')
  await press('白果')
  await press('新三宝')
  await expect(desk.locator('.needs-review')).toHaveCount(0)
  await press('核对清单')
  await expect(progress).toContainText('两份清单已核对')
  await expect(button(desk,'老三宝')).toBeDisabled()
  await expect(button(desk,'新三宝')).toBeDisabled()
  await expectDeskFits(desk)
  await press('查看白果')
  await expect(journal).toContainText('老三宝有天目青顶、石笋干、山核桃')
  await expect(journal).toContainText('新三宝有白果、药枣、猕猴桃')
  await expect(journal).toContainText('白果取自银杏树下')
  await button(journal,'记入手记').press('Enter')
  await press('整份收入物产袋')
  await page.reload()
  await expect(progress).toContainText('两份清单已核对')
  await expect(button(desk,'六件山货都在物产袋里')).toBeDisabled()
  await expect(button(journal,'已记入手记')).toBeDisabled()
  await press('再调查一次')
  await press('保留进度')
  await expect(button(desk,'清空重来')).toHaveCount(0)
  await press('再调查一次')
  await press('清空重来')
  await expect(progress).toContainText('已辨认 0 / 6')
  await expect(journal).toContainText('白果取自银杏树下')
  await page.getByRole('button',{name:'研学背包',exact:true}).click()
  const pack = page.getByRole('dialog',{name:'研学背包'})
  await button(pack,'物产袋').click()
  await expect(pack).toContainText('已收藏 6 / 6 件')
  await expect(pack.locator('.product-tags li h4')).toHaveText(['天目青顶','石笋干','山核桃','白果','药枣','猕猴桃'])
  await pack.getByRole('link',{name:'回到临安山货簿'}).click()
  await expect(pack).not.toBeVisible()
  await page.goto('/#experience-11')
  await expect(page.locator('.field-journal')).toContainText('白果取自银杏树下')
})
