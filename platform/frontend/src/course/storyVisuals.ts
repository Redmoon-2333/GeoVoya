import { storyScenes } from './chapters'

const landmarks = '/lessons/tianmu/landmarks/'
const forest = `${landmarks}tianmu-forest-1.webp`
const ridge = `${landmarks}xianrending-view-3.webp`
const slope = `${landmarks}xianrending-view-2.webp`

type Transition = 'mist' | 'push' | 'trunk' | 'threshold' | 'open' | 'profile' | 'match' | 'rise' | 'return'

interface SceneVisual {
  transition: Transition
  focus: number
  mobile: number
  src?: string
  mobileSrc?: string
  credit?: string
  caption?: string
}

const visuals: Record<string, SceneVisual> = {
  '00': { transition: 'mist', focus: 51, mobile: 58 },
  '01': { transition: 'mist', focus: 45, mobile: 46, src: ridge, caption: '沿云雾中的山脊辨认方位', credit: '用户实地采集' },
  '02': { transition: 'push', focus: 52, mobile: 58, src: forest },
  '03': { transition: 'trunk', focus: 49, mobile: 49, src: '/story/forest-steps.webp', mobileSrc: '/story/forest-steps-mobile.webp', caption: '林间石阶 · 情境配图', credit: '地理组提供' },
  '04': { transition: 'threshold', focus: 43, mobile: 48, src: `${landmarks}chanyuan.webp`, caption: '禅源寺外景 · 寺院情境配图', credit: 'Yxh1433 · CC BY-SA 4.0' },
  '05': { transition: 'open', focus: 46, mobile: 45, src: slope },
  '05A': { transition: 'profile', focus: 46, mobile: 45, src: slope, caption: '山景与轮廓过渡 · 示意', credit: '底图：用户实地采集' },
  '06': { transition: 'match', focus: 61, mobile: 53, src: slope },
  '07': { transition: 'push', focus: 36, mobile: 40 },
  '08': { transition: 'match', focus: 49, mobile: 51 },
  '09': { transition: 'rise', focus: 45, mobile: 48, src: forest },
  '10': { transition: 'push', focus: 52, mobile: 54, src: `${landmarks}tianmu-tree.webp` },
  '11': { transition: 'return', focus: 51, mobile: 58, src: ridge },
}

export const storyVisuals = storyScenes.map(scene => {
  const art = visuals[scene.code]!
  const photo = scene.images?.[0]
  return {
    code: scene.code,
    ...art,
    src: art.src ?? photo?.src ?? ridge,
    caption: art.caption ?? (art.src && art.src !== photo?.src ? '西天目山 · 情境配图' : photo?.caption ?? '西天目山山景'),
    credit: art.credit ?? (art.src && art.src !== photo?.src ? '课程影像' : photo?.credit ?? '用户实地采集'),
  }
})
