import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { trail, stops } from './journey'
import type { TrailBeat } from '../src/course/trailTypes'
import fs from 'node:fs'

const origin='http://127.0.0.1:'+(process.env.GEOVOYA_TEST_PORT || '4173')
const bad:unknown[]=[],all:string[][]=[],status:unknown[]=[],err:string[]=[],socket:string[]=[]
test.beforeEach(async({context,page})=>{
 bad.length=all.length=status.length=err.length=socket.length=0
 await context.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url()),method=req.method()
   if(['data:','blob:'].includes(u.protocol))return route.continue()
   const ok=u.origin===origin&&method==='GET'&&!u.search&&!u.hash&&!/^\/(?:api|__geo-local|admin|course|user|student)\b/i.test(u.pathname)
   if(!ok){bad.push([u.origin===origin?'same':'cross',method,req.resourceType()]);return route.abort()}
   all.push([u.pathname,req.resourceType()]);return route.continue()
 })
 await context.routeWebSocket('**/*',ws=>{socket.push('attempt');ws.close()})
 page.on('pageerror',e=>err.push(e.message.slice(0,160)))
 page.on('console',c=>{if(c.type()==='error')err.push(c.text().replace(/data:.*/,'[inline]').slice(0,140))})
 page.on('response',r=>{if(r.status()!==200)status.push([new URL(r.url()).pathname,r.status()])})
})
test.afterEach(async({page},info)=>{
 const report={step:info.title,bad,all:[...new Set(all.map(a=>a[0]))].sort(),status,err,socket,keys:await page.evaluate(()=>Object.keys(localStorage)).catch(()=>[]),cookies:(await page.context().cookies()).length}
 fs.writeFileSync(info.outputPath('network-report.json'),JSON.stringify(report,null,2))
 console.log(JSON.stringify({...report,all:report.all.length}));expect([...bad,...status,...err,...socket]).toEqual([]);expect(report.cookies).toBe(0);expect(report.keys.every(k=>k==='geovoya:public-trail-v1')).toBe(true)
})

const app = (page: Page) => page.locator('.trail-game')
const message = '阿芜，下次请沿枝条找到树干，再比较同一机位的林冠。'

type ExposureWindow = Window & { trailExposures?: string[] }

// Observe native canvas copies so a bundled photo re-encoded as a data URL
// cannot pass the student's own exposure check.
async function observeExposures(page: Page) {
  await page.addInitScript(() => {
    const exposed = new WeakSet<HTMLCanvasElement>()
    const results: string[] = []
    ;(window as ExposureWindow).trailExposures = results
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...args: Parameters<typeof draw>) {
      Reflect.apply(draw, this, args)
      if (args[0] instanceof HTMLCanvasElement && args[0].matches('.trail-game[data-beat="reshoot-king"] canvas.trail-canvas')) {
        exposed.add(this.canvas)
      }
    } as typeof draw
    const encode = HTMLCanvasElement.prototype.toDataURL
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      const url = encode.apply(this, args)
      if (exposed.has(this)) results.push(url)
      return url
    }
  })
}

async function decodedTreePrint(page: Page) {
  const image = page.locator('.trail-ending').getByRole('img', { name: '玩家在三维场景中拍摄的老大树王' })
  await expect(image).toBeVisible()
  return image.evaluate(async el => {
    const film = el as HTMLImageElement
    await film.decode()
    const swatch = document.createElement('canvas')
    swatch.width = 64
    swatch.height = 48
    const pen = swatch.getContext('2d')!
    pen.drawImage(film, 0, 0, swatch.width, swatch.height)
    const data = pen.getImageData(0, 0, swatch.width, swatch.height).data
    const colors = new Set<number>()
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! > 200) colors.add((data[i]! >> 4) * 256 + (data[i + 1]! >> 4) * 16 + (data[i + 2]! >> 4))
    }
    return { source: film.currentSrc, width: film.naturalWidth, height: film.naturalHeight, colors: colors.size }
  })
}

// Projection markers expose the world positions, but do not receive pointer events.
// Require the physical canvas to be the element at every hit point.
async function targetPoint(page: Page, id: string) {
  const marker = app(page).locator('[data-prop="' + id + '"]')
  await expect(marker).toBeVisible()
  const position = () => marker.evaluate(el => {
    const bounds = el.getBoundingClientRect()
    const x = bounds.left + bounds.width / 2
    const y = bounds.top + bounds.height / 2
    return { x, y, canvas: document.elementFromPoint(x, y)?.matches('canvas.trail-canvas') }
  })
  await expect.poll(async () => (await position()).canvas, { message: id + ' must have an unobstructed canvas hit point' }).toBe(true)
  return position()
}

