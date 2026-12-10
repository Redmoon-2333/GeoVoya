import { expect, type Page } from '@playwright/test'
import type { Camera, Mesh, Scene } from 'three'
import { expeditionStops, methodPlaces } from '../src/course/expedition'

type ScreenPoint = { x: number; y: number }
type SceneProbe = Window & {
  __THREE_DEVTOOLS__?: EventTarget
  expeditionPoint?: (stand: string, action: string) => ScreenPoint | null
}

// Observe the rendered camera and locate the printed tag. The real mouse still
// has to reach the canvas, hit the mesh and trigger the normal game action.
export async function observeExpedition(page: Page) {
  await page.addInitScript(() => {
    const browser = window as SceneProbe
    const events = new EventTarget()
    browser.__THREE_DEVTOOLS__ = events
    events.addEventListener('observe', event => {
      const scene = (event as CustomEvent<Scene>).detail
      if (!scene.isScene) return
      scene.onAfterRender = (renderer, _, camera: Camera) => {
        if (!renderer.domElement.classList.contains('expedition-canvas')) return
        browser.expeditionPoint = (stand, action) => {
          let point: ScreenPoint | null = null
          const canvas = renderer.domElement
          const rect = canvas.getBoundingClientRect()
          scene.getObjectByName(stand)?.traverseVisible(object => {
            const mesh = object as Mesh
            if (point || mesh.userData.action !== action || mesh.geometry?.type !== 'PlaneGeometry') return
            const screen = mesh.getWorldPosition(mesh.position.clone()).project(camera)
            if (Math.abs(screen.x) >= 1 || Math.abs(screen.y) >= 1 || Math.abs(screen.z) >= 1) return
            point = { x: rect.left + (screen.x + 1) * rect.width / 2, y: rect.top + (1 - screen.y) * rect.height / 2 }
          })
          return point
        }
      }
    })
  })
}

export async function clickExpeditionTag(page: Page, action: string) {
  await expect(page.locator('.expedition')).not.toHaveAttribute('data-passage', /.+/)
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  const canvas = page.locator('.expedition-canvas')
  const viewpoint = await canvas.getAttribute('data-viewpoint')
  const stand = viewpoint?.startsWith('03.')
    ? methodPlaces[Number(viewpoint.slice(3))]?.[0].split(' · ')[0]
    : expeditionStops.find(stop => stop.code === viewpoint)?.name
  expect(stand, 'a station is in view').toBeTruthy()
  const point = await page.waitForFunction(async ({ stand, action }) => {
    const project = () => (window as SceneProbe).expeditionPoint?.(stand, action)
    const before = project()
    if (!before) return null
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    const after = project()
    return after && Math.hypot(after.x - before.x, after.y - before.y) < .5 ? after : null
  }, { stand: stand!, action }, { timeout: 15000 })
  const { x, y } = (await point.jsonValue())!
  const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.className, { x, y })
  expect(hit, `${stand} / ${action} should be clickable`).toBe('expedition-canvas')
  await page.mouse.click(x, y)
}
