import { test, expect, studentStorageKey, type Page } from './student'
import { readFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import type { MethodQuestion } from '../src/course/methods'
const methods = JSON.parse(readFileSync(new URL('../src/course/identification.json', import.meta.url), 'utf8')) as { questions: MethodQuestion[]; default_route: string[]; case_tabs: { name: string; questions: string[] }[] }

async function correctAnswer(page: Page, q: MethodQuestion) {
  if (Array.isArray(q.answer_keys)) {
    for (const key of q.answer_keys) {
      const label = page.locator('.method-option').filter({ hasText: q.options.find(o => o.id === key)!.text })
      await label.locator('input').check()
    }
  } else {
    for (const [key, value] of Object.entries(q.answer_keys)) await page.getByLabel(`配对${q.options.find(o => o.id === key)!.text}`, { exact: true }).selectOption(value)
  }
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.method-result')).toContainText('回答正确')
}

async function chooseTask(page:Page,q:MethodQuestion) {
  const list=page.locator('.method-task-list')
  if(!await list.evaluate(el=>(el as HTMLDetailsElement).open))await list.locator('summary').click()
  await list.getByRole('button',{name:new RegExp(q.prompt.replace(/[？。]/g,'.'))}).click()
}

test('the tenth observation awards a plant scroll with durable illustrated notes and an offline export', async ({page}, info)=>{
  const reduced = info.project.name.includes('mobile')
  await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'})
  await page.goto('/methods?demo=1')
  const toggle=page.getByRole('button',{name:'研学背包',exact:true})
  const bag=page.getByRole('dialog',{name:'研学背包',exact:true})
  await toggle.click()
  await expect(bag).toContainText('已完成 0 / 10 道')
  await expect(bag.getByRole('img',{name:/帆布考察背包/})).toHaveJSProperty('naturalWidth',840)
  await page.screenshot({path:info.outputPath('field-backpack.png')})
  await bag.getByRole('button',{name:'物产袋'}).click()
  await expect(bag).toContainText('已收藏 0 / 6 件')
  await page.keyboard.press('Escape')
  await expect(toggle).toBeFocused()
  const key=await studentStorageKey(page,'geovoya:methods-v3')
  await page.evaluate(({key,ids})=>{
    localStorage.setItem(key,JSON.stringify({completed_question_ids:ids,attempt_count:{},visited_card_ids:[]}))
  },{key,ids:methods.default_route.slice(0,-1)})
  const last=methods.questions.find(q=>q.question_id===methods.default_route.at(-1))!
  await page.goto('/methods?demo=1&question='+last.question_id)
  await page.reload()
  await correctAnswer(page,last)
  const invitation = page.locator('.reward-stage[open]')
  const receive = invitation.getByRole('button',{name:'收入研学背包'})
  await expect(receive).toBeFocused()
  await page.screenshot({path:info.outputPath('plant-reward.png')})
  await page.keyboard.press('Escape')
  await expect(invitation).toHaveCount(0)
  await page.reload()
  await toggle.click()
  await expect(bag).toContainText('通关礼待领取')
  await bag.getByRole('button',{name:'领取植物图鉴'}).click()
  await expect(receive).toBeFocused()
  await expect(invitation.locator('.reward-silk')).toHaveCSS('animation-name',reduced?'none':/open-leaf/)
  await receive.click()
  if(!reduced)await expect.poll(()=>page.locator('.reward-object').evaluate(el=>el.getAnimations().some(a=>a.playState==='running'))).toBe(true)
  await expect(invitation).toHaveCount(0)
  await expect(bag.getByRole('button',{name:'翻开植物图鉴'})).toBeFocused()
  await page.reload()
  await toggle.click()
  await bag.getByRole('button',{name:'翻开植物图鉴'}).click()
  const book=page.locator('.plant-bag[open]')
  await book.getByLabel('我的野外记录').fill('在古道观察枝叶的排列。')
  await book.locator('input[type=file]').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEOAF/oe+D+gAAAABJRU5ErkJggg==','base64')})
  await book.getByRole('button',{name:'保存本页'}).click()
  await expect(book.getByRole('status')).toContainText('已存入')
  await book.getByRole('button',{name:'返回研学背包'}).click()
  await expect(bag.getByRole('button',{name:'翻开植物图鉴'})).toBeFocused()
  await bag.getByRole('button',{name:'合上背包'}).click()
  // Earlier versions stored personal pages without a receipt.
  await page.evaluate(async()=>{
    const key=window.geovoyaRecordKey('plant-scroll')+':received'
    await new Promise<void>((resolve,reject)=>{
      const open=indexedDB.open('geovoya-field-notebooks',1)
      open.onsuccess=()=>{
        const db=open.result, tx=db.transaction('plants','readwrite')
        tx.objectStore('plants').delete(key)
        tx.oncomplete=()=>{db.close();resolve()}
        tx.onabort=()=>reject(tx.error)
      }
    })
  })
  await page.goto('/?demo=1#activity-methods')
  await toggle.click()
  await bag.getByRole('button',{name:'翻开植物图鉴'}).click()
  await expect(book.getByLabel('我的野外记录')).toHaveValue('在古道观察枝叶的排列。')
  const download=page.waitForEvent('download')
  await book.getByRole('button',{name:'下载整卷图文'}).click()
  const html=await readFile((await (await download).path())!,'utf8')
  expect(html).toContain('在古道观察枝叶的排列。')
  expect(html).toContain('data:image/png;base64,')
  expect(html).toContain('S. Rae')
  await book.getByRole('button',{name:'添加植物'}).click()
  await book.getByLabel('我的野外记录').fill('待鉴定的林下植物')
  await page.keyboard.press('Escape')
  await expect(book.getByRole('button',{name:'继续编辑'})).toBeFocused()
  await book.getByRole('button',{name:'继续编辑'}).click()
  await expect(book.getByLabel('我的野外记录')).toHaveValue('待鉴定的林下植物')
  await book.getByRole('button',{name:'柳杉',exact:true}).click()
  await book.getByRole('button',{name:'舍弃未保存修改并切换页面'}).click()
  await expect(book.getByLabel('我的野外记录')).toHaveValue('在古道观察枝叶的排列。')
  await book.getByRole('button',{name:'添加植物'}).click()
  await book.getByLabel('我的野外记录').fill('决定舍弃的草稿')
  await book.getByRole('button',{name:'合上图鉴'}).click()
  await book.getByRole('button',{name:'舍弃未保存修改并合上图鉴'}).click()
  await expect(book).toHaveCount(0)
  // The same browser retains IndexedDB when another learner signs in.
  await page.request.post('/api/v1/auth/logout',{data:{}})
  const account=await page.request.post('/api/v1/auth/register',{data:{username:'student_'+randomUUID().slice(0,8), password:randomUUID()}})
  expect(account.ok()).toBeTruthy()
  await page.reload()
  await toggle.click()
  await expect(bag).toContainText('已完成 0 / 10 道')
  await expect(book.getByLabel('我的野外记录')).toHaveCount(0)
})

test('the backpack displays a product collected from the actual bamboo tray', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/?demo=1#experience-02')
  const tray=page.locator('.harvest')
  await tray.getByRole('button',{name:'天目青顶'}).click()
  await page.getByRole('button',{name:'收藏这件物产'}).click()
  await page.getByRole('button',{name:'研学背包',exact:true}).click()
  const pack=page.getByRole('dialog',{name:'研学背包',exact:true})
  await pack.getByRole('button',{name:'物产袋'}).click()
  await expect(pack).toContainText('已收藏 1 / 6 件')
  await expect(pack.locator('.product-tags li')).toHaveCount(1)
  await expect(pack.locator('.product-tags li')).toContainText('天目青顶')
  await expect(pack.locator('.product-tags svg')).toBeVisible()
  await pack.getByRole('link',{name:'回到临安竹匾'}).click()
  await expect(pack).not.toBeVisible()
  await expect(tray).toBeVisible()
})

