import { expect, type Page } from './student'
import type { Locator } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { core, tasks } from '../src/course/botany/itinerary'
import type { Task } from '../src/course/botany/model'

export { core }
export const plantDesk = (page:Page) => page.locator('.plant-desk')

const credits: Record<string, { creator: string; license: string }> =
  JSON.parse(readFileSync(new URL('../src/course/botany/photos.json', import.meta.url), 'utf8'))

export async function expectCleanPhotos(photos: Locator) {
  await expect(photos.first()).toBeVisible()
  await expect(photos.locator('a, .full-credit, .brief-credit')).toHaveCount(0)
  const text = (await photos.allTextContents()).join('\n')
  expect(text).not.toMatch(/作者|原图出处|答完本项可查原图|署名|外部参考|教学模拟|非野外实测|CC(?:0| BY)/)
  expect(Object.values(credits).filter(({creator, license}) =>
    (creator && text.includes(creator)) || (license && text.includes(license))
  )).toEqual([])
}

export async function expectLargePhoto(dialog: Locator, label: string | RegExp) {
  await expectCleanPhotos(dialog)
  const image = dialog.locator('img')
  await expect(image).toHaveAttribute('alt', label)
  await expect.poll(() => image.evaluate(el => {
    const photo = el as HTMLImageElement
    return Math.max(photo.naturalHeight, photo.naturalWidth)
  })).toBeGreaterThanOrEqual(1200)
}

export async function dragNote(page: Page, item: string, target: string, ontoPhoto = false) {
  const board = plantDesk(page).locator('.sort-board')
  const handle = board.locator(`.sort-handle[data-item="${item}"]`)
  const destination = ontoPhoto
    ? board.locator(`[data-drop="${target}"] .lens-frame`).first()
    : board.locator(`[data-sort-target="${target}"]`)
  await expect(handle).toBeEnabled()
  await expect(destination).toBeVisible()
  await board.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) {
    // 由 Chromium 派发真实触摸手势，页面抢走手势或触发 pointercancel 都应导致测试失败。
    const center = (el: Locator) => el.evaluate(node => {
      const { left, top, width, height } = node.getBoundingClientRect()
      return { x: left + width / 2, y: top + height / 2 }
    })
    const start = await center(handle), end = await center(destination)
    const session = await page.context().newCDPSession(page)
    try {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
      for (const t of [0.25, 0.5, 0.75, 1]) {
        const point = { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t }
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } finally {
      await session.detach()
    }
  } else {
    await handle.dragTo(destination)
  }
  await expect(handle).toHaveAttribute('data-paired', target)
}

