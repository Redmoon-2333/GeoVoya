import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { looks, readLook } from '../src/rendering/outdoor/looks'

const studio=process.env.GEOVR_STUDIO_ENTRY||'/outdoor-studio.html'
const game=process.env.GEOVR_VALLEY_ENTRY||'/?demo=1&walk=1'
test.use({
  viewport:{width:1280,height:720},
  launchOptions:{args:process.env.GEOVR_TEST_GPU==='native'?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']},
})
test.beforeEach(({},info)=>test.skip(info.project.name!=='desktop-demo','Desktop rendering suite'))

function track(page:Page) {
  const problems:string[]=[]
  page.on('pageerror',error=>problems.push(error.message))
  page.on('console',msg=>{
    if(msg.type()==='error'||/Shader Error|WebGL:|GL_INVALID|INVALID_OPERATION|Framebuffer incomplete|radius is NaN/i.test(msg.text()))
      problems.push(msg.text().slice(0,320))
  })
  return problems
}
async function loaded(page:Page,name:'valley'|'pond') {
  await expect(page.locator('main')).toHaveAttribute('data-scene',name)
  await expect(page.locator('main')).toHaveAttribute('data-ready','true',{timeout:60_000})
}
async function save(page:Page,name:string) {
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name,exact:true}).click()])
  return readFile(await file.path())
}
async function picture(page:Page) {
  const shot=sharp(await save(page,'保存画面')).removeAlpha()
  const {channels}=await shot.stats()
  expect(channels[1]!.stdev).toBeGreaterThan(12)
  expect(channels[1]!.mean).toBeGreaterThan(18)
  return channels.map(c=>c.mean)
}

test('reuses the lighting recipe across unrelated maps and exports the real canvas',async({page})=>{
  test.setTimeout(180_000)
  const issues=track(page)
  await page.goto(studio)
  await loaded(page,'pond')
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const panel=page.locator('aside')
  expect(await panel.evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThan(2)
  await button('夕照').click()
  const sunset=await picture(page)
  await button('雨后').click()
  const rain=await picture(page)
  expect(sunset[0]!-sunset[2]!).toBeGreaterThan(rain[0]!-rain[2]!+9)
  await page.getByRole('slider',{name:'太阳方向'}).fill('-17')
  await page.getByRole('slider',{name:'表面湿度'}).fill('71')
  const file=await save(page,'导出光照参数')
  const look=readLook(JSON.parse(file.toString('utf8')))
  expect(look.wetness).toBe(.71)
  expect(Math.atan2(look.sun[0],-look.sun[2])*180/Math.PI).toBeCloseTo(-17,2)
  await button('杉林溪谷').click()
  await loaded(page,'valley')
  await expect(page.getByRole('slider',{name:'表面湿度'})).toHaveValue('71')
  await page.getByRole('button',{name:/溪石水线/}).click()
  await picture(page)
  await button('重置').click()
  expect(JSON.parse((await save(page,'导出光照参数')).toString())).toEqual(looks.rain)
  const picker=page.locator('input[type=file]')
  await picker.setInputFiles({name:'test.json',mimeType:'application/json',buffer:file})
  await expect(page.getByRole('slider',{name:'表面湿度'})).toHaveValue('71')
  await picker.setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{"sun":[0,0,0]}')})
  await expect(page.getByRole('status').filter({hasText:'无法读取'})).toBeVisible()
  await expect(page.getByRole('slider',{name:'表面湿度'})).toHaveValue('71')
  await button('松影潭').click()
  await loaded(page,'pond')
  await button('省电').click()
  await expect(page.locator('main')).toHaveAttribute('data-enhanced','false')
  await expect(page.getByRole('slider',{name:'柔光'})).toBeDisabled()
  await picture(page)
  await button('精细').click()
  await expect(page.locator('main')).toHaveAttribute('data-enhanced','true')
  await picture(page)
  await page.keyboard.press('h')
  await expect(panel).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(panel).toBeVisible()
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('geovoya:valley')))).toEqual([])
  await page.getByRole('link',{name:/用当前光照走进溪谷/}).click()
  await page.getByRole('button',{name:'走进山谷'}).click()
  const app=page.locator('.valley-app')
  await expect(app).toHaveAttribute('data-ready','true',{timeout:60_000})
  await expect(app).toHaveAttribute('data-look','studio')
  await page.getByRole('button',{name:'操作与画质'}).click()
  await expect(page.getByRole('button',{name:'自定义'})).toHaveAttribute('aria-pressed','true')
  expect(await page.evaluate(()=>localStorage.getItem('geovoya:valley-look'))).toBeNull()
  const returnLink=await page.getByRole('link',{name:/山林光影室/}).getAttribute('href')
  expect(JSON.parse(new URL(returnLink!).searchParams.get('recipe')!)).toEqual(look)
  expect(issues).toEqual([])
})

