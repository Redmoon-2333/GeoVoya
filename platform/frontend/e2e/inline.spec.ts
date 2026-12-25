import { expect, test, type Page } from './student'
import { readFileSync } from 'node:fs'
import type { MethodQuestion } from '../src/course/methods'

const methods = JSON.parse(readFileSync(new URL('../src/course/identification.json', import.meta.url), 'utf8')) as {
  questions: MethodQuestion[]
  default_route: string[]
}

// 这里检查跨章节的数据和浏览器历史，翻页动画由故事页测试单独覆盖。
test.use({ reducedMotion: 'reduce' })

// 卷内任务首次打开时才挂载。沿实际卷目进入，避免把隐藏的旧页误当成当前活动。
async function enterMethods(page: Page) {
  await page.locator('.mountain-envelope > summary').click()
  await expect(page.getByRole('heading', { name: '西天目山研学邀请函' })).toBeVisible()
  await page.locator('.expedition-index a[href="#story-ch2"]').click()
  await expect(page.locator('.folio-title-page[data-folio="scene-03"]')).toBeVisible()
  await page.getByRole('link', { name: '开始望闻问切' }).click()
  await expect(page.locator('#activity-methods .method-task')).toBeVisible()
}

async function fromIndex(page: Page, task: 'methods' | 'explore' | 'inquiry' | 'outcomes' | 'feedback') {
  await page.getByRole('button', { name: '卷目', exact: true }).click()
  await expect(page.getByRole('dialog', { name: '研学卷目' })).toBeVisible()
  await page.locator(`.chapter-directory a[href="#activity-${task}"]`).click()
  await expect(page.locator(`#activity-${task}`)).toBeVisible()
}

async function progress(page: Page, count: number) {
  await expect(page.locator('.journey-progress strong')).toHaveText(`${count} / 5`)
}

