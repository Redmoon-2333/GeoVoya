import { test, expect, type Page } from './student'

const surveyKey = 'geovoya:forest-survey-v4'
const lessonPath = '/lessons/forest-quadrat/'

async function openSurvey(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/geography/quadrat')
  const iframe = page.locator('iframe[title="西天目山森林样方调查"]')
  await expect(iframe).toHaveAttribute('src', lessonPath + 'index.html')
  const lesson = iframe.contentFrame()
  await expect(lesson.locator('#startIntro')).toContainText('开始研学')
  await expect(page.locator('.survey-caption')).toContainText('调查先导')
  await expect(page.locator('.survey-body .notice')).toHaveCount(0)
  return lesson
}

function savedSurvey(page: Page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(window.geovoyaRecordKey(key)) || 'null'), surveyKey)
}

test('TM0016 选样、定桩与划格后进入林间实测，刷新恢复当前学生进度', async ({ page, studentId, isMobile }) => {
  // 移动端固定走兼容渲染，桌面端允许浏览器自行选择 WebGL 或兼容模式。
  if (isMobile) await page.addInitScript(() => {
    if (location.pathname !== '/lessons/forest-quadrat/index.html') return
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type.includes('webgl') ? null : Reflect.apply(original, this, [type, ...args])
      },
    })
  })
  const lesson = await openSurvey(page)
  await lesson.locator('#startIntro').click()
  await lesson.locator('[data-area-answer="400"]').click()
  await lesson.locator('[data-choice="2"]').click()
  await lesson.locator('#confirmPlot').click()
  await lesson.locator('#enterLab').click()
  await expect(lesson.locator('#layStart')).toBeDisabled()
  for (const pole of ['A', 'B', 'C', 'D']) {
    await lesson.getByRole('button', { name: pole + ' 桩', exact: true }).click()
  }
  await lesson.locator('[data-gap="5"]').click()
  await lesson.locator('#layStart').click()
  await expect(lesson.locator('#sceneCanvas')).toBeVisible({timeout:30000})
  await expect(lesson.locator('#sceneLabel')).toContainText(/T\d{3}/)
  await expect(page.locator('.survey-caption')).toContainText('林间实测')
  if (isMobile) await expect(lesson.locator('#sceneCanvas')).toHaveAttribute('aria-label', /兼容渲染/)
  expect(await page.evaluate(key => window.geovoyaRecordKey(key), surveyKey))
    .toBe('geovoya:student:' + studentId + ':' + surveyKey)
  expect(await savedSurvey(page)).toMatchObject({ stage: 1, prep: { area: true, choice: true }, pins: 5, staked: true })
  await page.reload()
  await expect(page.locator('.survey-body .notice')).toHaveCount(0,{timeout:35000})
  await expect(lesson.locator('#sceneCanvas')).toBeVisible({timeout:30000})
  await expect(lesson.locator('#surveyMap [data-cell]')).toHaveCount(16)
  await page.getByRole('button',{name:'大屏调查'}).click()
  await expect(page.locator('.survey-window')).toHaveClass(/expanded/)
  await page.getByRole('button',{name:'退出大屏'}).click()
  await expect(lesson.locator('#sceneCanvas')).toBeVisible()
})

test('TM0016 核对调查表、生成图表并保存报告，结论进入终章手记', async ({ page }) => {
  const lesson = await openSurvey(page)
  // 使用本课的模拟林木数据预置已测记录，保留真实的数据校验、分析与报告保存流程。
  await page.evaluate(async ({ key, path }) => {
    type Tree = { id: string; x: number; y: number }
    const data: { trees: Tree[]; plot: { closureModel: number } } = await (await fetch(path + 'assets/plot.json')).json()
    const measured = data.trees.filter(t => t.x === 1 && t.y <= 2)
    const operations = Object.fromEntries(measured.map(t => [t.id, {
      height: true, dbh: true, crown: true, growth: true, layer: true,
    }]))
    const records = Object.fromEntries(data.trees.map(t => [t.id, { ...t, system: !operations[t.id] }]))
    localStorage.setItem(window.geovoyaRecordKey(key), JSON.stringify({
      version: 3, edition: 4, stage: 2, prep: { area: true, choice: true, areaTry: 1, choiceTry: 1 },
      pins: 5, staked: true, records, operations, emptyCells: ['4,3'], full: true,
      closure: data.plot.closureModel, closureObservations: [0, 1, 2],
    }))
  }, { key: surveyKey, path: lessonPath })
  await page.reload()
  await lesson.locator('#toAnalysis').click()
  await lesson.locator('#taskSelect').selectOption('abundance')
  await lesson.locator('#metricSelect').selectOption('n')
  await lesson.locator('#chartSelect').selectOption('bar')
  await lesson.locator('#generateChart').click()
  await lesson.locator('#keepChart').click()
  await lesson.locator('#draftReport').click()
  const report = '在 400 平方米的模拟样地中，16 个小样方共记录 53 株乔木。各格的株数有差异，仍需实地核实。'
  const readNote = () => page.evaluate(() => {
    const key = window.geovoyaRecordKey('geovoya:scene-field-notes')
    return JSON.parse(localStorage.getItem(key) || '{}')['forest-05A']
  })
  await lesson.locator('#reportText').fill(report)
  expect(await readNote()).toBeUndefined()
  await lesson.locator('#saveReport').click()
  await expect.poll(() => savedSurvey(page)).toMatchObject({ stage: 4, generated: ['abundance'], report, reportSaved: true })
  await expect.poll(readNote).toContain(report)
})

test('章节内可往返森林样方与三里亭划方练习，各自保留入口',async ({page})=>{
  await page.goto('/?study=quadrat#activity-explore')
  const course=page.frameLocator('iframe[title="西天目山森林样方调查"]')
  await expect(course.locator('#startIntro')).toBeVisible({timeout:30000})
  await page.getByRole('button',{name:'三里亭划方练习',exact:true}).click()
  await expect(page).toHaveURL(/survey=sanliting/)
  await expect(page.getByRole('heading',{name:'先认识这一方林地'})).toBeVisible()
  await page.getByRole('button',{name:'返回森林样方调查',exact:true}).click()
  await expect(course.locator('#startIntro')).toBeVisible({timeout:30000})
  await expect(page).not.toHaveURL(/survey=sanliting/)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
