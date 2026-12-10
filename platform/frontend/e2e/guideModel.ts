import type { Page } from './student'
import type { LearningContext } from '../src/learningContext'

export async function mockGuideModel(page: Page, answer: string) {
  const requests: { question: string; context: LearningContext; data_mode: string }[] = []
  await page.route('**/api/v1/guide/config', route => route.fulfill({json:{
    configured:true, key_saved:false, source:'server', provider:'chatECNU', model:'ecnu-plus', base_url:'https://chat.ecnu.edu.cn/open/api/v1',
  }}))
  await page.route('**/api/v1/guide/ask', route => {
    requests.push(route.request().postDataJSON())
    return route.fulfill({json:{mode:'generative', answer, sources:['课程资料']}})
  })
  return requests
}