async function tap(page: Page, id: string) {
  const p = await targetPoint(page, id)
  await page.mouse.click(p.x, p.y)
}

async function drag(page: Page, id: string, to: { x: number; y: number }) {
  const from = await targetPoint(page, id)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  try { await page.mouse.move(to.x, to.y, { steps: 16 }) }
  finally { await page.mouse.up() }
}

async function holdFrame(page: Page, beat: TrailBeat) {
  const p = await targetPoint(page, beat.answer[0]!)
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  try { await expect(app(page)).not.toHaveAttribute('data-beat', beat.id, { timeout: 15_000 }) }
  finally { await page.mouse.up() }
}


async function shot(page:Page,info:TestInfo,id:string){
  await page.screenshot({path:info.outputPath(id+'.jpg'),quality:86})
}
const entry='/trail/index.html'
const key='geovoya:public-trail-v1'
test('anonymous desktop completes the 13 stations, preserves two canvas captures and rejects a damaged print', async ({ page }, info) => {
  await observeExposures(page)
  await page.goto(entry)
  await page.evaluate(async()=>{const i=new Image();i.src='./story/tianmu-dawn.webp';await i.decode()})
  await page.waitForTimeout(280)
  await shot(page,info,'cover')
  await page.getByRole('button',{name:'走上山径'}).click()
  await expect(app(page)).toHaveAttribute('data-ready','true')
  const stations=new Set()
  for(const {station,beat} of trail)await test.step(beat.id,async()=>{
    await expect(app(page)).toHaveAttribute('data-beat',beat.id)
    await expect(app(page)).toHaveAttribute('data-station',stops[station]!.code)
    stations.add(station)
    console.log(station,beat.id,beat.verb)
    if(beat.id==='windfall-letter'){
      await tap(page,'wedge')
      await expect(app(page)).toContainText(beat.miss)
      await expect(app(page)).toHaveAttribute('data-solved','0')
    }
    if(beat.id==='notch-bearing'){
      await tap(page,'saddle');await page.waitForTimeout(850)
      await expect(app(page)).toHaveAttribute('data-beat',beat.id)
    }
    if(beat.id==='basket-samples'){
      await tap(page,'walnut');await tap(page,'ginkgo-nut')
      await expect(app(page)).toContainText(beat.miss)
      await page.reload()
      await expect(app(page)).toHaveAttribute('data-ready','true')
      await expect(page.locator('.trail-counter')).toHaveAttribute('aria-label','收集进度 1 / 3')
      await tap(page,'dried-shoot');await tap(page,'tea')
      return
    }
    if(beat.id==='return-to-sender'){
      await page.locator('[data-write-letter]').click()
      await page.locator('#trail-message').fill(message)
      await page.getByRole('button',{name:'把留言折进信里'}).click()
    }
    if(['grain','scale','reshoot-king','personal-print','archive-print','evidence-board','find-join','windfall-letter','upland-lens','observe-pair','follow-rhizome','shared-base','relief-pin','repeat','return-to-sender','two-prints'].includes(beat.id)){
      await targetPoint(page,beat.objects[0]!.id)
      await page.waitForTimeout(650)
      await shot(page,info,beat.id)
      if(['upland-lens','follow-rhizome','shared-base','reshoot-king','personal-print'].includes(beat.id)){
        await page.setViewportSize({width:390,height:844})
        await page.waitForTimeout(470)
        await shot(page,info,beat.id+'-narrow')
        for(const object of beat.objects)await targetPoint(page,object.id)
        await page.setViewportSize({width:1440,height:900})
        await page.waitForTimeout(380)
      }
    }
    if(beat.freePick)await tap(page,'canopy')
    else if(beat.verb==='frame')await holdFrame(page,beat)
    else if(beat.verb==='drag')await drag(page,beat.answer[0]!,await targetPoint(page,beat.answer[1]!))
    else for(const id of beat.answer)await tap(page,id)
  })
  await expect(page.locator('.trail-ending')).toBeVisible()
  await expect(page.locator('.trail-ending')).toContainText(message)
  await expect(page.locator('.trail-ending')).toContainText('仅存于本浏览器')
  expect(stations.size).toBe(13)
  const film=await decodedTreePrint(page)
  const isCanvas=await page.evaluate(src=>(window as ExposureWindow).trailExposures?.includes(src),film.source)
  expect(isCanvas).toBe(true)
  expect(film.colors).toBeGreaterThan(20)
  expect([film.width,film.height]).toEqual([480,320])
  console.log('all',trail.length,'film',film.width,film.height,film.colors)
  await shot(page,info,'sealed')
  await page.reload()
  await expect(page.locator('.trail-ending')).toContainText(message)
  await page.getByRole('button',{name:'翻看一路的发现'}).click()
  await expect.poll(()=>page.locator('dialog img').evaluateAll(ims=>ims.filter(im=>im instanceof HTMLImageElement&&im.complete&&im.naturalWidth>0).length)).toBe(3)
  await page.keyboard.press('Escape')
  await page.evaluate(k=>{
    const v=JSON.parse(localStorage.getItem(k)!)
    v.photos['reshoot-king']='data:image/webp;base64,'+'A'.repeat(504)
    localStorage.setItem(k,JSON.stringify(v))
  },key)
  await page.reload()
  await expect(app(page)).toHaveAttribute('data-beat','reshoot-king')
  await expect(app(page)).toHaveAttribute('data-ready','true')
  await expect(page.locator('.trail-ending')).toHaveCount(0)
})

