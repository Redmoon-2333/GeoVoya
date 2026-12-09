import { recordKey } from './account'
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
const marker = recordKey('geovoya:guide-ai-active')
function readMarker() { try { return sessionStorage.getItem(marker) === '1' } catch { return false } }
export const sharedGuideAI = import.meta.env.VITE_SHARED_GUIDE_AI === 'true'
export const guideAIActive = ref(sharedGuideAI || readMarker())
export const guideConnection = ref<GuideConnectionStatus>()
export function setGuideConnection(status: GuideConnectionStatus) {
  guideConnection.value = status
  guideAIActive.value = status.configured
  try { if (status.configured) sessionStorage.setItem(marker, '1'); else sessionStorage.removeItem(marker) } catch { /* No credential is stored in the browser. */ }
}
export async function refreshGuideConnection() {
  await serverRequest('/bootstrap')
  const status = await serverRequest<GuideConnectionStatus>('/guide/config')
  setGuideConnection(status)
  return status
}
