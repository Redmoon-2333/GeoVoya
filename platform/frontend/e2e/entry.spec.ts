import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

test('a signed-out deep link opens the login sheet and returns to the requested lesson after sign-in', async ({ page }) => {
  await page.goto('/?demo=1&study=quadrat#activity-explore')
  await expect(page.locator('#entry-title')).toHaveText('登录研学账号')
  await expect(page.locator('.app-header, .quadrat-lab')).toHaveCount(0)
  const asset = await page.request.get('/lessons/mountain-weather/teaching-data.js')
  expect(asset.status()).toBe(401)
  await page.getByLabel('账号', {exact:true}).fill('1')
  await page.getByLabel('密码', {exact:true}).fill('1')
  await page.getByRole('button', {name:'登录并入山'}).click()
  await expect(page).toHaveURL(/study=quadrat#activity-explore$/)
  await expect(page.locator('.quadrat-lab')).toBeVisible()
  await page.getByRole('button', {name:'我的研学账号'}).click()
  await page.getByRole('button', {name:'退出登录'}).click()
  await expect(page.locator('#entry-title')).toHaveText('登录研学账号')
  expect((await page.request.get('/lessons/mountain-weather/teaching-data.js')).status()).toBe(401)
})

test('public signup rejects the internal short password and opens the course for a registered student', async ({page}) => {
  const name = 'student_' + randomUUID().slice(0,8)
  await page.goto('/login')
  await page.getByRole('link', {name:'注册研学账号'}).click()
  await page.getByLabel('账号', {exact:true}).fill(name)
  await page.getByLabel('密码', {exact:true}).fill('1')
  expect(await page.locator('#password').evaluate((input:HTMLInputElement) => input.validity.tooShort)).toBe(true)
  expect((await page.request.post('/api/v1/auth/register',{data:{username:name,password:'1'}})).status()).toBe(422)
  await page.getByLabel('密码', {exact:true}).fill(randomUUID())
  await page.getByRole('button', {name:'注册并入山'}).click()
  await expect(page.locator('.app-header')).toBeVisible()
  expect((await (await page.request.get('/api/v1/auth/session')).json()).user.username).toBe(name)
})