test('all package questions grade correctly, complete the default route and persist', async ({ page }, info) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message))
  await page.goto('/methods?demo=1')
  await expect(page.getByRole('heading', { name: '01 望闻问切', exact: true })).toBeVisible()
  expect(await page.locator('.method-option input').first().evaluate(el => el.getBoundingClientRect().width)).toBe(17)
  expect(await page.locator('.method-option').first().evaluate(el => el.getBoundingClientRect().height)).toBeLessThan(120)
  await expect(page.getByRole('button', { name: /完成入门学习后解锁图鉴/ })).toBeDisabled()
  for (const id of methods.default_route) {
    const q = methods.questions.find(q => q.question_id === id)!
    await chooseTask(page,q)
    await correctAnswer(page, q)
  }
  await expect(page.locator('.methods-progress')).toContainText('10 / 10')
  await page.getByRole('button',{name:'稍后领取'}).click()
  await page.getByRole('button', { name: '打开方法图鉴', exact: true }).click()
  await expect(page.locator('.method-atlas')).toBeVisible()
  await page.locator('.method-atlas').getByRole('button', { name: /根系怎么观察/ }).click()
  await expect(page.locator('#method-card-title')).toContainText('根系怎么观察')
  await page.locator('dialog:not(.method-image-dialog) .method-image-button').first().click()
  await expect(page.locator('.method-image-dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('#method-card-title')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('.method-cases > summary').click()
  for (const route of methods.case_tabs) {
    await page.locator('.methods-tabs').getByRole('button', { name: route.name, exact: true }).click()
    for (const id of route.questions) {
      const q = methods.questions.find(q => q.question_id === id)!
      await chooseTask(page,q)
      await correctAnswer(page, q)
      for (const img of await page.locator('.method-images img:visible').all()) {
        await expect(img).toHaveJSProperty('complete', true)
        expect(await img.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
        expect(await img.evaluate(el => getComputedStyle(el).objectFit)).toBe('contain')
      }
    }
  }
  await page.reload()
  await expect(page.locator('.methods-progress')).toContainText('10 / 10')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem(window.geovoyaRecordKey('geovoya:methods-v3'))!).completed_question_ids.length)).toBe(26)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出学习记录', exact: true }).click()
  expect(await readFile((await (await download).path())!, 'utf8')).toContain('已完成')
  await page.goto('/feedback?demo=1'); await expect(page.locator('.process-counts')).toContainText('入门题 10 / 10')
  await expect(page.locator('.feedback-summary')).toContainText('基础任务')
  await page.screenshot({ path: info.outputPath('method-progress.png'), fullPage: true })
  expect(errors).toEqual([])
})

