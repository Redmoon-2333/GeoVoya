import { readFileSync } from 'node:fs'
import { test, expect, studentStorageKey, type Page } from './student'
import type { MethodQuestion } from '../src/course/methods'

const course = JSON.parse(readFileSync(new URL('../src/course/identification.json', import.meta.url), 'utf8')) as {
  default_route: string[]; questions: MethodQuestion[]
}
const route = course.default_route
const last = course.questions.find(q => q.question_id === route.at(-1))!
const other = 'geovoya:student:' + '0'.repeat(32) + ':'

async function notebooks(page: Page, prefix: string, seed = false) {
  return page.evaluate(async ({prefix, other, seed}) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('geovoya-field-notebooks', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('plants')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    try {
      const tx = db.transaction('plants', seed ? 'readwrite' : 'readonly')
      const store = tx.objectStore('plants')
      const owner = prefix + 'plant-scroll'
      const foreign = other + 'plant-scroll'
      if (seed) {
        const note = { id:'L02', name:'观察样本', text:'旧图鉴笔记', pictures:[new File(['test-photo'], 'my-tree.png')] }
        // Legacy notebook: existing notes imply ownership even without a receipt.
        store.put(note, [owner, note.id])
        store.put(note, [foreign, note.id])
        store.put(true, foreign + ':received')
      }
      const own = store.get([owner, 'L02'])
      const receipt = store.get(owner + ':received')
      const otherNote = store.get([foreign, 'L02'])
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      })
      return { text:own.result?.text, image:await own.result?.pictures[0]?.text(), receipt:receipt.result, other:otherNote.result?.text }
    } finally { db.close() }
  }, { prefix, other, seed })
}

async function setup(page: Page) {
  await page.goto('/?demo=1#activity-methods')
  const prefix = await studentStorageKey(page, '')
  await notebooks(page, prefix, true)
  await page.evaluate(({prefix, other, route}) => {
    localStorage.setItem(prefix + 'geovoya:methods-v3', JSON.stringify({completed_question_ids:route, visited_card_ids:['L02'], attempt_count:{C2:1}}))
    localStorage.setItem(prefix + 'geovoya:scene-field-notes', JSON.stringify({intro:'实景观察'}))
    localStorage.setItem(prefix + 'geovoya:weather-volumes:notes', '1')
    localStorage.setItem(prefix + 'geovoya:xiaomu-speech', 'true')
    localStorage.setItem(other + 'geovoya:weather-volumes:notes', '1')
    sessionStorage.setItem(prefix + 'earthStudyUnlocked', 'yes')
  }, {prefix, other, route})
  await page.reload()
  return prefix
}
async function choose(page: Page, title: string) {
  await page.getByRole('button', {name:'我的研学账号'}).click()
  await page.getByRole('button', {name:'重置研学记录',exact:true}).click()
  await page.getByRole('button', {name:title,exact:true}).click()
}

test('account reset can replay the real final answer and claim while retaining previous observations and photos', async ({page}) => {
  const prefix = await setup(page)
  await choose(page, '重做最后一题，重新领取图鉴')
  await page.getByRole('button', {name:'取消',exact:true}).click()
  expect(JSON.parse((await page.evaluate(key => localStorage.getItem(key), prefix + 'geovoya:methods-v3'))!).completed_question_ids).toEqual(route)
  await page.getByRole('button', {name:'重做最后一题，重新领取图鉴'}).click()
  await page.getByRole('button', {name:'确认进入最后一题'}).click()
  await expect(page.getByRole('heading', {name:last.prompt})).toBeVisible()
  await expect(page.locator('.methods-progress')).toContainText('9 / 10')
  expect(await notebooks(page,prefix)).toEqual({text:'旧图鉴笔记',image:'test-photo',receipt:false,other:'旧图鉴笔记'})

  for (const [id, key] of Object.entries(last.answer_keys)) {
    await page.getByLabel('配对' + last.options.find(option => option.id === id)!.text, {exact:true}).selectOption(key)
  }
  await page.getByRole('button', {name:'检查答案',exact:true}).click()
  const gift = page.locator('.reward-stage[open]')
  await expect(gift).toBeVisible()
  await gift.getByRole('button', {name:/收入研学(行囊|背包)/}).click()
  await expect(gift).toHaveCount(0)
  expect((await notebooks(page,prefix)).receipt).toBe(true)
  expect(await page.evaluate(key => localStorage.getItem(key), prefix + 'geovoya:weather-volumes:notes')).toBe('1')
})

test('restarting the quiz and clearing all local study data respect their scopes and keep the signed-in account', async ({page}) => {
  const prefix = await setup(page)
  await choose(page, '重新作答望闻问切')
  await page.getByRole('button', {name:'确认重新作答'}).click()
  await expect(page.locator('.methods-progress')).toContainText('0 / 10')
  expect((await notebooks(page,prefix)).text).toBe('旧图鉴笔记')
  expect(await page.evaluate(key => localStorage.getItem(key), prefix + 'geovoya:scene-field-notes')).toContain('实景观察')
  await choose(page, '清空本机研学记录')
  await page.getByRole('button', {name:'确认清空本机记录'}).click()
  await expect(page).toHaveURL(/#story-departure$/)
  await expect(page.getByRole('button',{name:'我的研学账号'})).toBeVisible()
  expect(await page.evaluate(({prefix,other}) => [
    localStorage.getItem(prefix + 'geovoya:scene-field-notes'),
    localStorage.getItem(prefix + 'geovoya:weather-volumes:notes'),
    sessionStorage.getItem(prefix + 'earthStudyUnlocked'),
    localStorage.getItem(prefix + 'geovoya:xiaomu-speech'),
    localStorage.getItem(other + 'geovoya:weather-volumes:notes'),
  ], {prefix, other})).toEqual([null,null,null,'true','1'])
  const notes = await notebooks(page,prefix)
  expect(notes.text).toBeUndefined()
  expect(notes.receipt).toBeUndefined()
  expect(notes.other).toBe('旧图鉴笔记')
  expect(await studentStorageKey(page,'')).toBe(prefix)
})