test('all five learning outputs can be completed in the story document', async ({ page }, info) => {
  test.setTimeout(150000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(info.project.name.includes('demo') ? '/?demo=1' : '/')
  const documentToken = await page.evaluate(() => performance.timeOrigin)
  const method = page.locator('#activity-methods')
  const explore = page.locator('#activity-explore')
  const inquiry = page.locator('#activity-inquiry')
  const outcome = page.locator('#activity-outcomes')
  const feedback = page.locator('#activity-feedback')
  await enterMethods(page)
  await progress(page, 0)
  await page.screenshot({ path: info.outputPath('inline-question.png') })

  for (const [index, id] of methods.default_route.entries()) {
    const question = methods.questions.find(item => item.question_id === id)!
    if (Array.isArray(question.answer_keys)) {
      for (const key of question.answer_keys) {
        await method.locator('.method-option').filter({ hasText: question.options.find(item => item.id === key)!.text }).locator('input').check()
      }
    } else {
      for (const [key, value] of Object.entries(question.answer_keys)) {
        await method.getByLabel(`配对${question.options.find(item => item.id === key)!.text}`, { exact: true }).selectOption(value)
      }
    }
    await method.getByRole('button', { name: '检查答案', exact: true }).click()
    await expect(method.locator('.method-result')).toContainText('回答正确')
    if (index < methods.default_route.length - 1) await method.getByRole('button', { name: '下一题', exact: true }).click()
  }
  await expect(method.locator('.methods-progress')).toContainText('10 / 10')
  await page.getByRole('button', { name: '稍后领取' }).click()
  await progress(page, 1)
  await page.screenshot({ path: info.outputPath('inline-methods.png') })
  await fromIndex(page, 'explore')
  await explore.locator('#observation-fact').fill('林下可见倒木与地表植被。')
  await explore.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(page.locator('.toast-notice')).toContainText('观察记录已保存')
  await progress(page, 1)
  await explore.locator('.exploration-tasks').getByRole('link', { name: /地带性课程笔记/ }).click()
  await expect(explore.locator('.tianmu-lesson')).toHaveAttribute('aria-busy', 'false')
  await explore.locator('.tm-page-footer [data-action="note"]').click()
  await explore.locator('[data-dialog="note"]').getByLabel('我的观察', { exact: true }).fill('比较气候与土壤资料，再归纳植被差异。')
  await explore.locator('[data-dialog="note"]').getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(explore.locator('[data-dialog="note"]')).toBeHidden()
  await progress(page, 2)
  await explore.locator('.exploration-tasks').getByRole('link', { name: /实景观察/ }).click()
  await expect(explore.locator('#observation-fact')).toHaveValue('林下可见倒木与地表植被。')
  await explore.getByRole('button', { name: '用这份资料分析问题', exact: true }).click()
  await inquiry.locator('#analysis-observed').fill('画面中部可见倒木。')
  await inquiry.locator('#analysis-meaning').fill('说明当前画面的地表覆盖。')
  await inquiry.locator('#analysis-missing').fill('还需要同点位的时间记录和比较样点。')
  await inquiry.getByRole('button', { name: '保存并加入论证板', exact: true }).click()
  await expect(page.locator('.toast-notice')).toContainText('加入论证板')
  await progress(page, 3)
  await inquiry.getByRole('link', { name: '查看证据链', exact: true }).click()
  await expect(inquiry.locator('.argument-item')).toHaveCount(1)
  await inquiry.getByRole('link', { name: '形成成果', exact: true }).click()
  await outcome.locator('#outcome-title').fill('整页研学研究记录')
  await outcome.locator('#outcome-content').fill('先观察，再用环境资料与比较样点检验解释。')
  await outcome.locator('.evidence-choice input').check()
  await outcome.getByRole('button', { name: '保存并归档', exact: true }).click()
  await expect(page.locator('.toast-notice')).toContainText('个人成果已归档')
  await progress(page, 4)
  await outcome.getByRole('link', { name: '进入学习反思', exact: true }).click()
  await expect(feedback.locator('.lesson-recap')).toContainText('比较气候与土壤资料，再归纳植被差异。')
  await feedback.locator('#reflection-text').fill('单张照片只支持画面事实，还需要时间与对照资料。')
  await feedback.getByRole('button', { name: '保存反思', exact: true }).click()
  await expect(page.locator('.toast-notice')).toContainText('学习反思已保存')
  await progress(page, 5)
  await expect(feedback.locator('.feedback-summary')).toContainText('已完成 5 / 5')
  expect(new URL(page.url()).pathname).toBe('/')
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentToken)
  await page.reload()
  await progress(page, 5)
  await expect(feedback.locator('#reflection-text')).toHaveValue('单张照片只支持画面事实，还需要时间与对照资料。')
  expect(errors).toEqual([])
})

