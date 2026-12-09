// Login uses its own HTML, JS and CSS, with only the cover artwork and its font.
export const publicAssetTypes = Object.freeze({
  '/login/login.css': 'text/css; charset=utf-8',
  '/login/login.js': 'text/javascript; charset=utf-8',
  '/brand/geovoya-wordmark.png': 'image/png',
  '/brand/geovoya-mark.png': 'image/png',
  '/lessons/mountain-weather/assets/painting.jpg': 'image/jpeg',
  '/story/fonts/type.css': 'text/css; charset=utf-8',
  '/story/fonts/TianmuReading.woff': 'font/woff',
})

export const isLoginDocument = path => ['/login', '/login/', '/login/index.html'].includes(path)
export const isPublicAsset = path => Object.hasOwn(publicAssetTypes, path)
export const isCourseDocument = path => !path.startsWith('/api/') &&
  (path.endsWith('/') || /\.html?$/i.test(path) || !path.split('/').pop().includes('.'))

export function loginLocation(url) {
  return '/login?next=' + encodeURIComponent(url.pathname + url.search)
}

export function loginRequired(request) {
  const url = new URL(request.url)
  const headers = {'Cache-Control':'private, no-store', Vary:'Cookie'}
  if (['GET', 'HEAD'].includes(request.method) && isCourseDocument(url.pathname)) {
    return new Response(null, {status:302, headers:{...headers, Location:loginLocation(url)}})
  }
  return Response.json({code:'session_required', message:'请先登录研学账号。'}, {status:401, headers})
}
