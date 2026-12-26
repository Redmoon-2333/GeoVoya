import { expect, test } from '@playwright/test'
import { challenges, tasks } from '../src/course/botany/itinerary'
import { plants } from '../src/course/botany/plants'
import {
  correct, emptyResponse, evidenceOptions, feedbackFor, ready, regionAt,
  type Response, type Step,
} from '../src/course/botany/model'

// 直接按题库组装答案，独立于判分函数。倒序模拟不同的点选顺序。
function solution(step: Step): Response {
  const choice = [...(step.correct ?? [])].reverse()
  const evidence = choice.includes('unknown') ? step.missing : step.keys
  return {
    choice, evidence: [...(evidence ?? [])].reverse(),
    pairs: { ...step.pairs }, marks: (step.regions ?? []).map(r => r.id).reverse(),
  }
}

for (const task of tasks) {
  task.steps.forEach((step, index) => {
    test(`${task.id}-${index + 1} ${step.type} 判分与提示`, () => {
      const answer = solution(step)
      const cards = step.material?.kind === 'fold' ? step.material.rows.map((_, i) => 'card-' + i) : []
      const observations = step.observations ?? []
      const details = observations.filter(p => p.diagnostic).slice(0, step.minimum ?? 2).map(p => p.asset)
      const visited = [...cards, ...details]
      expect(ready(step, answer, visited)).toBe(true)
      expect(correct(step, answer, visited)).toBe(true)

      const incomplete = (reply: Response, seen = visited) => {
        expect(ready(step, reply, seen)).toBe(false)
        expect(correct(step, reply, seen)).toBe(false)
      }
      let mistake = emptyResponse()
      const wrong = (reply: Response) => {
        expect(ready(step, reply, visited)).toBe(true)
        expect(correct(step, reply, visited)).toBe(false)
        mistake = reply
      }

      for (const card of cards) incomplete(answer, visited.filter(id => id !== card))
      if (step.type === 'explore') {
        const other = observations.filter(p => !p.diagnostic).map(p => p.asset)
        const short = details.slice(1)
        incomplete(answer, [...cards, ...short, ...short, ...other])
      }
      if (answer.choice.length) {
        incomplete({ ...answer, choice: answer.choice.slice(1) })
        for (const option of step.options!) {
          if (answer.choice.includes(option.id)) continue
          const reply = { ...answer, choice: [option.id, ...answer.choice.slice(1)] }
          // 改选“暂不能确定”时，使用相应的补证材料，隔离候选本身的错误。
          reply.evidence = [...((option.id === 'unknown' ? step.missing : step.keys) ?? [])]
          wrong(reply)
        }
      }
      if (answer.evidence.length) {
        incomplete({ ...answer, evidence: answer.evidence.slice(1) })
        const options = evidenceOptions(step, answer).map(o => o.id)
        expect(options).toEqual(expect.arrayContaining(answer.evidence))
        const replacement = options.find(id => !answer.evidence.includes(id))!
        expect(replacement).toBeDefined()
        wrong({ ...answer, evidence: [replacement, ...answer.evidence.slice(1)] })
      }
      for (const [id, target] of Object.entries(answer.pairs)) {
        const pairs = { ...answer.pairs }
        delete pairs[id]
        incomplete({ ...answer, pairs })
        const alternate = Object.entries(pairs).find(([key, value]) =>
          value !== target && (step.type !== 'matrix' || key.at(-1) === id.at(-1)))
        expect(alternate).toBeDefined()
        wrong({ ...answer, pairs: { ...pairs, [id]: alternate![1] } })
      }
      for (const region of step.regions ?? []) {
        incomplete({ ...answer, marks: answer.marks.filter(id => id !== region.id) })
        for (const [x, y, w, h] of region.boxes) {
          expect(regionAt(step, region.asset, x + w / 2, y + h / 2)?.id).toBe(region.id)
          expect(regionAt(step, 'unrelated', x + w / 2, y + h / 2)).toBeUndefined()
        }
        expect(regionAt(step, region.asset, 0, 0)).toBeUndefined()
      }
      step.hints.forEach((hint, i) => expect(feedbackFor(step, mistake, i + 1)).toContain(hint))
      expect(feedbackFor(step, mistake, 4)).toBe(step.hints[2])
    })
  })
}

for (const task of challenges) {
  test(`${task.id} 观察阶段不透露物种名称`, () => {
    const first = task.steps[0]!
    const visible = [
      task.title, task.scene, first.prompt, ...first.hints, first.lesson,
      ...first.observations!.flatMap(p => [p.label, p.note]),
    ].join('\n')
    const plant = plants[task.plant]!
    expect(visible).not.toContain(plant.name)
    expect(visible).not.toContain(plant.scientific)
  })
}