test('sections keep separate questions and protect unsaved work during chapter navigation', async ({ page }, info) => {
  await page.goto(info.project.name.includes('demo') ? '/?demo=1' : '/')
  const documentToken = await page.evaluate(() => performance.timeOrigin)
  const method = page.locator('#activity-methods')
  const inquiry = page.locator('#activity-inquiry')
  const outcome = page.locator('#activity-outcomes')
  const draft = '跨章节保留的未保存标题'
  await enterMethods(page)
  const first = methods.questions.find(item => item.question_id === methods.default_route[0])!
  const correct = first.options.find(option => Array.isArray(first.answer_keys) && first.answer_keys.includes(option.id))!
  await method.locator('.method-option').filter({ hasText: correct.text }).locator('input').check()
  await method.getByRole('button', { name: '检查答案', exact: true }).click()
  await method.getByRole('button', { name: '下一题', exact: true }).click()
  const methodHeading = methods.questions.find(item => item.question_id === methods.default_route[1])!.prompt
  await expect(method.locator('.method-task > h2')).toHaveText(methodHeading)
  await fromIndex(page, 'outcomes')
  await outcome.locator('#outcome-title').fill(draft)
  let confirmations = 0
  page.on('dialog', async dialog => { confirmations++; await dialog.dismiss() })
  await fromIndex(page, 'inquiry')
  const second = inquiry.locator('.question-list button').nth(1)
  await second.click()
  await expect(page).toHaveURL(/study=inquiry.*#activity-inquiry$/)
  await expect(second).toHaveClass(/active/)
  await expect(method.locator('.method-task > h2')).toHaveText(methodHeading)
  await expect(outcome.locator('#outcome-title')).toHaveValue(draft)
  await page.goBack()
  // 侧边卷目不新增历史条目，返回时应直接回到刚才的成果草稿。
  await expect(outcome.locator('#outcome-title')).toBeVisible()
  await expect(outcome.locator('#outcome-title')).toHaveValue(draft)
  await page.goForward()
  await expect(page).toHaveURL(/study=inquiry.*#activity-inquiry$/)
  await expect(second).toBeVisible()
  await expect(second).toHaveClass(/active/)
  await expect(outcome.locator('#outcome-title')).toHaveValue(draft)

  if (page.viewportSize()!.width <= 760) await page.getByRole('button', { name: '打开研学导航', exact: true }).click()
  await page.locator('.chapter-navigation a[href="#story-ch2"]').click()
  await page.getByRole('link', { name: '开始望闻问切' }).click()
  await expect(method.locator('.method-task > h2')).toBeVisible()
  await expect(method.locator('.method-task > h2')).toHaveText(methodHeading)
  expect(confirmations).toBe(0)

  await fromIndex(page, 'feedback')
  await page.locator('#activity-feedback .module-progress-list a').filter({ hasText: '成果交流' }).click()
  await expect(page).toHaveURL(/study=outcomes.*#activity-outcomes$/)
  await expect(outcome.locator('#outcome-title')).toHaveValue(draft)
  await outcome.getByRole('button', { name: '新建成果', exact: true }).click()
  await expect.poll(() => confirmations).toBe(1)
  await expect(outcome.locator('#outcome-title')).toHaveValue(draft)
  await page.goBack()
  await expect(page.locator('#activity-feedback')).toBeVisible()
  await expect(outcome.locator('#outcome-title')).toHaveValue(draft)
  await page.goForward()
  await expect(page).toHaveURL(/study=outcomes.*#activity-outcomes$/)
  await expect(outcome.locator('#outcome-title')).toBeVisible()
  await expect(outcome.locator('#outcome-title')).toHaveValue(draft)
  await fromIndex(page, 'inquiry')
  await expect(second).toBeVisible()
  await expect(second).toHaveClass(/active/)
  expect(confirmations).toBe(1)
  expect(new URL(page.url()).pathname).toBe('/')
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentToken)
})

test('deep links restore the selected question and an offscreen spatial draft is protected', async ({ page }, info) => {
  const demo = info.project.name.includes('demo') ? '&demo=1' : ''
  const question = methods.default_route[1]!
  await page.goto(`/?study=methods&question=${question}${demo}#activity-methods`)
  const documentToken = await page.evaluate(() => performance.timeOrigin)
  const heading = page.locator('#activity-methods .method-task > h2')
  await expect(heading).toHaveText(methods.questions.find(item => item.question_id === question)!.prompt)
  const explore = page.locator('#activity-explore')
  const draft = '切换其他环节后，这条草稿仍然要保留。'
  await fromIndex(page, 'explore')
  await explore.locator('#observation-fact').fill(draft)
  let confirmations = 0
  page.on('dialog', async dialog => { confirmations++; await dialog.dismiss() })
  await fromIndex(page, 'methods')
  await expect(heading).toBeVisible()
  await expect(heading).toHaveText(methods.questions.find(item => item.question_id === question)!.prompt)
  await page.getByRole('link', { name: '科考档案馆', exact: true }).click()
  const tools = page.locator('#activity-tools')
  await expect(tools).toBeVisible()
  await expect(explore.locator('.observation-form')).toBeHidden()
  expect(confirmations).toBe(0)
  // 档案馆的「进入探究」会把实景观察换成地带性课程，取消确认后两页的内容都应保留。
  await tools.getByRole('link', { name: '进入探究', exact: true }).click()
  await expect.poll(() => confirmations).toBe(1)
  await expect(tools).toBeVisible()
  await expect(explore.locator('#observation-fact')).toHaveValue(draft)
  await fromIndex(page, 'explore')
  await expect(explore.locator('.observation-form')).toBeVisible()
  await expect(explore.locator('#observation-fact')).toHaveValue(draft)
  expect(confirmations).toBe(1)
  expect(new URL(page.url()).pathname).toBe('/')
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentToken)
})
