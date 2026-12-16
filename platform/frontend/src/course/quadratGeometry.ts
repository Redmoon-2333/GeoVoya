import records from './quadrat-trees.json' with { type: 'json' }

/** Horizontal metres from the origin of the 20 m teaching grid. */
export interface SurveyPoint { x: number; z: number }

// The sheet locates each stem to a 5 m cell. The within-cell placement is illustrative.
export const surveyTrees = records.filter(record => record.dbh !== null).map(record => ({
  ...record,
  position: {
    x: (record.x - 1) * 5 + 0.65 + (record.id * 59 % 90) / 24,
    z: (record.y - 1) * 5 + 0.65 + (record.id * 83 % 91) / 25,
  },
}))

export const distance = (a: SurveyPoint, b: SurveyPoint) => Math.hypot(a.x - b.x, a.z - b.z)
const cross = (a: SurveyPoint, b: SurveyPoint, c: SurveyPoint) =>
  (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)

export function horizontalArea(corners: SurveyPoint[]) {
  return Math.abs(corners.reduce((sum, p, i) => {
    const q = corners[(i + 1) % corners.length]!
    return sum + p.x * q.z - q.x * p.z
  }, 0)) / 2
}

export function checkPlot(corners: SurveyPoint[]) {
  if (corners.length !== 4) return '沿边界依次落下四个角点。'
  if (corners.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.z))) return '点位无效，请重新定界。'
  if (corners.some(p => p.x < -1.5)) return '边界进入了林道，路缘的光照和踩踏条件不同。请把样方移到均一林段。'
  if (corners.some(p => p.x > 22)) return '样方跨到了溪沟，水分条件会随位置改变。请沿同一坡位重新选点。'
  if (corners.some(p => p.x < 0 || p.x > 20 || p.z < 0 || p.z > 20)) return '部分样方超出有调查记录的林地，请把四个点都放在 20 m × 20 m 的实测格网内。'
  const turns = corners.map((p, i) => cross(p, corners[(i + 1) % 4]!, corners[(i + 2) % 4]!))
  if (!turns.every(turn => turn > 0) && !turns.every(turn => turn < 0)) return '边界交叉或折回了。请从同一方向绕样方走一周，依次落点。'
  return ''
}

/** Trunk centres exactly on an edge are included in this single-plot exercise. */
export function insidePlot(point: SurveyPoint, corners: SurveyPoint[]) {
  if (corners.length !== 4) return false
  const turns = corners.map((p, i) => cross(p, corners[(i + 1) % 4]!, point))
  const epsilon = 1e-6
  return turns.every(t => t >= -epsilon) || turns.every(t => t <= epsilon)
}