test('portable presets survive file import, a shared link and JSON export',async ({page})=>{
  const issues=track(page)
  await page.goto(studio)
  await loaded(page,'pond')
  for(const name of ['dusk','mist','honey']){
    const buffer=await readFile(new URL('../src/rendering/presets/'+name+'.json',import.meta.url))
    const source=JSON.parse(buffer.toString('utf8'))
    expect(readLook(source)).toEqual(source)
    await page.locator('input[type=file]').setInputFiles({name:name+'.json',mimeType:'application/json',buffer})
    await expect.poll(()=>JSON.parse(new URL(page.url()).searchParams.get('recipe')??'null')).toEqual(source)
    const link=new URL(await page.locator('a.walk').evaluate((a:HTMLAnchorElement)=>a.href))
    const query=link.hash?new URLSearchParams(link.hash.slice(3)):link.searchParams
    expect(JSON.parse(query.get('lighting')!)).toEqual(source)
    const output=await save(page,'导出光照参数')
    expect(JSON.parse(output.toString('utf8'))).toEqual(source)
  }
  expect(issues).toEqual([])
})

test('renders on a WebGL 2 context without float colour targets',async ({page})=>{
  const issues=track(page)
  await page.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype, get=gl.getExtension, supported=gl.getSupportedExtensions
    gl.getExtension=function(this:WebGL2RenderingContext,name:string){
      return name.toLowerCase()==='ext_color_buffer_float'?null:Reflect.apply(get,this,[name])
    } as typeof get
    gl.getSupportedExtensions=function(){
      return supported.call(this)?.filter(n=>n.toLowerCase()!=='ext_color_buffer_float')??null
    }
  })
  await page.setViewportSize({width:1680,height:1050})
  await page.goto(studio+'?scene=valley&look=rain&shot=1')
  await loaded(page,'valley')
  await expect(page.locator('main')).toHaveAttribute('data-enhanced','false')
  await expect(page.getByText(/此设备已使用兼容模式/)).toBeVisible()
  const dims=await page.locator('canvas').evaluate((c:HTMLCanvasElement)=>[c.width,c.height])
  expect(dims[0]).toBeLessThanOrEqual(1280)
  expect(dims[1]).toBeLessThanOrEqual(720)
  await picture(page)
  expect(issues).toEqual([])
})

test('game look survives reloading without editing the expedition',async ({page})=>{
  const issues=track(page)
  await page.goto(game)
  const app=page.locator('.valley-app')
  await page.getByRole('button',{name:'走进山谷'}).click()
  await expect(app).toHaveAttribute('data-ready','true',{timeout:60_000})
  await page.getByRole('button',{name:'操作与画质'}).click()
  await page.getByRole('button',{name:'雨后青岚'}).click()
  await page.getByRole('button',{name:/机房省电/}).click()
  await expect(app).toHaveAttribute('data-look','rain')
  await expect(app.locator('canvas.valley-canvas')).toHaveAttribute('data-profile','school')
  await page.getByRole('button',{name:'关闭',exact:true}).click()
  await page.reload()
  await expect(app).toHaveAttribute('data-ready','true',{timeout:60_000})
  await expect(app).toHaveAttribute('data-look','rain')
  await expect(app).toHaveAttribute('data-mode','walk')
  await expect(app).toHaveAttribute('data-letter','false')
  await page.getByRole('button',{name:'操作与画质'}).click()
  await page.getByRole('button',{name:/精细/}).click()
  await page.getByRole('button',{name:'落日余晖'}).click()
  await expect(app).toHaveAttribute('data-look','sunset')
  await page.keyboard.press('Escape')
  await page.keyboard.press('f')
  await expect(app).toHaveAttribute('data-mode','photo')
  expect(issues).toEqual([])
})

