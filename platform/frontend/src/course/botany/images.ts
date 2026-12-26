import photos from './photos.json'
import { demoMode } from '../../demo'
import rootDiagram from './root-system.svg?url'

export interface Credit {
  group: string
  creator: string
  license: string
  licenseUrl: string
  source: string
  internal: boolean
}
// 图像路径和课程素材清单使用同一份许可记录。
export const credits: Record<string, Credit> = {...photos}
if (demoMode) credits.p06 = {
  ...photos.p06, creator:'GeoVoya',license:'教学示意',source:'',licenseUrl:'',
}
export function imagePath(key: string) {
  if (!Object.hasOwn(credits,key)) return ''
  if (demoMode && key==='p06') return rootDiagram
  return credits[key]!.internal ? '/api/v1/plant-views/' + key : '/media/identification/study/' + key + '.webp'
}
export const scenes: Record<string,string> = {
  x31:'林下观察点一', x32:'林下观察点二', x41:'林下观察点三', x61:'山顶岩坡', x75:'步道两侧的树',
  x79:'五世同堂', x80:'山路旁的高树', x83:'林中步道', x84:'雾中的柳杉林', x93:'沿石阶看林下',
}
