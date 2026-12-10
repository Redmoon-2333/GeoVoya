import { test, expect } from './student'
import { readFileSync } from 'node:fs'
import type { MethodQuestion } from '../src/course/methods'
import { mockGuideModel } from './guideModel'
const methods = JSON.parse(readFileSync(new URL('../src/course/identification.json', import.meta.url), 'utf8')) as { questions: MethodQuestion[]; default_route: string[] }

test('Xiaomu reacts, preserves real attempts and gives context-specific guidance', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  const requests = await mockGuideModel(page, '对照刚才的观察，再看一次枝条的排列。')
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
  await expect(page.locator('.guide-answer-mode')).toHaveText('AI 导学')
  expect(requests).toHaveLength(1)
  const context = requests[0]!.context.methods
  expect(context.attempt_count[q.question_id]).toBe(2)
  expect(context.current_question?.prompt).toBe(q.prompt)
  expect(context.recent_attempts.map(attempt => attempt.correct)).toEqual([false,false])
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
  const requests = await mockGuideModel(page, '从眼前的入门题开始观察。')
  await page.goto('/?demo=1#activity-methods')
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await expect(page.locator('.xiaomu-context')).toContainText('正在望闻问切')
  await page.getByRole('button', { name: '看看我的学习进度', exact: true }).click()
  await expect(page.locator('.guide-chat-message.guide')).toContainText('从眼前的入门题开始观察')
  const context = requests[0]!.context
  expect(context.current.path).toBe('/methods')
  expect(context.current.title).toBe('望闻问切')
  expect(context.methods.current_question?.id).toBe(methods.default_route[0])
})

test('unsaved observation is distinguished from a saved record and speech stays opt-in', async ({ page }) => {
  const requests = await mockGuideModel(page, '看看你刚刚记录的倒木。')
  await page.goto('/explore?demo=1')
  await page.locator('#observation-fact').fill('画面中可见倒木，这是尚未保存的观察。')
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await page.getByRole('button', { name: '看看我的学习进度', exact: true }).click()
  await expect(page.locator('.guide-answer-mode')).toHaveText('AI 导学')
  expect(requests[0]!.context.draft).toMatchObject({saved:false, data:{fact:'画面中可见倒木，这是尚未保存的观察。'}})
  expect(requests[0]!.context.record_counts.observations).toBe(0)
  if (await page.getByRole('button', { name: '开启小目语音', exact: true }).count()) {
    await expect(page.getByRole('button', { name: '开启小目语音', exact: true })).toHaveAttribute('aria-pressed', 'false')
  }
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(page.locator('.xiaomu-reaction')).toContainText('观察已保存')
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await page.getByRole('textbox', { name: '向小目提问' }).fill('我的进度如何？')
  await page.getByRole('button', { name: '发送问题', exact: true }).click()
  await expect(page.locator('.guide-answer-mode')).toHaveCount(2)
  expect(requests[1]!.context.record_counts.observations).toBe(1)
  expect(requests[1]!.context.draft?.saved).toBe(true)
  expect(requests[1]!.context.records.observations).toEqual([expect.objectContaining({fact:'画面中可见倒木，这是尚未保存的观察。'})])
})

test('reduced motion disables mascot jumps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/methods?demo=1')
  await page.locator('.method-option input').first().check()
  await page.getByRole('button', { name: '检查答案', exact: true }).click()
  await expect(page.locator('.xiaomu-avatar')).toHaveClass(/xiaomu-animated/)
  expect(await page.locator('.xiaomu-avatar').evaluate(el => getComputedStyle(el).animationName)).toBe('none')
})
