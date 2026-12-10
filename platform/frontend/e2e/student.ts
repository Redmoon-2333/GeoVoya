import { test as base, type Page } from '@playwright/test'
import { randomBytes, createHash } from 'node:crypto'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { testDataDir } from './testBackend'

export { expect, type Page, type TestInfo } from '@playwright/test'

export async function studentStorageKey(page: Page, key: string) {
  const response = await page.request.get('/api/v1/auth/session')
  const {user} = await response.json()
  return 'geovoya:student:' + user.id + ':' + key
}

// Feature tests each start with a separate signed-in learner and empty records.
// The entry-page tests exercise registration and login through the real UI.
export const test = base.extend<{studentId:string}>({
  studentId: async ({}, use) => { await use(randomBytes(16).toString('hex')) },
  storageState: async ({baseURL, studentId}, use) => {
    const origin = new URL(baseURL!)
    const db = new DatabaseSync(path.join(testDataDir(Number(origin.port)), 'fieldwork.sqlite3'))
    const token = randomBytes(32).toString('hex')
    const expires = Math.floor(Date.now() / 1000) + 3600
    try {
      // The backend can still be finishing the previous test's writes.
      db.exec('PRAGMA busy_timeout = 5000')
      db.prepare('INSERT INTO course_accounts(id,username,salt,verifier) VALUES(?,?,?,?)')
        .run(studentId, 'test_' + studentId.slice(0,20), randomBytes(16).toString('hex'), randomBytes(32).toString('hex'))
      db.prepare('INSERT INTO sessions VALUES(?,?)').run('course_account:' + studentId, new Date().toISOString())
      db.prepare('INSERT INTO course_logins(digest,account_id,expires) VALUES(?,?,?)')
        .run(createHash('sha256').update(token).digest('hex'), studentId, expires)
    } finally { db.close() }
    await use({ origins:[], cookies:[{ name:'geovoya_session', value:token, domain:origin.hostname,
      path:'/', expires, httpOnly:true, sameSite:'Strict', secure:origin.protocol==='https:' }] })
  },
})
