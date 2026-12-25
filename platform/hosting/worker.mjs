// Sites runs this module on the server. Runtime credentials never reach the browser.
import { currentUser, handleAccount } from './accounts.mjs'
import { isLoginDocument, isPublicAsset, loginRequired } from './course-access.mjs'
import { systemPrompt, knowledgeCards, indexHtml, loginHtml } from './course-data.mjs'

const BASE = 'https://chat.ecnu.edu.cn/open/api/v1'
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {}
const list = value => Array.isArray(value) ? value : []
const requests = new Map()
// Populated by prepare.mjs for the Sites course build only.
const courseMaps = {}

export function tutoringFocus(question, context) {
  const methods = object(context.methods), route = list(methods.route_questions)
  const match = question.match(/第\s*([0-9一二三四五六七八九十两〇零]+)\s*(?:道)?题/)
  if (match) {
    const digits = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
    const n = match[1]
    const position = /^\d+$/.test(n) ? Number(n) : n.includes('十') ? (digits[n.split('十')[0]] || 1) * 10 + (digits[n.split('十')[1]] || 0) : digits[n]
    const found = route.find(q => q.position === position) || (methods.current_question?.position === position ? methods.current_question : null)
    return found ? { ...found, selected_by: 'student_question' } : { position, unavailable: true }
  }
  const explicit = question.match(/\b[A-Z][0-9]{1,2}\b/i)?.[0].toUpperCase()
  return route.find(q => q.id === explicit) || methods.current_question || null
}

function bounded(value, budget = { left: 40000 }, depth = 0) {
  if (depth > 8 || budget.left <= 0) return '[片段未附带]'
  if (typeof value === 'string') {
    const text = value.slice(0, Math.min(3000, budget.left)); budget.left -= text.length
    return text.length < value.length ? `${text}[片段]` : text
  }
  if (Array.isArray(value)) return value.slice(0, 30).map(item => bounded(item, budget, depth + 1))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).slice(0, 40).map(([key, item]) => [key, bounded(item, budget, depth + 1)]))
  return value
}

