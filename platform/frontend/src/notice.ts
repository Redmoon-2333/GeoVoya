import { ref } from 'vue'

export const notice = ref<{ text: string; error: boolean } | null>(null)
let timer: ReturnType<typeof setTimeout>

export function notify(text: string, error = false) {
  clearTimeout(timer)
  notice.value = { text, error }
  timer = setTimeout(() => { notice.value = null }, error ? 6500 : 3500)
}

export function guideErrorText(message?: string) {
  // 旧版服务和历史对话可能还带有给部署人员的说明。
  if (!message || /后端|本地服务|AI.{0,4}配置|模型接口|接口未开放/.test(message)) {
    return '小目暂时无法回答，请稍后再试或联系老师。'
  }
  return message
}

export function failureMessage(cause: unknown, fallback: string) {
  // 保留课程给出的具体纠错提示，浏览器异常则提示如何继续当前操作。
  const message = cause instanceof Error && cause.name === 'Error' ? cause.message.trim() : ''
  return /\p{Script=Han}/u.test(message) ? message : fallback
}

export function reportError(cause: unknown, fallback = '操作未完成，请稍后再试。') {
  const text = failureMessage(cause, fallback)
  notify(text, true)
  return text
}
