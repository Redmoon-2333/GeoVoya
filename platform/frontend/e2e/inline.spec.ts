import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import type { MethodQuestion } from '../src/course/methods'

const methods = JSON.parse(readFileSync(new URL('../src/course/identification.json', import.meta.url), 'utf8')) as {
  questions: MethodQuestion[]
  default_route: string[]
}

test('all five learning outputs can be completed in the story document', async ({ page }, info) => {
  test.setTimeout(150000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(info.project.name.includes('demo') ? '/?demo=1&view=course' : '/?view=course')
  const documentToken = await page.evaluate(() => performance.timeOrigin)
  const method = page.locator('#activity-methods')
  const explore = page.locator('#activity-explore')
  const inquiry = page.locator('#activity-inquiry')
  const outcome = page.locator('#activity-outcomes')
  const feedback = page.locator('#activity-feedback')
  await page.locator('#chapter-methods .story-button').click()
  await expect(method.locator('.method-task')).toBeVisible()
  await expect(page.locator('#mountain-reveal')).toHaveCount(0)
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
  await expect(page.locator('.journey-progress strong')).toContainText('1')
  await expect(method.getByRole('link', { name: '走出杉林' })).toBeVisible()
  await method.getByRole('link', { name: '走出杉林' }).click()
  await expect(page.getByRole('heading', { name: '看见天目山' })).toBeInViewport()
  await expect(page.locator('#mountain-reveal')).toHaveAttribute('data-landed', 'true')
  await page.screenshot({ path: info.outputPath('mountain-overlook.png') })
  await page.getByRole('link', { name: '沿样带上山' }).click()
  const transect = page.getByRole('region', { name: '沿样带看森林' })
  await transect.getByRole('button').first().click()
  await transect.getByRole('button').nth(1).click()
  await expect(transect.getByRole('link', { name: /打开原图与观察记录/ })).toHaveCount(2)
  await page.screenshot({ path: info.outputPath('inline-methods.png') })
  await method.locator('.method-pagination').getByRole('link', { name: '开始山地观察' }).click()
  await explore.locator('#observation-fact').fill('林下可见倒木与地表植被。')
  await explore.getByRole('button', { name: '保存观察', exact: true }).click()
  await expect(page.locator('.toast-notice')).toContainText('观察记录已保存')
  await explore.locator('.exploration-tasks').getByRole('link', { name: /地带性课程笔记/ }).click()
  await expect(explore.locator('.tianmu-lesson')).toHaveAttribute('aria-busy', 'false')
  await explore.locator('.tm-page-footer [data-action="note"]').click()
  await explore.locator('[data-dialog="note"]').getByLabel('我的观察', { exact: true }).fill('比较气候与土壤资料，再归纳植被差异。')
  await explore.locator('[data-dialog="note"]').getByRole('button', { name: '保存观察', exact: true }).click()
  await explore.locator('.exploration-tasks').getByRole('link', { name: /实景观察/ }).click()
  await explore.getByRole('button', { name: '用这份资料分析问题', exact: true }).click()
  await inquiry.locator('#analysis-observed').fill('画面中部可见倒木。')
  await inquiry.locator('#analysis-meaning').fill('说明当前画面的地表覆盖。')
  await inquiry.locator('#analysis-missing').fill('还需要同点位的时间记录和比较样点。')
  await inquiry.getByRole('button', { name: '保存并加入论证板', exact: true }).click()
  await expect(page.locator('.toast-notice')).toContainText('加入论证板')
  await inquiry.getByRole('link', { name: '查看证据链', exact: true }).click()
  await expect(inquiry.locator('.argument-item')).toHaveCount(1)
  await inquiry.getByRole('link', { name: '形成成果', exact: true }).click()
  await outcome.locator('#outcome-title').fill('整页研学研究记录')
  await outcome.locator('#outcome-content').fill('先观察，再用环境资料与比较样点检验解释。')
  await outcome.locator('.evidence-choice input').check()
  await outcome.getByRole('button', { name: '保存并归档', exact: true }).click()
  await expect(page.locator('.toast-notice')).toContainText('个人成果已归档')
  await outcome.getByRole('link', { name: '进入学习反思', exact: true }).click()
  await feedback.locator('#reflection-text').fill('单张照片只支持画面事实，还需要时间与对照资料。')
  await feedback.getByRole('button', { name: '保存反思', exact: true }).click()
  await expect(page.locator('.toast-notice')).toContainText('学习反思已保存')
  await expect(feedback.locator('.feedback-summary')).toContainText('已完成 5 / 5')
  expect(new URL(page.url()).pathname).toBe('/')
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentToken)
  await page.reload()
  await expect(page.locator('.journey-progress strong')).toHaveText(/5\s*\/\s*5/)
  expect(errors).toEqual([])
})

