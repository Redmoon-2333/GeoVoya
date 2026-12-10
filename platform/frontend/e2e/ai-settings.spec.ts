import { expect, test, type Page } from './student'

async function backend(page: Page) {
  let savedKey = '', model = 'ecnu-plus'
  const asks: Record<string, unknown>[] = [], saves: { api_key: string | null; model: string }[] = []
  const status = () => ({ configured: !!savedKey, key_saved: !!savedKey, source: savedKey ? 'session' : 'none', provider: 'chatECNU', model, base_url: 'https://chat.ecnu.edu.cn/open/api/v1' })
  await page.route('**/api/v1/bootstrap', route => route.fulfill({ json: {} }))
  await page.route('**/api/v1/guide/config', async route => {
    const method = route.request().method()
    if (method === 'PUT') {
      const input = route.request().postDataJSON()
      saves.push(input)
      if (input.api_key === 'invalid-test-key') return route.fulfill({ status: 502, json: { message: 'API Key 无效或已过期，请重新获取令牌。' } })
      savedKey = input.api_key || savedKey; model = input.model
    }
    if (method === 'DELETE') savedKey = ''
    await route.fulfill({ json: status() })
  })
  await page.route('**/api/v1/guide/config/models', route => route.fulfill({ json: { models: ['ecnu-plus', 'ecnu-max', 'school-test-model'] } }))
  await page.route('**/api/v1/guide/ask', async route => {
    asks.push(route.request().postDataJSON())
    if (!savedKey) return route.fulfill({status:503, json:{message:'课程 AI 尚未配置，请联系课程老师。'}})
    await route.fulfill({ json: { mode: 'generative', answer: '这是依据当前学习记录给出的 AI 回答。', sources: ['本机学习记录'], matched_card_id: null } })
  })
  return { asks, saves }
}
async function openSettings(page: Page) {
  await page.getByRole('button', { name: '打开小目导学', exact: true }).click()
  await page.getByRole('button', { name: 'AI 设置', exact: true }).click()
  await expect(page.getByRole('button', { name: '返回对话', exact: true })).toBeEnabled()
}

test('a school key enables AI for local learning records and is never persisted in browser storage', async ({ page }, info) => {
  const api = await backend(page)
  await page.goto('/methods?demo=1')
  await openSettings(page)
  const key = page.getByLabel('API Key', { exact: true })
  await expect(key).toHaveAttribute('type', 'password')
  await key.fill('test-key-ui-only')
  await page.getByRole('button', { name: '获取可用模型', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('3 个模型')
  await page.getByLabel('模型', { exact: true }).fill('ecnu-max')
  await page.getByRole('button', { name: '测试并启用', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('AI 已启用')
  await expect(key).toHaveValue('')
  await expect(page.locator('.guide-service-bar')).toContainText('ecnu-max')
  const stored = await page.evaluate(() => [...Object.values(localStorage), ...Object.values(sessionStorage)].join('\n'))
  expect(stored).not.toContain('test-key-ui-only')
  expect(api.saves[0]).toEqual({ api_key: 'test-key-ui-only', model: 'ecnu-max' })
  await page.screenshot({ path: info.outputPath('chatecnu-connected.png') })
  await page.getByRole('button', { name: '返回对话', exact: true }).click()
  await page.getByRole('button', { name: '看看我的学习进度', exact: true }).click()
  await expect(page.locator('.guide-chat-message.guide')).toContainText('AI 回答')
  await expect(page.locator('.guide-answer-mode')).toHaveText('AI 导学')
  expect(api.asks[0]!.data_mode).toBe('local')
  expect(api.asks[0]!.context).toHaveProperty('records')
  expect(api.asks[0]).not.toHaveProperty('api_key')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('failed connection preserves the key input and allows correction', async ({ page }) => {
  await backend(page)
  await page.goto('/?demo=1')
  await openSettings(page)
  const key = page.getByLabel('API Key', { exact: true })
  await key.fill('invalid-test-key')
  await page.getByRole('button', { name: '测试并启用', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('无效或已过期')
  await expect(key).toHaveValue('invalid-test-key')
  await expect(page.locator('.guide-service-bar')).toContainText('AI 未配置')
  await key.fill('corrected-test-key')
  await page.getByRole('button', { name: '测试并启用', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('连接成功')
})

test('reload reuses the server session, model changes retain the key, and questions report errors after key removal', async ({ page }) => {
  const api = await backend(page)
  await page.goto('/methods?demo=1')
  await openSettings(page)
  await page.getByLabel('API Key', { exact: true }).fill('transient-test-key')
  await page.getByRole('button', { name: '测试并启用', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('连接成功')
  await page.reload()
  await openSettings(page)
  await expect(page.getByLabel('API Key', { exact: true })).toHaveValue('')
  await expect(page.getByLabel('API Key', { exact: true })).toHaveAttribute('placeholder', /已保存/)
  await page.getByLabel('模型', { exact: true }).fill('ecnu-max')
  await page.getByRole('button', { name: '测试并启用', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('连接成功')
  expect(api.saves[1]).toEqual({ api_key: null, model: 'ecnu-max' })
  await page.getByRole('button', { name: '移除 Key', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Key 已移除')
  await expect(page.locator('.guide-service-bar')).toContainText('AI 未配置')
  await page.getByRole('button', { name: '返回对话', exact: true }).click()
  await page.getByRole('button', { name: '看看我的学习进度', exact: true }).click()
  await expect(page.locator('.guide-panel [role="alert"]')).toContainText('AI 尚未配置')
  await expect(page.locator('.guide-answer-mode')).toHaveCount(0)
  expect(api.asks).toHaveLength(1)
})

test('settings explain a missing backend and remain usable at 320px', async ({ page }, info) => {
  await page.route(/\/api\/v1\/(bootstrap|guide\/config)$/, route => route.fulfill({ status: 503, json: { message: 'AI 服务尚未连接，请启动项目后端，再重试。' } }))
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/methods?demo=1')
  await openSettings(page)
  await expect(page.getByRole('alert')).toContainText('启动项目后端')
  await page.getByLabel('API Key', { exact: true }).fill('test-key-retained')
  await page.getByRole('button', { name: '显示 API Key', exact: true }).click()
  await expect(page.getByLabel('API Key', { exact: true })).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: '隐藏 API Key', exact: true }).click()
  await page.getByRole('button', { name: '测试并启用', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('启动项目后端')
  await expect(page.getByLabel('API Key', { exact: true })).toHaveValue('test-key-retained')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('chatecnu-settings-320.png') })
})
