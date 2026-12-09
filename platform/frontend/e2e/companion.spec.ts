import { test, expect } from './student'
import { readFileSync } from 'node:fs'
import type { MethodQuestion } from '../src/course/methods'
const methods = JSON.parse(readFileSync(new URL('../src/course/identification.json', import.meta.url), 'utf8')) as { questions: MethodQuestion[]; default_route: string[] }

test('Xiaomu reacts, preserves real attempts and gives context-specific guidance', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/methods?demo=1')
  await expect(page.locator('.xiaomu-sprite')).toBeVisible()
  const q = methods.questions.find(q => q.question_id === methods.default_route[0])!
  const wrong = q.options.find(o => Array.isArray(q.answer_keys) && !q.answer_keys.includes(o.id))!
  await page.locator('.method-option').filter({ hasText: wrong.text }).locator('input').check()
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.xiaomu-reaction')).toHaveAttribute('data-reaction', 'encourage')
  await expect(page.locator('.xiaomu-reaction')).toContainText(q.hint_1)
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.xiaomu-reaction')).toContainText(q.hint_2)
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await page.getByRole('button', { name: '给我一点提示', exact: true }).click()
  await expect(page.locator('.guide-chat-message.guide').last()).toContainText('已尝试 2 次')
  await expect(page.locator('.guide-chat-message.guide').last()).toContainText(q.prompt)
  await page.getByRole('button', { name: '收起小目', exact: true }).click()
  if (Array.isArray(q.answer_keys)) for (const id of q.answer_keys) {
    await page.locator('.method-option').filter({ hasText: q.options.find(o => o.id === id)!.text }).locator('input').check()
  }
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.xiaomu-reaction')).toHaveAttribute('data-reaction', 'celebrate')
  await expect(page.locator('.xiaomu-reaction')).toContainText('Excellent')
  const bubble = await page.locator('.xiaomu-reaction').boundingBox()
  const avatar = await page.locator('.xiaomu-avatar').boundingBox()
  expect(bubble!.y + bubble!.height).toBeLessThan(avatar!.y)
  await page.screenshot({ path: info.outputPath('xiaomu-celebrate.png') })
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.xiaomu-reaction')).toHaveAttribute('data-reaction', 'proud')
  await page.getByRole('button', { name: '下一题', exact: true }).click()
  await expect(page.locator('.xiaomu-reaction')).toHaveCount(0)
  await page.reload()
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem(window.geovoyaRecordKey('geovoya:answer-history-v1')) || '[]'))
  expect(history).toHaveLength(4)
  expect(history.map((a: { correct: boolean }) => a.correct)).toEqual([false, false, true, true])
  expect(history[0].answer).toEqual([wrong.id])
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await expect(page.locator('.xiaomu-context')).toContainText('1 / 10')
  await page.screenshot({ path: info.outputPath('xiaomu-panel.png') })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(errors).toEqual([])
})

test('inline activities supply the active task instead of the home route', async ({ page }) => {
  await page.goto('/?demo=1')
  await page.locator('#chapter-methods .story-button').click()
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await expect(page.locator('.xiaomu-context')).toContainText('正在望闻问切')
  await page.getByRole('button', { name: '看看我的学习进度', exact: true }).click()
  await expect(page.locator('.guide-chat-message.guide')).toContainText('你正在望闻问切')
  await expect(page.locator('.guide-chat-message.guide')).toContainText(methods.questions[0]!.prompt)
})

test('unsaved observation is distinguished from a saved record and speech stays opt-in', async ({ page }) => {
  await page.goto('/explore?demo=1')
  await page.locator('#observation-fact').fill('画面中可见倒木，这是尚未保存的观察。')
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await page.getByRole('button', { name: '看看我的学习进度', exact: true }).click()
  await expect(page.locator('.guide-chat-message.guide')).toContainText('当前观察尚未保存')
  await expect(page.locator('.guide-chat-message.guide')).toContainText('已保存观察 0 条')
  if (await page.getByRole('button', { name: '开启小目语音', exact: true }).count()) {
    await expect(page.getByRole('button', { name: '开启小目语音', exact: true })).toHaveAttribute('aria-pressed', 'false')
  }
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(page.locator('.xiaomu-reaction')).toContainText('观察已保存')
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await page.getByRole('textbox', { name: '向小目提问' }).fill('我的进度如何？')
  await page.getByRole('button', { name: '发送问题', exact: true }).click()
  await expect(page.locator('.guide-chat-message.guide').last()).toContainText('已保存观察 1 条')
  await expect(page.locator('.guide-chat-message.guide').last()).not.toContainText('尚未保存')
})

test('reduced motion disables mascot jumps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/methods?demo=1')
  await page.locator('.method-option input').first().check()
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.xiaomu-avatar')).toHaveClass(/xiaomu-animated/)
  expect(await page.locator('.xiaomu-avatar').evaluate(el => getComputedStyle(el).animationName)).toBe('none')
})
