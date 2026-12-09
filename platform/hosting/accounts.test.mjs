import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { handleAccount } from './accounts.mjs'
import { openAccountDatabase } from './ecs/accounts-sqlite.mjs'

const dist = fileURLToPath(new URL('.',import.meta.url))
const student = {username:'learner_sample',password:'a unique test password'}
const call = (db, op, data, cookie='', extra={}) => handleAccount(new Request('https://course.example/api/v1/auth/'+op,{
  method:data?'POST':'GET', headers:{'Content-Type':'application/json',origin:'https://course.example',cookie,...extra},
  ...(data ? {body:JSON.stringify(data)} : {}),
}),db)

test('learner registration, persistence, rotation and revocation across server restarts', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'geo-account-'))
  const path = join(dir,'accounts.sqlite3')
  let db = openAccountDatabase(path,dist)
  try {
    const made = await call(db,'register',{...student,role:'staff'})
    assert.equal(made.status,201)
    const account = (await made.json()).user
    assert.deepEqual(Object.keys(account).sort(),['id','username'])
    const header = made.headers.get('set-cookie')
    for (const flag of ['HttpOnly','Secure','SameSite=Strict','Max-Age=']) assert.ok(header.includes(flag))
    const cookie = header.split(';')[0]
    assert.equal((await call(db,'register',{...student,username:'LEARNER_SAMPLE'})).status,409)
    assert.equal((await call(db,'login',{...student,password:'a different long password'})).status,401)
    db.close()
    db = openAccountDatabase(path,dist)
    assert.deepEqual((await (await call(db,'session',null,cookie)).json()).user,account)
    const again = await call(db,'login',student,cookie)
    assert.equal(again.status,200)
    const fresh = again.headers.get('set-cookie').split(';')[0]
    assert.notEqual(fresh,cookie)
    assert.equal((await (await call(db,'session',null,cookie)).json()).user,null)
    assert.equal((await call(db,'logout',{},fresh,{origin:'https://elsewhere.example'})).status,403)
    assert.equal((await call(db,'logout',{},fresh)).status,200)
    assert.equal((await (await call(db,'session',null,fresh)).json()).user,null)
    const stored = await db.prepare('SELECT salt,verifier FROM course_accounts').first()
    assert.equal(stored.salt.length,32)
    assert.equal(stored.verifier.length,64)
    assert.equal((await call(db,'session')).status,200)
    assert.equal((await call(db,'login',student,'',{'Content-Type':'text/plain'})).status,400)
    assert.equal((await call(null,'register',student)).status,503)
  } finally { db.close(); await rm(dir,{recursive:true}) }
})