for(const [orientation,width,height] of [['portrait',390,844],['landscape',844,390]] as const)test.describe(orientation,()=>{
  test.use({isMobile:true,hasTouch:true,viewport:{width,height},deviceScaleFactor:1.4,reducedMotion:'no-preference'})
  test('real touch, short shutter cancellation, keyboard alternative and refresh',async({page},info)=>{
    await page.goto(entry)
    await page.waitForTimeout(350)
    await shot(page,info,orientation+'-title')
    await page.getByRole('button',{name:'走上山径'}).tap()
    await expect(app(page)).toHaveAttribute('data-ready','true')
    await targetPoint(page,'envelope')
    await page.waitForTimeout(750)
    await shot(page,info,orientation+'-letter')
    const p=await targetPoint(page,'envelope')
    await page.touchscreen.tap(p.x,p.y)
    await expect(app(page)).toHaveAttribute('data-beat','notch-bearing')
    await targetPoint(page,'saddle')
    await page.waitForTimeout(2100)
    const q=await targetPoint(page,'saddle')
    await shot(page,info,orientation+'-saddle')
    await page.touchscreen.tap(q.x,q.y)
    await page.waitForTimeout(850)
    await expect(app(page)).toHaveAttribute('data-beat','notch-bearing')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.down('Space')
    try{await expect(app(page)).toHaveAttribute('data-beat','basket-samples',{timeout:12500})}finally{await page.keyboard.up('Space')}
    await page.reload()
    await expect(app(page)).toHaveAttribute('data-ready','true')
    await expect(app(page)).toHaveAttribute('data-beat','basket-samples')
    await targetPoint(page,'tea')
    await page.waitForTimeout(800)
    await shot(page,info,orientation+'-basket')
    await page.getByRole('button',{name:'行囊'}).tap()
    await expect(page.locator('.trail-log')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('button',{name:'返回封面'}).tap()
    await expect(page.getByRole('button',{name:'接着上回走'})).toBeVisible()
  })
})
test('a URL cannot forge completion, failed storage clearly labels unsaved progress',async({page})=>{
  await page.addInitScript(()=>{Storage.prototype.setItem=()=>{throw new DOMException('storage unavailable','QuotaExceededError')}})
  await page.goto(entry+'#/?play=1&ending=1&step=return-to-sender')
  await expect(app(page)).toHaveAttribute('data-ready','true')
  await expect(app(page)).toHaveAttribute('data-beat','windfall-letter')
  await expect(page.locator('.trail-ending')).toHaveCount(0)
  await tap(page,'envelope')
  await expect(page.locator('.mode-tag')).toContainText('刷新将丢失')
  await expect(app(page)).toHaveAttribute('data-beat','notch-bearing')
  await page.reload()
  await expect(app(page)).toHaveAttribute('data-beat','windfall-letter')
})
