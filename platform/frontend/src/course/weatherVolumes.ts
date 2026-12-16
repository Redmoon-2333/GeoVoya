import { readonly, ref } from 'vue'
import { recordKey } from '../account'

export const weatherVolumes = [
  { id:'charts', title:'格物图谱', subtitle:'自由研读' },
  { id:'figures', title:'山野图鉴', subtitle:'科研图件' },
  { id:'notes', title:'科研手记', subtitle:'方法与局限' },
] as const
export type WeatherVolumeId = typeof weatherVolumes[number]['id']

const receiptPrefix = 'geovoya:weather-volumes:'
function readReceipts(): WeatherVolumeId[] {
  const prefix = recordKey(receiptPrefix)
  if (prefix === receiptPrefix) return []
  try {
    return weatherVolumes.filter(volume => localStorage.getItem(prefix + volume.id) === '1').map(volume => volume.id)
  } catch { return [] }
}
const receipts = ref(readReceipts())
export const collectedWeatherVolumes = readonly(receipts)
window.addEventListener('storage', event => {
  if (event.key === null || event.key.startsWith(recordKey(receiptPrefix))) receipts.value = readReceipts()
})
window.addEventListener('pageshow', () => { receipts.value = readReceipts() })

export function weatherVolumeTarget(id?: WeatherVolumeId) {
  const demo = new URLSearchParams(location.search).get('demo')
  return { path:'/', query:{ ...(demo ? {demo} : {}), weatherVolume:id || 'shelf' }, hash:'#experience-05' }
}
