const COOKIE = 'geovoya_session'
const LIFETIME = 30 * 86400
const encoder = new TextEncoder()
const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('')
const unhex = value => Uint8Array.from(value.match(/../g), part => parseInt(part, 16))
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)))
const hash = async value => hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
const reply = (body, status = 200, headers = {}) => Response.json(body, {status, headers: {'Cache-Control':'no-store', ...headers}})
const fail = (status, message) => reply({message}, status)

async function verifier(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-512', salt:unhex(salt), iterations:100000}, key, 256)
  return hex(bits)
}

function equalDigest(a, b) {
  if (a.length !== b.length) return false
  let different = 0
  for (let i = 0; i < a.length; i++) different |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return different === 0
}

async function readCredentials(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return null
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let length = 0, text = ''
  try {
    for (;;) {
      const {value, done} = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > 4096) { await reader.cancel(); return null }
      text += decoder.decode(value, {stream:true})
    }
    return JSON.parse(text + decoder.decode())
  } catch { return null }
}

async function consumeLimit(db, key, now, limit) {
  const bucket = await hash(key)
  const row = await db.prepare(
    'INSERT INTO course_auth_limits(bucket,until,hits) VALUES (?,?,1) ON CONFLICT(bucket) DO UPDATE SET ' +
    'hits=CASE WHEN until<=? THEN 1 ELSE hits+1 END, until=CASE WHEN until<=? THEN excluded.until ELSE until END RETURNING hits'
  ).bind(bucket, now+600, now, now).first()
  return row.hits <= limit
}

async function tokenDigest(request) {
  const cookie = (request.headers.get('cookie') || '').split(';').map(part => part.trim())
    .find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1)
  return cookie && /^[0-9a-f]{64}$/.test(cookie) ? hash(cookie) : ''
}

export async function currentUser(request, db, internalEnabled) {
  const digest = await tokenDigest(request)
  if (!db || !digest) return null
  const row = await db.prepare('SELECT a.id,a.username FROM course_logins s JOIN course_accounts a ON a.id=s.account_id WHERE s.digest=? AND s.expires>?')
    .bind(digest, Math.floor(Date.now()/1000)).first()
  return row && (row.username !== '1' || internalEnabled === '1') ? row : null
}

export async function handleAccount(request, db, internalEnabled) {
  const url = new URL(request.url)
  const op = url.pathname.slice('/api/v1/auth/'.length)
  const secure = url.protocol === 'https:'
  if (!secure && !['localhost','127.0.0.1','[::1]'].includes(url.hostname)) return fail(403,'请通过 HTTPS 使用课程账号。')
  if (!db) return fail(503,'账号服务尚未配置。')
  const now = Math.floor(Date.now()/1000)
  const cookie = (value, age) => COOKIE+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':'')
  if (op === 'session' && request.method === 'GET') {
    return reply({user:await currentUser(request, db, internalEnabled)})
  }
  if (!['register','login','logout'].includes(op)) return fail(404,'未找到账号接口。')
  if (request.method !== 'POST') return fail(405,'请求方式无效。')
  const origin = request.headers.get('origin')
  if ((origin && origin !== url.origin) || request.headers.get('sec-fetch-site') === 'cross-site') return fail(403,'请在课程页面操作。')
  const input = await readCredentials(request)
  if (!input || typeof input !== 'object' || Array.isArray(input)) return fail(400,'请求格式无效。')
  const digest = await tokenDigest(request)
  if (op === 'logout') {
    if (digest) await db.prepare('DELETE FROM course_logins WHERE digest=?').bind(digest).run()
    return reply({user:null},200,{'Set-Cookie':cookie('',0)})
  }
  const username = typeof input.username === 'string' ? input.username.trim() : ''
  const password = input.password
  const internalLogin = op === 'login' && internalEnabled === '1' && username === '1'
  if (typeof password !== 'string' || !password || [...password].length > 128 ||
      (!internalLogin && (!/^[A-Za-z0-9_]{3,32}$/.test(username) || [...password].length < 12))) {
    return fail(422,'账号需为 3–32 位字母、数字或下划线，密码需为 12–128 个字符。')
  }
  const ip = request.headers.get('cf-connecting-ip') || 'unknown'
  await db.batch([
    db.prepare('DELETE FROM course_auth_limits WHERE until<=?').bind(now),
    db.prepare('DELETE FROM course_logins WHERE expires<=?').bind(now),
  ])
  if (!(await consumeLimit(db,op+':ip:'+ip,now,op==='register'?15:120)) ||
      !(await consumeLimit(db,op+':user:'+username.toLowerCase(),now,12))) {
    return fail(429,'尝试次数较多，请十分钟后再试。')
  }
  const token = random(32)
  const newDigest = await hash(token)
  let account
  if (op === 'register') {
    account = {id:random(16),username}
    const salt = random(16)
    const result = await db.batch([
      db.prepare('INSERT INTO course_accounts(id,username,salt,verifier) VALUES(?,?,?,?) ON CONFLICT(username) DO NOTHING')
        .bind(account.id,username,salt,await verifier(password,salt)),
      db.prepare('INSERT INTO course_logins(digest,account_id,expires) SELECT ?,id,? FROM course_accounts WHERE id=?')
        .bind(newDigest,now+LIFETIME,account.id)
    ])
    if (!result[0].meta.changes) return fail(409,'该账号已有人使用。')
  } else {
    const accountQuery = db.prepare('SELECT id,username,salt,verifier FROM course_accounts WHERE username=?').bind(username)
    let row = await accountQuery.first()
    if (internalLogin && !row && password === '1') {
      const salt = random(16)
      await db.prepare('INSERT INTO course_accounts(id,username,salt,verifier) VALUES(?,?,?,?) ON CONFLICT(username) DO NOTHING')
        .bind(random(16), username, salt, await verifier(password,salt)).run()
      row = await accountQuery.first()
    }
    const guess = await verifier(password,row?.salt || '00'.repeat(16))
    if (!row || !equalDigest(guess,row.verifier)) return fail(401,'账号或密码不正确。')
    account = {id:row.id,username:row.username}
    await db.prepare('INSERT INTO course_logins(digest,account_id,expires) VALUES(?,?,?)').bind(newDigest,account.id,now+LIFETIME).run()
  }
  if (digest) await db.prepare('DELETE FROM course_logins WHERE digest=?').bind(digest).run()
  return reply({user:account},op==='register'?201:200,{'Set-Cookie':cookie(token,LIFETIME)})
}
