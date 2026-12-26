import { expect, type Page } from './student'
import { core, tasks } from '../src/course/botany/itinerary'
import type { Task } from '../src/course/botany/model'

export { core }
export const plantDesk = (page:Page) => page.locator('.plant-desk')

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
        else await desk.getByLabel('配对'+item.text,{exact:true}).selectOption(answer)
      }
    }
    for (const id of stage.correct || []) await desk.locator('.choice [data-choice="'+id+'"]').click()
    for (const id of (stage.correct?.includes('unknown')?stage.missing:stage.keys) || []) await desk.locator('.evidence [data-choice="'+id+'"]').click()
    await expect(desk.locator('.grade-button')).toBeEnabled()
    await desk.locator('.grade-button').click()
  }
  await expect(desk.locator('.answer-note.right')).toContainText(stage.lesson)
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
