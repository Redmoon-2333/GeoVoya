import { computed, ref } from 'vue'
import { localState } from '../localState'
import { checkPlot, distance, horizontalArea, insidePlot, surveyTrees, type SurveyPoint } from './quadratGeometry'

interface DrawnPlot {
  corners: SurveyPoint[]
  closed: boolean
  counted: number[]
  verified: boolean
  hasVerified: boolean
  remarks: string
  saved: string
}

export function useDrawnQuadrat() {
  const empty = (): DrawnPlot => ({ corners: [], closed: false, counted: [], verified: false, hasVerified: false, remarks: '', saved: '' })
  const plot = localState<DrawnPlot>('quadrat-drawn-v1', empty())
  const feedback = ref('')
  const lastTree = ref<number | null>(null)
  const editingCorner = ref<number | null>(null)
  function selectCorner(i: number) {
    if (plot.value.closed || !plot.value.corners[i]) return
    editingCorner.value = editingCorner.value === i ? null : i
    feedback.value = editingCorner.value === null ? '' : '请点地面替换此角的位置，也可以用「坐标落桩」输入新坐标。'
  }
  const confirmRedraw = ref(false)
  const countedRows = computed(() => plot.value.counted.map(id => surveyTrees.find(tree => tree.id === id)!).filter(Boolean))
  const area = computed(() => horizontalArea(plot.value.corners))
  const tally = computed(() => {
    const counts = new Map<string, number>()
    for (const tree of countedRows.value) counts.set(tree.name, (counts.get(tree.name) ?? 0) + 1)
    return [...counts.entries()]
  })
  const sides = computed(() => {
    const vertices = plot.value.corners
    const pairs = vertices.slice(1).map((p, i) => distance(vertices[i]!, p))
    if (vertices.length === 4) pairs.push(distance(vertices[3]!, vertices[0]!))
    return pairs
  })
  function addCorner(point: SurveyPoint) {
    if (plot.value.closed) return
    const i = editingCorner.value
    if (plot.value.corners.length === 4 && i === null) {
      feedback.value = '四个角点已就位。请闭合样方，或选择角点移桩。'
      return
    }
    if (!Number.isFinite(point.x) || !Number.isFinite(point.z)) return
    if (plot.value.corners.some((p, index) => index !== i && distance(p, point) < 0.05)) {
      feedback.value = '当前落点和已有角点重叠，请换一个位置。'
      return
    }
    if (i !== null) {
      plot.value.corners[i] = {...point}
      editingCorner.value = null
      feedback.value = String.fromCharCode(65+i) + ' 角已移到新位置。'
      return
    }
    plot.value.corners.push({ x: point.x, z: point.z })
    feedback.value = ''
  }
  function undoCorner() {
    if (plot.value.closed) return
    plot.value.corners.pop()
    editingCorner.value = null
    feedback.value = ''
  }
  function closePlot() {
    const error = checkPlot(plot.value.corners)
    if (error) { feedback.value = error; return }
    plot.value.closed = true
    feedback.value = '样绳已经闭合。沿边走一圈，再从一侧向另一侧逐株清点。'
  }
  function countTree(id: number) {
    if (!plot.value.closed || plot.value.verified) return
    const tree = surveyTrees.find(t => t.id === id)
    if (!tree) {
      feedback.value = '这株在背景林地中，没有对应本样地的达标乔木记录。'
      return
    }
    lastTree.value = id
    if (!insidePlot(tree.position, plot.value.corners)) {
      feedback.value = id + ' 号的树干基部在样绳外，请跳过这株。'
      return
    }
    if (plot.value.counted.includes(id)) {
      feedback.value = id + ' 号已经挂签，重复点选只记一次。'
      return
    }
    plot.value.counted.push(id)
    feedback.value = id + ' 号 · ' + tree.name + '，已登记。'
  }
  function undoTree() {
    if (plot.value.verified) return
    const id = plot.value.counted.pop()
    feedback.value = id ? '已撤回 ' + id + ' 号，可重新登记。' : ''
    lastTree.value = null
  }
  function verify() {
    if (!plot.value.closed) return
    const missed = surveyTrees.filter(t => insidePlot(t.position, plot.value.corners) && !plot.value.counted.includes(t.id))
    if (missed.length) {
      const cells = [...new Set(missed.map(t => '（' + t.x + '，' + t.y + '）'))]
      feedback.value = '还有 ' + missed.length + ' 株未登记。请到 ' + cells.join('、') + ' 格内，再找找被树冠遮住的树干。'
      return
    }
    plot.value.verified = true
    plot.value.hasVerified = true
    feedback.value = plot.value.counted.length ? '已对上样方内的全部记录。' : '已核对，本方内没有达到起测胸径的乔木。'
  }
  function redraw() {
    plot.value = { ...empty(), saved: plot.value.saved, hasVerified: plot.value.hasVerified }
    lastTree.value = null
    confirmRedraw.value = false
    feedback.value = ''
  }
  const drawnJournal = computed(() => {
    const coordinates = plot.value.corners.map(p => '(' + p.x.toFixed(1) + ', ' + p.z.toFixed(1) + ')').join(' → ')
    const composition = tally.value.map(([name, count]) => name + ' ' + count + ' 株').join('、')
    return '三里亭自由样方 · 教学定位的四角水平坐标（m）' + coordinates +
      '。面积 ' + area.value.toFixed(1) + ' m²。按树干基部计入，登记 ' + plot.value.counted.length + ' 株达标乔木' +
      (composition ? '，' + composition : '') + '。密度每 100 m² ' +
      (area.value ? 100 * plot.value.counted.length / area.value : 0).toFixed(1) + ' 株。' + plot.value.remarks.trim()
  })
  return { plot, feedback, lastTree, editingCorner, selectCorner, confirmRedraw, area, tally, sides, drawnJournal, addCorner, undoCorner, closePlot, countTree, undoTree, verify, redraw }
}
