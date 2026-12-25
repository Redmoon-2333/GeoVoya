import { recordKey } from './account'
import { computed, ref } from 'vue'

export type OnboardingStatus = 'new' | 'active' | 'skipped' | 'done'

export interface OnboardingState {
  status: OnboardingStatus
  step: number
}

export interface OnboardingStep {
  route: string
  target: string
  mobileTarget?: string
  title: string
  body: string
  example?: string
}

export const onboardingSteps: OnboardingStep[] = [
  {
    route: '/', target: '#field-invitation',
    title: '拆开考察邀请',
    body: '点信封上的「启」，读完邀请函后选「启程 · 访山珍」。想先看看沿途有哪些任务，可以往下翻到研学路线图。',
  },
  {
    route: '/', target: '.journey-nav', mobileTarget: '[aria-label="打开研学导航"]',
    title: '找到下一站',
    body: '用箭头翻页，也可以从「卷目」直接选一站。到第二章，先在「望闻问切」练习辨树，再到阳坡全景里找柳杉。',
  },
  {
    route: '/', target: '#field-bag-trigger',
    title: '打开你的研学背包',
    body: '答对「望闻问切」的 10 道入门题后，点「收入研学背包」领取植物图鉴。沿途打开背包，就能翻看图鉴、添照片、写笔记。',
  },
]

export const ONBOARDING_KEY = recordKey('geovoya:onboarding:v1')
const STATUSES: OnboardingStatus[] = ['new', 'active', 'skipped', 'done']

export function readOnboarding(): OnboardingState {
  try {
    const raw = localStorage.getItem(ONBOARDING_KEY)
    if (!raw) return { status: 'new', step: 0 }
    const saved = JSON.parse(raw) as Partial<OnboardingState> | null
    const status = STATUSES.includes(saved?.status as OnboardingStatus) ? saved!.status as OnboardingStatus : 'new'
    const stored = Number(saved?.step)
    const step = Number.isInteger(stored) ? Math.min(Math.max(stored, 0), onboardingSteps.length - 1) : 0
    return { status, step }
  } catch {
    // Unreadable tour progress restarts from the invitation card instead of blocking the page.
    return { status: 'new', step: 0 }
  }
}

export const onboarding = ref<OnboardingState>(readOnboarding())
export const onboardingActive = computed(() => onboarding.value.status === 'active')

function persist(value: OnboardingState) {
  onboarding.value = value
  try {
    localStorage.setItem(ONBOARDING_KEY, JSON.stringify(value))
  } catch {
    // Storage may be full or disabled; the tour still runs from the in-memory state.
    return onboarding.value
  }
  return onboarding.value
}

export function start() {
  return persist({ status: 'active', step: 0 })
}

export function next() {
  return persist({ status: 'active', step: Math.min(onboarding.value.step + 1, onboardingSteps.length - 1) })
}

export function prev() {
  return persist({ status: 'active', step: Math.max(onboarding.value.step - 1, 0) })
}

export function skip() {
  return persist({ status: 'skipped', step: 0 })
}

export function finish() {
  return persist({ status: 'done', step: 0 })
}
