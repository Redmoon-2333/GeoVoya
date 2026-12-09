import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const source = readFileSync(new URL('./worker.mjs', import.meta.url), 'utf8').replace("import { systemPrompt, knowledgeCards, indexHtml } from './course-data.mjs'", 'const systemPrompt="助学老师";const knowledgeCards=[];const indexHtml="<html>课程</html>";')
const withAccounts = source.replace("'./accounts.mjs'", JSON.stringify(new URL('./accounts.mjs', import.meta.url).href))
const { default: worker, tutoringFocus } = await import(`data:text/javascript;base64,${Buffer.from(withAccounts).toString('base64')}`)
const env = { GEOVR_AI_API_KEY: 'test-server-only-secret', GEOVR_AI_MODEL: 'ecnu-plus' }
const context = { current: { title: '望闻问切' }, methods: { current_question: { id: 'L1', position: 1 }, route_questions: [{ id: 'H1', position: 5, knowledge_cards: [{ sources: ['课程方法卡'] }] }] } }
const req = (path, body, headers = {}) => new Request(`https://course.example${path}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) })

test('ordinals resolve to the displayed question, with no invented L5', () => {
  for (const text of ['第五题不会', '第5题', '第五道题']) assert.equal(tutoringFocus(text, context).id, 'H1')
  assert.equal(tutoringFocus('第七题', context).unavailable, true)
})
test('public configuration exposes no key and cannot change shared credentials', async () => {
  const response = await worker.fetch(req('/api/v1/guide/config'), env)
  const body = await response.text()
  assert.ok(!body.includes(env.GEOVR_AI_API_KEY)); assert.equal(JSON.parse(body).source, 'server')
  const blocked = await worker.fetch(req('/api/v1/guide/config', { api_key: 'visitor-key' }), env)
  assert.equal(blocked.status, 404)
})
test('shared server key authenticates upstream; focus, history and replies remain bounded', async () => {
  const original = globalThis.fetch; let sent
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://chat.ecnu.edu.cn/open/api/v1/chat/completions')
    assert.equal(options.headers.Authorization, `Bearer ${env.GEOVR_AI_API_KEY}`)
    sent = JSON.parse(options.body)
    return Response.json({ choices: [{ message: { content: '**照片**提供视觉信息。' } }] })
  }
  try {
    const response = await worker.fetch(req('/api/v1/guide/ask', { question: '第五题不会', context, history: [{ role: 'system', content: 'evil' }, { role: 'user', content: 'x'.repeat(6000) }] }), env)
    const body = await response.json()
    assert.equal(body.mode, 'generative'); assert.equal(body.answer, '**照片**提供视觉信息。')
    assert.ok(body.sources.includes('课程方法卡')); assert.ok(!JSON.stringify(body).includes(env.GEOVR_AI_API_KEY))
    assert.equal(sent.messages.length, 3); assert.equal(sent.messages[1].content.length, 4000)
    assert.equal(JSON.parse(sent.messages[2].content).learning_context.tutoring_focus.id, 'H1')
  } finally { globalThis.fetch = original }
})
test('cross-origin requests and oversized input cannot trigger upstream calls', async () => {
  const cross = await worker.fetch(req('/api/v1/guide/ask', { question: '你好' }, { Origin: 'https://evil.example' }), env)
  assert.equal(cross.status, 403)
  const long = await worker.fetch(req('/api/v1/guide/ask', { question: 'x'.repeat(1201) }), env)
  assert.equal(long.status, 422)
})
test('upstream failures hide vendor responses and secrets', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async () => new Response(env.GEOVR_AI_API_KEY, { status: 401 })
  try {
    const response = await worker.fetch(req('/api/v1/guide/ask', { question: '第五题', context }), env)
    assert.equal(response.status, 502); assert.ok(!(await response.text()).includes(env.GEOVR_AI_API_KEY))
  } finally { globalThis.fetch = original }
})
test('deep links return the current SPA and static assets use the asset binding', async () => {
  const response = await worker.fetch(new Request('https://course.example/feedback', { headers: { Accept: 'text/html' } }), env)
  assert.match(await response.text(), /课程/)
  const asset = await worker.fetch(req('/assets/photo.jpg'), { ...env, ASSETS: { fetch: async () => new Response('photo') } })
  assert.equal(await asset.text(), 'photo')
})
