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
    body: '点击封印，读完邀请函后选择「启程 · 访山珍」。信里的地图和卷目可以随时回来查看。',
  },
  {
    route: '/', target: '.journey-nav', mobileTarget: '[aria-label="打开研学导航"]',
    title: '沿卷目进入研学',
    body: '两侧箭头按学习顺序翻页，顶部卷目可跳转。到第二章时，先在「望闻问切」练习辨树，再进 720 云阳坡全景寻找柳杉。',
  },
  {
    route: '/', target: '[aria-label^="研学行囊"]',
    title: '在研学行囊里续写图鉴',
    body: '完成「望闻问切」后，植物图鉴卷会收入右上角的行囊。随时打开它，添上自己的照片和观察笔记，也可以下载留存。',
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
