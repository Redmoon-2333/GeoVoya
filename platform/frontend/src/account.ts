import { ref } from 'vue'
export type CourseUser = { id: string; username: string }
type Mode = 'register' | 'login' | 'profile'

declare global {
  interface Window {
    geovoyaRecordKey: (key: string) => string
    geovoyaAccountReady: Promise<CourseUser | null>
    geovoyaAccountChanged: () => void
  }
}

export const courseUser = ref<CourseUser | null>(null)
export const accountDialog = ref<Mode | null>(null)
export function recordKey(key: string) { return window.geovoyaRecordKey(key) }

export async function changeSession(mode: 'login' | 'register' | 'logout', data: Record<string, string>) {
  if (!window.isSecureContext) throw new Error('请通过 HTTPS 使用课程账号。')
  const response = await fetch('/api/v1/auth/' + mode, {
    method:'POST', credentials:'same-origin', cache:'no-store',
    headers: {'Content-Type':'application/json',Accept:'application/json'}, body:JSON.stringify(data),
  })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('暂时连接不上账号服务，请稍后重试。')
  }
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || '账号服务暂时不可用。')
  if (mode !== 'logout' && !result.user) throw new Error('账号服务未返回有效会话。')
  window.geovoyaAccountChanged()
}
