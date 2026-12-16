import { ref } from 'vue'
import { serverRequest } from './api'

export interface GuideConnectionStatus {
  configured: boolean
  key_saved: boolean
  source: 'session' | 'server' | 'none'
  provider: string
  model: string
  base_url: string
}
export const sharedGuideAI = import.meta.env.VITE_SHARED_GUIDE_AI === 'true'
export const guideConnection = ref<GuideConnectionStatus>()
export function setGuideConnection(status: GuideConnectionStatus) {
  guideConnection.value = status
}
export async function refreshGuideConnection() {
  const status = await serverRequest<GuideConnectionStatus>('/guide/config')
  setGuideConnection(status)
  return status
}
