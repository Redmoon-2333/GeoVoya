import { downloadText, knowledge, photoCredit } from '../curriculum'
import { credits } from './botany/images'
import { botanySources } from './botany/sources'
import { sceneArt, storyScenes } from './chapters'
import { methods } from './methods'

interface Landmark {
  caption: string
  author?: string
  license?: string
  source?: string
  path: string
  changes: string
}
interface TreePhoto {
  file: string
  credit: string
  license: string
  licenseUrl?: string
  source: string
  photoUrl: string
  taxonomySource?: string
}

async function lessonData<T>(path: string): Promise<T> {
  const response = await fetch('/lessons/' + path)
  if (!response.ok) throw new Error(path)
  return response.json()
}

// 内嵌课程随各自的图集更新，下载时读随课清单，不重复维护照片名单。
export async function downloadMaterials(resources: {title: string; source: string}[]) {
  const [landmarks, photos, atlas] = await Promise.all([
    lessonData<{ landmarks: { photos: Landmark[] } }>('sources.json'),
    lessonData<Record<string, TreePhoto>>('forest-quadrat/assets/photos.json'),
    lessonData<Record<string, { source: string; url: string }>>('forest-quadrat/assets/atlas.json'),
  ])
  const lines = ['GeoVoya 虚拟研学综合平台 · 课程素材清单']
  const section = (name: string) => lines.push('', '【' + name + '】')
  const row = (...fields: (string | undefined)[]) => lines.push(fields.filter(Boolean).join(' · '))

  section('山行影像与全景')
  for (const scene of storyScenes) {
    if (scene.source) row(scene.title, scene.source)
    for (const photo of scene.images || []) row(photo.caption, photo.credit, photo.href)
    const art = sceneArt[scene.code]
    if (art) row(art.caption, art.credit, art.src)
  }
  for (const photo of landmarks.landmarks.photos) {
    const license = photo.license === 'CC BY-SA 4.0' ? 'https://creativecommons.org/licenses/by-sa/4.0/'
      : photo.license === 'CC BY 3.0' ? 'https://creativecommons.org/licenses/by/3.0/' : ''
    row(photo.caption, photo.path, photo.author, photo.license, license, photo.source, photo.changes)
  }
  for (const item of resources) row(item.title, photoCredit(item.source))
  row('天目山全景', '研学团队拍摄')
  row('古道、柳杉衰退、孑遗植物保护全景', '地理组提供', '720 云')

  section('望闻问切 · 观察照片与图示')
  for (const [id, item] of Object.entries(credits)) {
    row(id, item.creator, item.license, item.licenseUrl, item.source, item.internal ? '' : '等比缩放并转为 WebP')
  }
  section('植物图鉴与参考资料')
  for (const item of methods.assets) {
    if (item.source_url) row(item.caption, item.creator, item.license, item.license_url, item.source_url, item.changes)
  }
  for (const item of Object.values(botanySources)) row(item.title, item.url)

  section('森林样方调查')
  row('样地与物种名录', '浙江大学 GinkgoDB · Gu et al. (2022), Database, baac046', 'https://ginkgo.zju.edu.cn/quadrat/detail/?id=TM0016')
  row('天目山紫楠种群研究', 'https://zlxb.zafu.edu.cn/article/doi/10.11833/j.issn.2095-0756.20190631?viewType=HTML')
  row('取样方法', '《样方调查》、三里亭 1 号调查表、《中国植被志》研编内容与规范', 'https://www.plant-ecology.com/article/2020/1005-264X/1005-264X-44-2-128.shtml')
  row('激光雷达', '扫描区 3409 和 2030 单木表，3409 号点云')
  row('TM0016 逐株数据为模拟数据。部分图鉴照片限非商业使用。')
  for (const [name, item] of Object.entries(photos)) {
    const url = item.licenseUrl || (item.license === 'cc0'
      ? 'https://creativecommons.org/publicdomain/zero/1.0/'
      : 'https://creativecommons.org/licenses/' + item.license.replace(/^cc-/, '') + '/4.0/')
    row(name, item.file, item.credit, item.license, url, item.source, item.photoUrl, item.taxonomySource)
  }
  for (const [name, item] of Object.entries(atlas)) row(name, item.source, item.url)
  section('星球植被图鉴')
  row('地球纹理', 'NASA Blue Marble 衍生素材')
  row('植物插画', '原课程提供的 AI 插画')
  row('生态区边界', 'Dinerstein 等，RESOLVE Ecoregions 2017，简化边界', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/')
  row('植被知识卡片', '维基百科《植被》重组、简化并添加探究问题', 'https://zh.wikipedia.org/wiki/植被', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/')
  section('课程资料与观测记录')
  for (const item of knowledge) row(item.title, item.source)
  row('土壤采样与沿线海拔', '地理组研学资料第 11 版，土样见 L04 表 2')
  row('望闻问切', '气味与触感记录为练习样例')
  downloadText('GeoVoya-课程素材清单.txt', '\uFEFF' + lines.join('\r\n'))
}
