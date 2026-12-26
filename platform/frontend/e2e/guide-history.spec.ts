import { expect, test, studentStorageKey, type Page } from './student'
import { readFile } from 'node:fs/promises'

const historyKey = 'geovoya:guide-conversations:demo:v1'
async function mockTeacher(page: Page, answer: string) {
  const inputs: any[] = []
  await page.route('**/api/v1/bootstrap', route => route.fulfill({ json: {} }))
  await page.route('**/api/v1/guide/config', route => route.fulfill({ json: { configured: true, key_saved: true, source: 'session', provider: 'chatECNU', model: 'ecnu-plus' } }))
  await page.route('**/api/v1/guide/ask', async route => {
    inputs.push(route.request().postDataJSON())
    await route.fulfill({ json: { mode: 'generative', answer, sources: ['植物观察知识卡'] } })
  })
  return inputs
}
async function ask(page: Page, text: string) {
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await page.getByRole('textbox', { name: '向小目提问' }).fill(text)
  await page.getByRole('button', { name: '发送问题', exact: true }).click()
  await expect(page.locator('.guide-chat-message.guide').last()).toBeVisible()
}

test('问候和后续问题均交给模型，第二轮携带第一轮对话', async ({ page }) => {
  const inputs = await mockTeacher(page, '你好，我是你的考察伙伴。')
  await page.goto('/methods?demo=1&question=W01')
  await ask(page, '小目，你好呀！')
  await expect(page.locator('.guide-chat-message.guide').last()).toContainText('我是你的考察伙伴')
  expect(inputs.map(input => input.question)).toEqual(['小目，你好呀！'])
  await page.getByRole('textbox', { name: '向小目提问' }).fill('你好，怎么测量胸径？')
  await page.getByRole('button', { name: '发送问题', exact: true }).click()
  await expect(page.locator('.guide-answer-mode')).toHaveCount(2)
  expect(inputs[1].question).toBe('你好，怎么测量胸径？')
  expect(inputs[1].history).toEqual([
    { role: 'user', content: '小目，你好呀！' },
    { role: 'assistant', content: '你好，我是你的考察伙伴。' },
  ])
})

test('teacher replies render Markdown safely and the fifth displayed question is H1', async ({ page }, info) => {
  const answer = '### 先分清两类信息\n\n**建议： ** 照片保留可见特征。\n\n- 观察叶形\n- 联系真实体验\n\n| 信息 | 来源 |\n| --- | --- |\n| 气味 | 现场感官 |\n\n`观察`\n\n```text\n** 保留代码空格 **\n```\n\n[课程](https://example.org/lesson)\n\n[危险](javascript:alert(1))\n\n<img src=x onerror="window.guideUnsafe=true">\n\n![远程图片](https://example.org/tracker.png)'
  const inputs = await mockTeacher(page, answer)
  await page.goto('/methods?demo=1&question=W01')
  await ask(page, '第五题我不会，讲一下相关的地理知识')
  const rendered = page.locator('.guide-chat-message.guide .guide-markdown')
  await expect(rendered.locator('strong')).toHaveText('建议：')
  await expect(rendered.locator('li')).toHaveCount(2)
  await expect(rendered.locator('table')).toHaveCount(1)
  await expect(rendered.locator('pre code')).toContainText('** 保留代码空格 **')
  await expect(rendered.locator('img, script, [onerror], a[href^="javascript:"]')).toHaveCount(0)
  await expect(rendered.getByRole('link', { name: '课程', exact: true })).toHaveAttribute('rel', 'noopener noreferrer')
  const methods = inputs[0].context.methods
  expect(methods.current_question.position).toBe(1)
  const fifth = methods.route_questions.find((q: { position: number }) => q.position === 5)
  expect(fifth.id).toBe('H01')
  expect(fifth.prompt).toContain('叶片的气味')
  expect(fifth.knowledge_cards.length).toBeGreaterThan(0)
  expect(JSON.stringify(methods)).not.toContain('answer_keys')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('teacher-markdown.png') })
})

test('dialogue survives reload, is reviewed in learning feedback and exports in full', async ({ page }, info) => {
  await mockTeacher(page, '我们先看**照片能提供什么**。\n\n照片能保留形状，真实气味需要在现场感受。')
  await page.goto('/methods?demo=1&question=H1')
  await ask(page, '第五题的知识点是什么？')
  await page.reload()
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await expect(page.locator('.guide-chat-message.guide strong')).toHaveText('照片能提供什么')
  await page.keyboard.press('Escape')
  await page.goto('/feedback?demo=1')
  await expect(page.locator('.guide-history-turn')).toHaveCount(1)
  await expect(page.locator('.guide-history-turn > summary')).toContainText('第 5 题')
  await page.locator('.guide-history-turn > summary').click()
  await expect(page.locator('.guide-history-body strong')).toContainText(['我的提问', '小目', '照片能提供什么'])
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出对话', exact: true }).click()
  const content = await readFile((await (await download).path())!, 'utf8')
  expect(content).toContain('第五题的知识点是什么')
  expect(content).toContain('真实气味需要在现场感受')
  expect(content).toContain('植物观察知识卡')
  await page.screenshot({ path: info.outputPath('feedback-conversation.png') })
})

