import { test, expect } from '@playwright/test'

test('the real guide API receives task context, saved content and current drafts', async ({ page }) => {
  await page.goto('/explore')
  await page.locator('#observation-fact').fill('真实接口测试：画面中可见倒木。')
  await page.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(page.locator('.toast-notice')).toContainText('观察记录已保存')
  await page.locator('#observation-question').fill('这是尚未保存的疑问。')
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  const response = page.waitForResponse(r => r.url().endsWith('/guide/ask'))
  await page.getByRole('button', { name: '看看我的学习进度', exact: true }).click()
  const result = await response
  expect(result.status()).toBe(200)
  const input = result.request().postDataJSON()
  expect(input.context.current.path).toBe('/explore')
  expect(input.context.records).toBeUndefined()
  expect(input.context.draft.saved).toBe(false)
  expect(input.context.draft.data.fact).toContain('画面中可见倒木')
  expect(input.context.draft.data.question).toBe('这是尚未保存的疑问。')
  const reply = await result.json()
  expect(reply.mode).toBe('learning_context')
  await expect(page.locator('.guide-chat-message.guide')).toContainText('已保存观察 1 条')
  await expect(page.locator('.guide-chat-message.guide')).toContainText('当前观察尚未保存')
})
