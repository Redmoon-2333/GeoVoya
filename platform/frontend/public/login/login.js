const form = document.querySelector('#entry-form')
const heading = document.querySelector('#entry-title')
const username = document.querySelector('#username')
const password = document.querySelector('#password')
const submit = document.querySelector('#enter')
const alternate = document.querySelector('#switch-mode')
const visibility = document.querySelector('#visibility')
const message = document.querySelector('#message')
const params = new URLSearchParams(location.search)
let registering = params.get('mode') === 'register'
let pending = false

function destination() {
  const value = params.get('next') || '/'
  try {
    const target = new URL(value, location.origin)
    if (!value.startsWith('/') || target.origin !== location.origin || /^\/(?:login|api)(?:\/|$)/.test(target.pathname)) return '/'
    // An HTTP redirect carries the original fragment in the login page URL.
    if (!target.hash) target.hash = location.hash
    return target.href
  } catch { return '/' }
}

function showPassword(show) {
  password.type = show ? 'text' : 'password'
  visibility.setAttribute('aria-pressed', String(show))
  visibility.setAttribute('aria-label', show ? '隐藏密码' : '显示密码')
  document.querySelector('#eye-slash').toggleAttribute('hidden', !show)
}

async function enterCourse() {
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    try { sessionStorage.setItem('geovoya:unroll', String(Date.now())) } catch {}
    document.body.classList.add('departing')
    await new Promise(resolve => setTimeout(resolve, 480))
  }
  location.replace(destination())
}

function displayMode() {
  heading.textContent = registering ? '注册研学账号' : '登录研学账号'
  document.title = (registering ? '注册' : '登录') + ' · 天目寻境'
  form.action = '/api/v1/auth/' + (registering ? 'register' : 'login')
  username.minLength = registering ? 3 : 1
  if (registering) username.pattern = '[A-Za-z0-9_]{3,32}'
  else username.removeAttribute('pattern')
  username.placeholder = registering ? '3–32 位字母、数字或下划线' : '输入研学账号'
  password.minLength = registering ? 12 : 1
  password.placeholder = registering ? '设置 12–128 位密码' : '输入密码'
  password.autocomplete = registering ? 'new-password' : 'current-password'
  submit.firstElementChild.textContent = registering ? '注册并入山' : '登录并入山'
  document.querySelector('#switch-hint').textContent = registering ? '已有账号？' : '初次到访？'
  alternate.textContent = registering ? '返回登录' : '注册研学账号'
  const other = new URL(location.href)
  if (registering) other.searchParams.delete('mode')
  else other.searchParams.set('mode', 'register')
  alternate.href = other.href
}

alternate.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (pending) return
  history.replaceState(null, '', alternate.href)
  registering = !registering
  password.value = ''
  message.textContent = ''
  showPassword(false)
  displayMode()
  username.focus()
})
visibility.addEventListener('click', () => showPassword(password.type === 'password'))
form.addEventListener('submit', async event => {
  event.preventDefault()
  if (pending) return
  message.textContent = ''
  submit.disabled = pending = true
  try {
    if (!window.isSecureContext) throw new Error('请通过 HTTPS 使用课程账号。')
    const response = await fetch(form.action, {
      method:'POST', credentials:'same-origin', cache:'no-store',
      headers:{'Content-Type':'application/json', Accept:'application/json'},
      body:JSON.stringify({username:username.value.trim(), password:password.value})
    })
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('暂时连接不上账号服务，请重试。')
    const data = await response.json()
    if (!response.ok || !data.user) throw new Error(data.message || '登录未完成，请重试。')
    try { localStorage.setItem('geovoya:account-change', crypto.randomUUID()) } catch { /* Current window still navigates. */ }
    await enterCourse()
  } catch (error) {
    message.textContent = error instanceof TypeError ? '连接中断，请重试。' : error.message
  } finally { submit.disabled = pending = false }
})
displayMode()
fetch('/api/v1/auth/session', {credentials:'same-origin', cache:'no-store'})
  .then(r => r.ok ? r.json() : null)
  .then(session => { if (session?.user && !pending) location.replace(destination()) })
  .catch(() => { /* Allow a sign-in attempt after a temporary network failure. */ })