test('sections keep separate questions and protect unsaved work without interrupting chapter scrolling', async ({ page }, info) => {
  await page.goto(info.project.name.includes('demo') ? '/?demo=1&view=course' : '/?view=course')
  const method = page.locator('#activity-methods')
  const inquiry = page.locator('#activity-inquiry')
  const outcome = page.locator('#activity-outcomes')
  await method.scrollIntoViewIfNeeded()
  await method.locator('.method-option').first().locator('input').check()
  await method.getByRole('button', { name: '检查答案', exact: true }).click()
  await method.getByRole('button', { name: '下一题', exact: true }).click()
  const methodHeading = await method.locator('.method-task > h2').innerText()
  await outcome.locator('#outcome-title').fill('跨章节保留的未保存标题')
  await inquiry.locator('.question-list button').nth(1).click()
  await expect(page).toHaveURL(/study=inquiry/)
  await expect(method.locator('.method-task > h2')).toHaveText(methodHeading)
  await expect(outcome.locator('#outcome-title')).toHaveValue('跨章节保留的未保存标题')
  let confirmations = 0
  page.on('dialog', async dialog => { confirmations++; await dialog.dismiss() })
  await page.locator('#chapter-methods .story-chapter-copy').scrollIntoViewIfNeeded()
  expect(confirmations).toBe(0)
  if (page.viewportSize()!.width <= 760) await page.getByRole('button', { name: '打开研学导航', exact: true }).click()
  await page.locator('.journey-nav a').filter({ hasText: '成果交流' }).click()
  await outcome.getByRole('button', { name: '新建成果', exact: true }).click()
  expect(confirmations).toBe(1)
  await expect(outcome.locator('#outcome-title')).toHaveValue('跨章节保留的未保存标题')
  await page.goBack()
  await expect(page).toHaveURL(/study=inquiry/)
  await expect(outcome.locator('#outcome-title')).toHaveValue('跨章节保留的未保存标题')
  await page.goForward()
  await expect(page).toHaveURL(/study=outcomes/)
  expect(confirmations).toBe(1)
  expect(new URL(page.url()).pathname).toBe('/')
})

test('deep links restore the selected question and an offscreen spatial draft is protected', async ({ page }, info) => {
  const demo = info.project.name.includes('demo') ? '&demo=1' : ''
  const question = methods.default_route[1]!
  await page.goto(`/?study=methods&question=${question}${demo}#activity-methods`)
  await expect(page.locator('#activity-methods .method-task > h2')).toHaveText(methods.questions.find(item => item.question_id === question)!.prompt)
  const explore = page.locator('#activity-explore')
  await explore.locator('#observation-fact').fill('切换其他环节后，这条草稿仍然要保留。')
  await page.locator('#chapter-methods .story-chapter-copy').scrollIntoViewIfNeeded()
  let confirmations = 0
  page.on('dialog', async dialog => { confirmations++; await dialog.dismiss() })
  await page.locator('#activity-tools').getByRole('link', { name: '进入探究', exact: true }).click()
  expect(confirmations).toBe(1)
  await expect(explore.locator('#observation-fact')).toHaveValue('切换其他环节后，这条草稿仍然要保留。')
  await expect(explore.locator('.observation-form')).toBeVisible()
  expect(new URL(page.url()).pathname).toBe('/')
})
