import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Connect, Plugin } from 'vite'
import { publicAssetTypes, isLoginDocument, isPublicAsset, loginRequired } from '../hosting/course-access.mjs'

// Serve the sign-in documents directly so no course module or Vite runtime
// needs to be publicly readable. Only the API validates a session token.
export function courseLogin(apiOrigin: string): Plugin {
  async function guard(directory: string, request: IncomingMessage, response: ServerResponse, next: () => void) {
    const url = new URL(request.url || '/', 'http://localhost')
    if (url.pathname.startsWith('/api/')) return next()
    const loginPage = isLoginDocument(url.pathname)
    const pathname = loginPage ? '/login/index.html' : url.pathname
    if (loginPage || (isPublicAsset(pathname) && !url.search)) {
      if (!['GET', 'HEAD'].includes(request.method || '')) { response.writeHead(405).end(); return }
      const file = resolve(directory, pathname.slice(1))
      const bytes = await readFile(file)
      response.writeHead(200, {'Content-Type': loginPage ? 'text/html; charset=utf-8' : publicAssetTypes[pathname]!, 'Cache-Control': 'no-cache'})
      response.end(request.method === 'HEAD' ? undefined : bytes)
      return
    }
    const cookie = request.headers.cookie || ''
    if (/(?:^|;\s*)geovoya_session=[a-f0-9]{64}(?:;|$)/.test(cookie)) {
      try {
        const session = await fetch(new URL('/api/v1/auth/session', apiOrigin), {
          headers: { cookie }, signal: AbortSignal.timeout(5000),
        })
        if (session.ok && (await session.json()).user) {
          response.setHeader('Vary', 'Cookie')
          return next()
        }
      } catch { /* A session must be confirmed before the requested file can be served. */ }
    }
    const denied = loginRequired(new Request(url, {method: request.method}))
    response.writeHead(denied.status, Object.fromEntries(denied.headers)).end(await denied.text())
  }
  function install(middlewares: Connect.Server, directory: string) {
    middlewares.use((req, res, next) => { void guard(directory, req, res, next).catch(next) })
  }
  return {
    name: 'course-login',
    configureServer(server) { install(server.middlewares, server.config.publicDir) },
    configurePreviewServer(server) { install(server.middlewares, resolve(server.config.root, server.config.build.outDir)) },
  }
}
