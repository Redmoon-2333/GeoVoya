import { request } from '../api'
import { demoMode } from '../demo'
import type { useFieldworkStore } from '../stores/fieldwork'
import type { ArtifactFields } from '../types'
import { geographyState, saveGeographyState, type GeographyState } from './geography'
import { trail, type TrailLog } from './trailCampaign'

type Fieldwork = ReturnType<typeof useFieldworkStore>

const photoFacts: Record<string, { visible: string; use: string }> = {
  'photo-floor': { visible: '画面记录了倒木、林下植被与地表覆盖。', use: '可对读倒木和地表覆盖在画面中的相对位置。' },
  'photo-detail': { visible: '画面记录了树干表面和周围的植物。', use: '可对读树干表面特征与周边植被。' },
  'photo-canopy': { visible: '画面记录了仰视的枝叶与枝叶间透出的光。', use: '可对读林冠疏密和这幅画面中的光照。' },
}

function completed(log: TrailLog) {
  return trail.filter(({ beat }) => {
    const ids = log.solved[beat.id]
    if (!ids?.length) return false
    if (beat.freePick) return ids.length === 1 && beat.objects.some(obj => obj.id === ids[0])
    if (ids.length !== beat.answer.length) return false
    if (beat.verb === 'multi') return beat.answer.every(id => ids.includes(id))
    return beat.answer.every((id, i) => id === ids[i])
  })
}

function receiptNumber(value: string) {
  // A repeat of identical choices has one catalogue number, even after an interrupted POST.
  let hash = 0xcbf29ce484222325n
  for (const octet of new TextEncoder().encode(value)) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(octet)) * 0x100000001b3n)
  }
  return hash.toString(16).padStart(16, '0')
}

function saveBeltNote(text: string) {
  // Another tab can have edited the lesson since this game opened.
  const raw = localStorage.getItem('geovoya:tianmu-causes-v9')
  let state = geographyState.value
  if (raw) {
    try {
      const saved = JSON.parse(raw) as GeographyState
      if (!saved?.notes || !Array.isArray(saved.saved) || !Array.isArray(saved.visited)) return
      state = { ...state, ...saved }
    } catch { return }
  }
  if (state.notes.VE03?.text.trim()) return
  saveGeographyState({
    ...state,
    notes: { ...state.notes, VE03: { text, updated_at: new Date().toISOString() } },
  })
}

async function archive(store: Fieldwork, log: TrailLog) {
  await store.refresh()
  const steps = completed(log)
  const chosen = steps.find(({ beat }) => beat.id === 'personal-print')
  const photoId = chosen && log.solved[chosen.beat.id]?.[0]
  const photo = store.resources.find(item => item.id === photoId)
  const facts = photo && photoFacts[photo.id]
  if (!photo || !facts) throw new Error('请先选好要寄出的实景照片，再保存回信。')

  const message = log.message.trim()
  if (message.length > 5000) throw new Error('留言超过 5000 字，请缩短后再寄出。')
  const signature = steps.map(({ beat }) => [beat.id, beat.verb === 'multi' ? [...log.solved[beat.id]!].sort() : log.solved[beat.id]])
  const number = receiptNumber(JSON.stringify([signature, message]))
  const mark = '山径回执 ' + number
  const receiptKey = 'geovoya:trail-receipt:' + (demoMode ? 'demo:' : 'service:') + number
  const source = photo.filename + '（' + photo.source_version + '）'
  const scope = photo.scope || '仅限这张照片的可见范围，拍摄点和海拔需另行核实。'
  const fact = '三维考察操作记录：为回信选取实景照片《' + photo.title + '》。' + facts.visible
  if (!store.observations.some(item => item.node_id === photo.node_id)) {
    await store.saveObservation({ node_id: photo.node_id, fact, evidence: '团队实景照片：' + source + '。' + scope, question: '' })
  }
  const transect = steps.find(({ beat }) => beat.id === 'relief-pin')
  if (transect) {
    saveBeltNote('三维课程剖面操作记录：将样点铜钉放入 950 米处的常绿与落叶阔叶混交林带。这里的海拔来自课程模型，不能据此确定所选实景照片的采集海拔。')
  }
  if (!store.isFavorite(photo.id)) await store.collect(photo.id)
  const favorite = store.favorites.find(item => item.resource_id === photo.id)
  if (!favorite) throw new Error('这张照片的收藏尚未同步，请再次投递。')
  let analysis = store.analyses.find(item => item.favorite_id === favorite.id)
  if (!analysis) {
    analysis = await store.saveAnalysis({
      favorite_id: favorite.id, theme_id: 'cryptomeria', question_id: 'symptoms',
      observed: fact, meaning: facts.use, missing: '要解释变化的原因，还需核实采集点，并补充相同视角的多期记录。',
      role: 'background', scope, on_board: true,
    })
  }

  if (message && !store.data?.reflection?.text?.trim()) {
    await request('/reflection', { method: 'PUT', body: JSON.stringify({ text: message }) })
    await store.refresh()
  }

  // Only the analysis belonging to the actual chosen print may be cited.
  const canCite = analysis.on_board && analysis.theme_id === 'cryptomeria'
  const fieldEntries = steps.flatMap(({ beat }) => {
    if (!beat.evidence || beat.id === 'return-to-sender') return []
    return ['· ' + beat.evidence]
  })
  const content = [
    '阿芜，见信好。',
    '这次寄给你的是《' + photo.title + '》。' + facts.visible + facts.use,
    '实景附件：' + source + '\n来源：' + photo.source + '\n适用范围：' + scope,
    fieldEntries.length ? '随信的三维模拟考察记录\n' + fieldEntries.join('\n') : '',
    message ? '同行者亲笔留言\n' + message : '',
    '天目山口寄',
  ].filter(Boolean).join('\n\n')
  const fields: ArtifactFields = {
    theme_id: 'cryptomeria', title: '给阿芜的山径回信 · ' + photo.title,
    summary: '本次寄回实景照片《' + photo.title + '》，附三维模拟考察操作记录。' + mark,
    content, evidence_ids: canCite ? [analysis.id] : [], status: canCite ? 'archived' : 'draft',
  }
  let priorId: string | null = null
  try { priorId = localStorage.getItem(receiptKey) } catch { /* The catalogue mark also identifies a previously delivered copy. */ }
  const previous = store.artifacts.find(item => item.id === priorId || item.summary.endsWith(mark))
  if (previous) {
    // Leave the student's revised letter and intentionally unposted analysis intact.
    if (previous.status === 'draft' && canCite && previous.title === fields.title
      && previous.summary === fields.summary && previous.content === fields.content && !previous.evidence_ids.length) {
      await store.saveArtifact(fields, previous.id)
    }
    return
  }
  const result = await store.saveArtifact(fields)
  try { localStorage.setItem(receiptKey, result.id) } catch { /* The receipt number is already in the saved entry. */ }
}

let queue: Promise<void> = Promise.resolve()

export async function archiveTrail(store: Fieldwork, log: TrailLog): Promise<void> {
  const run = () => archive(store, log)
  if (globalThis.navigator?.locks) {
    await navigator.locks.request('geovoya:trail-archive:' + (demoMode ? 'demo' : 'service'), run)
    return
  }
  const current = queue.then(run)
  queue = current.catch(() => {})
  await current
}