test('failed questions remain distinguishable from answered conversations', async ({ page }) => {
  await mockTeacher(page, 'unused')
  await page.route('**/api/v1/guide/ask', route => route.fulfill({ status: 503, json: { message: '暂时断开，请重试。' } }))
  await page.goto('/methods?demo=1&question=W01')
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await page.getByRole('textbox', { name: '向小目提问' }).fill('这道题怎么理解？')
  await page.getByRole('button', { name: '发送问题', exact: true }).click()
  await expect(page.locator('.guide-panel [role="alert"]')).toContainText('暂时断开')
  await page.keyboard.press('Escape')
  await page.goto('/feedback?demo=1')
  await page.locator('.guide-history-turn > summary').click()
  await expect(page.locator('.guide-history-body')).toContainText('暂时断开')
  await expect(page.locator('.guide-history-body .guide-markdown')).toHaveCount(0)
})

test('all conversations are retained across pagination and service/demo histories stay separate', async ({ page }) => {
  await page.addInitScript(({ key, serviceKey }) => {
    const turns = Array.from({ length: 21 }, (_, i) => ({ id: `turn-${i}`, question: `历史提问 ${i + 1}`, answer: `讲解 ${i + 1}`, status: 'complete', created_at: '2026-11-13T00:00:00Z', task_title: '望闻问切', task_label: '', path: '/methods', question_id: null, sources: [] }))
    localStorage.setItem(key, JSON.stringify(turns))
    localStorage.setItem(serviceKey, JSON.stringify([{ ...turns[0], question: '服务模式的另一份对话' }]))
  }, { key: await studentStorageKey(page, historyKey), serviceKey: await studentStorageKey(page, 'geovoya:guide-conversations:service:v1') })
  await page.goto('/feedback?demo=1')
  await expect(page.locator('.guide-history-note')).toContainText('21 次提问')
  await expect(page.locator('.guide-history-turn')).toHaveCount(10)
  await expect(page.locator('.guide-history-turn > summary').first()).toContainText('历史提问 21')
  await page.locator('.guide-history-pagination').getByRole('button', { name: '下一页', exact: true }).click()
  await page.locator('.guide-history-pagination').getByRole('button', { name: '下一页', exact: true }).click()
  await expect(page.locator('.guide-history-turn')).toHaveCount(1)
  await expect(page.locator('.guide-history-turn > summary')).toContainText('历史提问 1')
  await expect(page.locator('.guide-conversations')).not.toContainText('服务模式的另一份对话')
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(window.geovoyaRecordKey(key))!).length, historyKey)).toBe(21)
})

test('旧后端的规则回答不能显示为 AI 对话，原问题可重试', async ({ page }) => {
  await mockTeacher(page, 'unused')
  await page.route('**/api/v1/guide/ask', route => route.fulfill({ json: {mode:'knowledge_pack',answer:'本地知识卡内容',sources:[]} }))
  await page.goto('/methods?demo=1&question=W01')
  await page.getByRole('button', {name:'打开小目导学',exact:true}).click()
  const input=page.getByRole('textbox',{name:'向小目提问'})
  await input.fill('为什么山上更凉？')
  await page.getByRole('button',{name:'发送问题',exact:true}).click()
  await expect(page.locator('.guide-panel [role="alert"]')).toContainText('小目暂时无法回答')
  await expect(input).toHaveValue('为什么山上更凉？')
  await expect(page.locator('.guide-answer-mode')).toHaveCount(0)
})

test('incomplete and damaged stored turns do not prevent feedback from opening', async ({ page }) => {
  await page.addInitScript(key => {
    localStorage.setItem(key, JSON.stringify([null, { id: 'interrupted', question: '刷新前未完成的提问', answer: '', status: 'pending' }]))
  }, await studentStorageKey(page, historyKey))
  await page.goto('/feedback?demo=1')
  await expect(page.locator('.guide-history-turn')).toHaveCount(1)
  await page.locator('.guide-history-turn > summary').click()
  await expect(page.locator('.guide-history-body')).toContainText('尚未收到回复')
  await expect(page.locator('.guide-history-turn > summary')).toContainText('时间未记录')
})
