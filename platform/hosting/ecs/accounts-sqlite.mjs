import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'

// Adapt the Small D1 API surface used by the Worker to an on-disk ECS database.
export function openAccountDatabase(filename, dist) {
  const path = resolve(filename)
  if (path.startsWith(resolve(dist) + sep)) throw new Error('Place ACCOUNT_DB_PATH in a persistent directory outside dist.')
  mkdirSync(dirname(path), {recursive:true, mode:0o700})
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;')
  db.exec(readFileSync(resolve(dist, 'drizzle/0000_course_accounts.sql'), 'utf8'))
  function statement(query, args = []) {
    return {
      bind: (...values) => statement(query, values),
      first: () => db.prepare(query).get(...args) || null,
      run: () => ({meta: db.prepare(query).run(...args)}),
    }
  }
  return {
    prepare: query => statement(query),
    batch(statements) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const result = statements.map(item => item.run())
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
    close: () => db.close(),
  }
}
