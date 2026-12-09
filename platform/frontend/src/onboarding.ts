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
    body: '点开封印阅读来信，再从研学地图或右侧卷目选择考察场景。',
  },
  {
    route: '/', target: '.journey-nav', mobileTarget: '[aria-label="打开研学导航"]',
    title: '沿卷目进入研学',
    body: '通过章节导航选择一卷，也可以用“上一页”和“下一页”依次研学。',
  },
  {
    route: '/', target: '.sidebar-tools', mobileTarget: '#module-tools',
    title: '需要回看时，打开工具',
    body: '科考档案馆保存你的观察和发现，课程资料库收录课程摘要。需要帮助时，也可以打开小目导学。',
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