async function readInput(request) {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new Error('format')
  const reader = request.body?.getReader(), chunks = []; let size = 0
  if (!reader) throw new Error('empty')
  for (;;) {
    const { value, done } = await reader.read(); if (done) break
    size += value.byteLength
    if (size > 256000) { await reader.cancel(); throw new Error('large') }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size); let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  return object(JSON.parse(new TextDecoder().decode(bytes)))
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname
    if (path.startsWith('/api/v1/auth/')) return handleAccount(request, env.DB, env.GEOVR_INTERNAL_TEST_ACCOUNT)
    const configured = Boolean(env.GEOVR_AI_API_KEY?.trim())
    if (path === '/api/v1/health') return json({ status: 'ok', mode: 'sites', configured })
    if (isLoginDocument(path)) {
      if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405})
      return new Response(request.method === 'HEAD' ? null : loginHtml, {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
    }
    if (isPublicAsset(path)) {
      const asset = await env.ASSETS?.fetch(request)
      return asset && !asset.headers.get('Content-Type')?.includes('text/html') ? asset : new Response(null, {status:404})
    }
    if (!await currentUser(request, env.DB, env.GEOVR_INTERNAL_TEST_ACCOUNT)) return loginRequired(request)
    if (path.startsWith('/api/v1/field-maps/')) {
      const name = path.slice('/api/v1/field-maps/'.length)
      if (request.method !== 'GET' || !Object.hasOwn(courseMaps, name)) return json({ message: '地图不存在。' }, 404)
      return new Response(courseMaps[name](), { headers: {
        'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff', Vary: 'Cookie',
      } })
    }
    if (path === '/api/v1/bootstrap' && request.method === 'GET') return json({ mode: 'browser_local' })
    if (path === '/api/v1/guide/config' && request.method === 'GET') return json({ configured, key_saved: false, source: configured ? 'server' : 'none', provider: 'chatECNU', model: env.GEOVR_AI_MODEL || 'ecnu-plus', base_url: BASE })
    if (path === '/api/v1/guide/ask' && request.method === 'POST') {
      const origin = request.headers.get('origin')
      if ((origin && origin !== url.origin) || request.headers.get('sec-fetch-site') === 'cross-site') return json({ message: '请在课程网页中提问。' }, 403)
      if (!configured) return json({ message: '小目暂时无法回答，请稍后再试或联系老师。' }, 503)
      const client = request.headers.get('cf-connecting-ip') || request.headers.get('oai-authenticated-user-id')
      const now = Date.now()
      // Best-effort burst control per isolate, not a quota or durable billing limit.
      for (const [key, until] of requests) if (until < now) requests.delete(key)
      if (client && requests.get(client) > now) return json({ message: '小目正在回答，请稍等片刻再提问。' }, 429)
      if (client) requests.set(client, now + 30000)
      try {
        const data = await readInput(request), question = String(data.question || '').trim()
        if (!question || question.length > 1200) return json({ message: '请填写 1200 字以内的问题。' }, 422)
        const context = object(data.context), focus = tutoringFocus(question, context)
        const ordered = { current: context.current, tutoring_focus: focus, record_counts: context.record_counts, modules: context.modules, draft: context.draft, methods: context.methods, records: context.records, notes: context.notes, research: context.research, record_sources: { records: '当前浏览器提供的本机学习记录', draft: '当前尚未保存的编辑内容' } }
        const ranked = knowledgeCards.map(card => ({ card, score: card.keywords.filter(key => question.toLowerCase().includes(key.toLowerCase())).length })).sort((a, b) => b.score - a.score)
        const card = knowledgeCards.find(item => item.title === question) ?? (ranked[0]?.score ? ranked[0].card : null)
        const history = list(data.history).filter(m => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string').slice(-6).map(m => ({ role: m.role, content: m.content.slice(0, 4000) }))
        const response = await fetch(`${BASE}/chat/completions`, {
          method: 'POST', headers: { Authorization: `Bearer ${env.GEOVR_AI_API_KEY}`, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(25000),
          body: JSON.stringify({ model: env.GEOVR_AI_MODEL || 'ecnu-plus', messages: [{ role: 'system', content: systemPrompt }, ...history, { role: 'user', content: JSON.stringify({ question, learning_context: bounded(ordered), reviewed_course_material: card ? [card] : [] }) }], stream: false, thinking: { type: 'disabled' } }),
        })
        if (!response.ok) { await response.body?.cancel(); return json({ message: response.status === 429 ? '课程 AI 额度或调用频率暂受限制，请稍后重试。' : '小目暂时没有连上课程 AI，请稍后重试。' }, 502) }
        const payload = await response.json(), answer = payload?.choices?.[0]?.message?.content
        if (typeof answer !== 'string' || !answer.trim()) return json({ message: '这次未收到完整回答，请重新提问。' }, 502)
        const sources = [...new Set(['当前浏览器学习记录', ...list(focus?.knowledge_cards).flatMap(c => list(c.sources)), ...list(card?.sources)])].filter(s => typeof s === 'string')
        return json({ mode: 'generative', answer: answer.trim().slice(0, 6000), sources, matched_card_id: card?.id || null, question, page: data.page, node_id: data.node_id, theme_id: data.theme_id })
      } catch {
        return json({ message: '提问未完成，请检查输入或稍后重试。' }, 502)
      } finally { if (client) requests.set(client, Date.now() + 3000) }
    }
    if (path.startsWith('/api/')) return json({ message: '此接口未开放。' }, 404)
    if (env.ASSETS) {
      const asset = await env.ASSETS.fetch(request)
      if (asset.status !== 404) {
        const scoped = new Response(asset.body, asset)
        scoped.headers.set('Cache-Control', 'private, no-store')
        scoped.headers.append('Vary', 'Cookie')
        return scoped
      }
    }
    if (request.method === 'GET' && (request.headers.get('accept')?.includes('text/html') || path === '/')) return new Response(indexHtml, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', Vary: 'Cookie' } })
    return new Response('Not found', { status: 404 })
  },
}
