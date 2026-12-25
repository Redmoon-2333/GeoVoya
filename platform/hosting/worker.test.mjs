import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after } from 'node:test'
import { openAccountDatabase } from './ecs/accounts-sqlite.mjs'
const loginFiles = new URL('../frontend/public/login/', import.meta.url)
const loginHtml = readFileSync(new URL('index.html', loginFiles), 'utf8')
const source = readFileSync(new URL('./worker.mjs', import.meta.url), 'utf8').replace("import { systemPrompt, knowledgeCards, indexHtml, loginHtml } from './course-data.mjs'", () => 'const systemPrompt="助学老师";const knowledgeCards=[];const indexHtml="<html>课程</html>",loginHtml='+JSON.stringify(loginHtml)+';')
const withAccounts = source.replace(/'(\.\/(?:accounts|course-access)\.mjs)'/g, (_, file) => JSON.stringify(new URL(file, import.meta.url).href))
const { default: worker, tutoringFocus } = await import(`data:text/javascript;base64,${Buffer.from(withAccounts).toString('base64')}`)
const folder = await mkdtemp(join(tmpdir(), 'geo-gate-'))
const db = openAccountDatabase(join(folder,'accounts.sqlite3'),fileURLToPath(new URL('.',import.meta.url)))
after(async () => {db.close(); await rm(folder,{recursive:true})})
const env = { DB:db, GEOVR_AI_API_KEY: 'test-server-only-secret', GEOVR_AI_MODEL: 'ecnu-plus' }
const context = { current: { title: '望闻问切' }, methods: { current_question: { id: 'L1', position: 1 }, route_questions: [{ id: 'H1', position: 5, knowledge_cards: [{ sources: ['课程方法卡'] }] }] } }
let cookie = ''
const req = (path, body, headers = {}) => new Request(`https://course.example${path}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', cookie, ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) })
const registration = await worker.fetch(req('/api/v1/auth/register',{username:'course_reader',password:'a long test password'}),env)
assert.equal(registration.status,201)
cookie = registration.headers.get('set-cookie').split(';')[0]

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
test('greetings and progress questions each receive a live model reply or a configuration error', async t => {
  const upstream = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const messages = JSON.parse(options.body).messages
    const { question } = JSON.parse(messages.at(-1).content)
    return Response.json({ choices: [{ message: { content: '本轮回答：' + question } }] })
  })
  for (const question of ['你好呀', '我的进度怎么样？']) {
    const response = await worker.fetch(req('/api/v1/guide/ask', { question, context }), env)
    assert.equal(response.status, 200)
    const body = await response.json()
    assert.equal(body.mode, 'generative')
    assert.equal(body.answer, '本轮回答：' + question)
  }
  const noKey = await worker.fetch(req('/api/v1/guide/ask', { question: '你好' }), { DB: db })
  assert.equal(noKey.status, 503)
  assert.equal((await noKey.json()).answer, undefined)
  assert.equal(upstream.mock.callCount(), 2)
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
  const response = await worker.fetch(req('/feedback',null,{Accept:'text/html'}), env)
  assert.match(await response.text(), /课程/)
  const asset = await worker.fetch(req('/assets/photo.jpg'), { ...env, ASSETS: { fetch: async () => new Response('photo') } })
  assert.equal(await asset.text(), 'photo')
})

test('login is independent, and deep links, data and course assets require a real session', async () => {
  const guest = path => req(path,null,{cookie:''})
  const requested = []
  const assets = {fetch(request) {
    const path = new URL(request.url).pathname
    requested.push(path)
    if (path.endsWith('index.html') || path.endsWith('/')) return Response.redirect('https://course.example/login',307)
    const file = path.slice('/login/'.length)
    return new Response(readFileSync(new URL(file,loginFiles),'utf8'), {headers:{'Content-Type':file.endsWith('.js')?'text/javascript':'text/css'}})
  }}
  for (const path of ['/login','/login/','/login/index.html']) {
    const page = await worker.fetch(guest(path),{...env,ASSETS:assets})
    assert.equal(page.status,200)
    assert.equal(await page.text(),loginHtml)
  }
  for (const name of ['login.css','login.js']) {
    const path = '/login/' + name
    assert.ok(loginHtml.includes(path))
    const asset = await worker.fetch(guest(path),{...env,ASSETS:assets})
    assert.equal(asset.status,200)
    assert.equal(await asset.text(),readFileSync(new URL(name,loginFiles),'utf8'))
  }
  assert.deepEqual(requested,['/login/login.css','/login/login.js'])
  for (const path of ['/?study=quadrat','/lessons/mountain-weather/index.html']) {
    const next = await worker.fetch(guest(path),env)
    assert.equal(next.status,302)
    assert.equal(new URL(next.headers.get('location'),'https://course.example').searchParams.get('next'),path)
  }
  for (const path of ['/api/v1/bootstrap','/api/v1/guide/config','/api/v1/field-maps/reserve','/api/v1/field-maps/tea','/api/v1/field-maps/comparison','/assets/course.js','/lessons/mountain-weather/teaching-data.js']) {
    assert.equal((await worker.fetch(guest(path),env)).status,401)
  }
  const denied = await worker.fetch(req('/api/v1/bootstrap',null,{cookie:'tianmu_session=oldguest'}),env)
  assert.equal(denied.status,401)
  assert.match(denied.headers.get('cache-control'),/no-store/)
})