test('close-ups keep the light recipe and remember each camera group',async({page})=>{
  test.setTimeout(150_000)
  const issues=track(page)
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  await page.goto(studio+'?scene=valley&look=rain&shot=3')
  await loaded(page,'valley')
  await expect(button('桥面')).toHaveAttribute('aria-pressed','true')
  await page.keyboard.press('ArrowLeft')
  await expect(button('桥墩')).toHaveAttribute('aria-pressed','true')
  await page.keyboard.press('ArrowRight')
  await expect(button('桥面')).toHaveAttribute('aria-pressed','true')
  for(const label of ['木栏','树根','枝梢','溪石','桥墩','杜鹃']){
    await button(label).click()
    await picture(page)
  }
  await button('返回全景').click()
  await button('溪石水线').click()
  await button('模型近看').click()
  await expect(button('杜鹃')).toHaveAttribute('aria-pressed','true')
  expect(new URL(page.url()).searchParams.get('shot')).toBe('5')
  await button('松影潭').click()
  await loaded(page,'pond')
  await expect(button('雨后')).toHaveAttribute('aria-pressed','true')
  for(const label of ['栈桥木作','苔石','秋叶','睡莲']){
    await button(label).click()
    await picture(page)
  }
  await button('返回全景').click()
  await expect(button('湖心亭')).toHaveAttribute('aria-pressed','true')
  expect(issues).toEqual([])
})

for(const fallback of [false,true])test(fallback?'woodland remains usable with invalid model files':
  'woodland swaps both glTF detail levels without losing rocks, breaking the path or corrupting buffers',async({page})=>{
  test.setTimeout(120_000)
  const issues=track(page)
  await page.route('**/outdoor-test-page',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Woodland</title>'}))
  if(fallback)await page.route('**/woodland/*.glb',route=>route.fulfill({contentType:'model/gltf-binary',body:'broken'}))
  await page.goto('/outdoor-test-page')
  const result=await page.evaluate(async(file)=>{
    const fixture=await import(file) as typeof import('./woodland.fixture')
    return fixture.exerciseWoodland()
  },'/e2e/woodland.fixture.ts')
  expect(result.invalid).toEqual([])
  expect(result.error).toBe(0)
  // Switching down must not compile a second version of every material.
  expect(result.extraPrograms).toBeLessThan(5)
  expect(result.timbers).toBe(28)
  expect(result.sources).toEqual(fallback?[]:['fern','moss-bank'])
  expect(result.variants).toBe(fallback?0:20)
  expect(result.close.fern).toBeGreaterThan(0)
  expect(result.close.stone).toBeGreaterThan(40)
  expect(result.far.fern).toBe(0)
  expect(result.far.stone).toBe(result.close.stone)
  expect(result.far.fine).toBe(0)
  expect(result.back).toEqual(result.close)
  if(!fallback)expect(result.close.fine).toBeGreaterThan(result.lite.fine)
  expect(result.seam).toBeLessThan(.001)
  expect(result.crest).toBeLessThan(.001)
  expect(result.contact).toBeGreaterThan(.999)
  expect(issues).toEqual([])
})

test('an untextured plateau stays dry outside the water mesh and disposes cleanly',async({page})=>{
  const issues=track(page)
  await page.route('**/outdoor-test-page',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Outdoor scene check</title>'}))
  await page.goto('/outdoor-test-page')
  const result=await page.evaluate(async(file)=>{
    const fixture=await import(file) as typeof import('./outdoor.fixture')
    return fixture.exerciseStage()
  },'/e2e/outdoor.fixture.ts')
  expect(result.error).toBe(0)
  expect(result.copied).toBe(true)
  expect(result.restored).toBe(true)
  expect(result.active).toBe(true)
  expect(result.half.exposure).toBeCloseTo((looks.dawn.exposure+looks.sunset.exposure)*.5)
  expect(result.end).toEqual(looks.rain)
  expect(result.splash.some(c=>c>12)).toBe(true)
  const diff=result.original.map((rgb,i)=>rgb.reduce((n,c,k)=>n+Math.abs(c-result.withWater[i]![k]!),0))
  expect(diff[0]).toBeGreaterThan(24)
  expect(diff[1]).toBeLessThan(4)
  expect(issues).toEqual([])
})
