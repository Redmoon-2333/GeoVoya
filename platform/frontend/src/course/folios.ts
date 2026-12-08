import { storyChapters } from './chapters'
import { studyModules } from '../modules'
import { activityAnchor, activityPaths, type ActivityId } from '../inlineStudy'

const prologue = storyChapters[0]!
const opening = prologue.scenes[0]!
const journeyChapters = storyChapters.slice(1)
const journeyScenes = journeyChapters.flatMap(chapter => chapter.scenes)
export const folios = [
  { id:'scene-00', title:opening.title, chapter:prologue, scene:opening },
  { id:'story-departure', title:'入山邀请与研学地图', chapter:prologue, scene:opening },
  ...journeyChapters.flatMap(chapter => chapter.scenes.flatMap(scene => [
    { id:'scene-'+scene.code, title:scene.title, chapter, scene },
    { id:'experience-'+scene.code, title:scene.code === '05' ? '山间寒暖录' : scene.title, chapter, scene },
    ...(scene.tasks || []).flatMap(task => {
      const title = studyModules.find(item => item.id === task)!.title
      return [
        { id:'chapter-'+task, title:title+' · 卷首', chapter, scene },
        { id:'activity-'+task, title, chapter, scene },
      ]
    }),
  ])),
  { id:'module-tools', title:'科考档案与研学工具', chapter:journeyChapters[journeyChapters.length-1]! , scene:journeyScenes[journeyScenes.length-1]! },
]
export function isTitleFolio(page: (typeof folios)[number]) {
  return page.id.startsWith('scene-') || page.id.startsWith('chapter-')
}
export function isChapterOpening(page: (typeof folios)[number]) {
  return page.id === 'scene-' + page.chapter.scenes[0]!.code
}
// Sequential reading includes one opening per chapter. Explicit title links remain readable.
export function adjacentFolio(index: number, direction: -1 | 1) {
  for (let i = index + direction; i >= 0 && i < folios.length; i += direction) {
    const page = folios[i]!
    if (!isTitleFolio(page) || isChapterOpening(page)) return page
  }
}
export function resolveFolio(hash: string, study?: unknown) {
  const key = hash.replace(/^#/, '')
  const chapter = storyChapters.find(item => key === 'story-'+item.id)
  const aliases: Record<string,string> = { 'route-paper':'story-departure', 'current-task':'story-departure', 'field-invitation':'story-departure',
    'activity-tools':'module-tools', 'reflection-text':'activity-feedback' }
  const id = chapter ? 'scene-'+chapter.scenes[0]!.code : aliases[key] || key

  const index = folios.findIndex(page => page.id === id)
  if (index >= 0) return index
  if (typeof study === 'string' && Object.hasOwn(activityPaths,study)) {
    return Math.max(0,folios.findIndex(page => '#'+page.id === activityAnchor(study as ActivityId)))
  }
  return 0
}