export async function expectMatchLayout(page: Page, options: number, targets: number) {
  const desk = plantDesk(page)
  const board = desk.locator('.sort-board')
  await expect(board.locator('.sort-handle')).toHaveCount(options)
  await expect(board.locator('[data-drop]')).toHaveCount(targets)
  await expect(board.locator('[data-sort-target]')).toHaveCount(targets)
  await expect(board.locator('select, [role=combobox], button[data-sort-target]')).toHaveCount(0)
  await expect(board.locator('.lens-notice')).toHaveCount(0)
  const {lastTarget, firstOption} = await board.evaluate(el => ({
    lastTarget: Math.max(...Array.from(el.querySelectorAll('[data-drop]'), n => n.getBoundingClientRect().bottom)),
    firstOption: Math.min(...Array.from(el.querySelectorAll('.sort-handle'), n => n.getBoundingClientRect().top)),
  }))
  expect(lastTarget).toBeLessThanOrEqual(firstOption)
  const materials = desk.locator('.materials-pane')
  if (await materials.isVisible()) {
    const box = (await materials.boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual((await board.boundingBox())!.y)
  }
}

export async function chooseTask(page:Page, task: Task) {
  const desk = plantDesk(page)
  if (!await desk.isVisible()) await page.locator('.plant-toolbar').getByRole('button',{name:'入门学习'}).click()
  await desk.locator('[data-code="'+task.id+'"]').click()
  await expect(desk).toHaveAttribute('data-task',task.id)
}
export async function answerStep(page: Page, task: Task, index:number) {
  const desk = plantDesk(page)
  const stage = task.steps[index]!
  await expect(desk).toHaveAttribute('data-task',task.id)
  await expect(desk).toHaveAttribute('data-stage',String(index+1))
  await expect(desk.locator('.question-prompt')).toHaveText(stage.prompt)
  await expect(desk.locator('.specimen-title')).not.toContainText('· ' + task.id)
  if (stage.material?.simulated) {
    await expect(desk.locator('.record-page')).toContainText(stage.material.title)
    await expect(desk.locator('.record-page')).not.toContainText(/教学模拟|非野外实测/)
  }
  if (stage.type === 'match') await expectMatchLayout(page, stage.options!.length, stage.targets!.length)
  if (['W03','W04'].includes(task.id) && stage.photos?.length === 3) {
    const photos = desk.locator('.materials-pane .photo-line')
    await expect(photos.locator('.plant-lens')).toHaveCount(3)
    const line = (await photos.boundingBox())!
    expect(line.width).toBeGreaterThan((await desk.locator('.plant-question').boundingBox())!.width * 0.9)
    expect(line.y + line.height).toBeLessThanOrEqual((await desk.locator('.decision-pane').boundingBox())!.y)
  }
  if (stage.material?.kind==='fold') {
    for (const summary of await desk.locator('.record-page details summary').all()) {
      await summary.click()
    }
  }
  if (stage.observations) {
    for (const item of stage.observations.filter(o => o.diagnostic).slice(0,stage.minimum)) {
      const button=desk.getByRole('button',{name:item.label,exact:true})
      await button.click()
      await expect(desk.getByRole('button',{name:item.label+'，已查看',exact:true})).toBeVisible()
    }
  }
  if (stage.regions) {
    for (const region of stage.regions) {
      const [x,y,w,h] = region.boxes[0]!
      const frame = desk.locator('.lens-frame').filter({has:page.locator('img[src$="/'+region.asset+'.webp"], img[src$="/'+region.asset+'"]')})
      const picture = frame.locator('.lens-plane')
      await expect(desk.locator('.lens-notice')).toHaveCount(0)
      await expect(picture).toBeVisible()
      await frame.scrollIntoViewIfNeeded()
      const base=await frame.boundingBox(), bounds=await picture.boundingBox()
      const position={x:bounds!.x-base!.x+bounds!.width*(x+w*.5)*.01,y:bounds!.y-base!.y+bounds!.height*(y+h*.5)*.01}
      await frame.click({position})
      await expect(desk.locator('.field-marks .found').filter({hasText:region.label})).toBeVisible()
    }
  } else {
    if (stage.pairs) {
      for (const item of stage.options!) {
        const answer=stage.pairs[item.id]!
        if (stage.type==='matrix') await desk.getByRole('radio',{name:item.id[0]+' '+stage.targets!.find(t=>t.id===answer)!.text,exact:true}).check()
        else await dragNote(page, item.id, answer)
      }
    }
    for (const id of stage.correct || []) await desk.locator('.choice [data-choice="'+id+'"]').click()
    for (const id of (stage.correct?.includes('unknown')?stage.missing:stage.keys) || []) await desk.locator('.evidence [data-choice="'+id+'"]').click()
    await expect(desk.locator('.grade-button')).toBeEnabled()
    await desk.locator('.grade-button').click()
  }
  await expect(desk.locator('.answer-note.right')).toContainText(stage.lesson)
  if (await desk.locator('.plant-lens').count()) await expectCleanPhotos(desk.locator('.plant-lens'))
}
export async function completeTask(page:Page,task:Task) {
  for (let i=0;i<task.steps.length;i++){
    await answerStep(page,task,i)
    if (i<task.steps.length-1) await plantDesk(page).locator('.go-next').click()
  }
}
export async function completeCore(page:Page) {
  await chooseTask(page,core[0]!)
  for (const task of core) {
    await completeTask(page,task)
    if (task!==core.at(-1)) await plantDesk(page).locator('.go-next').click()
  }
}
export const questionCount = tasks.reduce((total,task)=>total+task.steps.length,0)
