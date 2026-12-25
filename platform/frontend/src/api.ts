import { demoMode, demoRequest } from './demo'

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (demoMode) return await demoRequest(path, options) as T
  return serverRequest<T>(path, options)
}

// AI settings can use the backend while learning records remain local in demo mode.
export async function serverRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  let response: Response
  try {
    response = await fetch(`/api/v1${path}`, {
      ...options,
      headers,
      credentials: 'same-origin',
    })
  } catch {
    throw new Error('连接中断，请检查网络后再试。若刚刚提交了记录，请先查看是否已保存。')
  }
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(error?.message || `请求未完成（${response.status}），请稍后重试。`)
  }
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('暂时无法读取课程内容。请检查网络，稍后再试。')
  return response.json() as Promise<T>
}

export function formatDate(value?: string) {
  if (!value) return '尚未保存'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value))
}