test('wrong answers reveal guidance, multi-choice requires exact matches, labels and zoom stay visible', async ({ page }, info) => {
  await page.goto('/methods?demo=1')
  await page.locator('.method-option input').nth(1).check()
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.method-result')).toContainText(methods.questions[0]!.hint_1)
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.method-cards')).toHaveAttribute('open', '')
  await expect(page.locator('.method-cards')).toContainText('柳杉')
  await expect(page.locator('.media-kind').first()).toHaveText('外部参考照片 · 非本次实拍')
  await page.getByRole('button', { name: '放大柳杉整株参考', exact: true }).click()
  await expect(page.locator('.method-image-dialog')).toBeVisible()
  await expect(page.locator('.method-image-dialog')).toContainText('Luis Miguel')
  await page.keyboard.press('Escape')
  if (!await page.locator('.method-task-list').evaluate(el => (el as HTMLDetailsElement).open)) await page.locator('.method-task-list > summary').click()
  await page.locator('.method-steps button').nth(3).click()
  await page.locator('.method-option input').nth(1).check()
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.method-result')).toContainText('再观察一下')
  await page.locator('.method-option input').nth(2).check(); await page.locator('.method-option input').nth(3).check()
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.method-result')).toContainText('回答正确')
  await page.locator('.method-steps button').last().click()
  await expect(page.locator('.media-kind').first()).toHaveText('AI生成材质类比 · 非真实叶片')
  await expect(page.locator('.method-task')).not.toContainText('识别为')
  await page.screenshot({ path: info.outputPath('method-task.png'), fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
