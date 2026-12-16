import records from './quadrat-trees.json' with { type: 'json' }

export const trees = records.filter(tree => tree.dbh !== null)
export const analysisVersion = 'sanliting-2026-12-09'
export const questions = [
  { id: 'grid', title: '哪几格树木较多？', scope: '完整样地', fields: ['格位', '树号'], table: '分样方株数表', chart: '格网热力图', prompt: '比较相邻格子的株数。哪一格已调查，但没有达到起测标准的树？' },
  { id: 'dominance', title: '株数多的类群，断面积占比也高吗？', scope: '可鉴定的树木', fields: ['格位', '类群', '胸径'], table: '类群优势比较表', chart: '双点对比图', prompt: '找出两点距离最大的类群。它的株数和树干粗细怎样影响重要值？' },
  { id: 'layers', title: '两个亚层各有哪些树？', scope: '站立的活树', fields: ['类群', '亚层', '长势'], table: '亚层与类群交叉表', chart: '堆叠条形图', prompt: '先看第一亚层，再看全样地。占据上层的类群和全样地的重要值有什么区别？' },
  { id: 'crowns', title: '胸径较大的树，冠幅也较大吗？', scope: '两向冠幅齐全的树木', fields: ['胸径', '冠幅一', '冠幅二'], table: '逐株配对表', chart: '散点图', prompt: '点选胸径最大的树，再观察相近胸径的其他树。单株差异怎样体现在图上？' },
] as const
export type AnalysisId = (typeof questions)[number]['id']
type Trees = typeof trees
export type AnalysisRow = { label: string; values: (string | number)[]; ids: number[]; a: number; b: number; parts?: { name: string; ids: number[] }[] }
export type Analysis = { columns: string[]; rows: AnalysisRow[]; caption: string }

const percent = (part: number, total: number) => 100 * part / total
const ids = (items: Trees) => items.map(t => t.id)
const groupNames = (items: Trees) => [...new Set(items.map(t => t.name))]
function grid(): Analysis {
  const rows = Array.from({ length: 16 }, (_, i) => {
    const x = i % 4 + 1, y = Math.floor(i / 4) + 1
    const matches = trees.filter(t => t.x === x && t.y === y)
    return { label: `（${x}，${y}）`, values: [matches.length], ids: ids(matches), a: matches.length, b: 0 }
  })
  return { columns: ['格位 (X, Y)', '株数'], rows, caption: `16 个分样方，共 ${trees.length} 株达到起测标准。` }
}
function dominance(): Analysis {
  const known = trees.filter(t => t.name !== '死亡无法判断')
  const groups = groupNames(known).map(name => {
    const members = known.filter(t => t.name === name)
    const cells = new Set(members.map(t => `${t.x},${t.y}`)).size
    const basalArea = members.reduce((area, t) => area + Math.PI * (t.dbh! / 2) ** 2, 0)
    return { name, members, cells, basalArea }
  })
  const occurrences = groups.reduce((sum, g) => sum + g.cells, 0)
  const totalArea = groups.reduce((sum, g) => sum + g.basalArea, 0)
  const rows = groups.map(g => {
    const a = percent(g.members.length, known.length), b = percent(g.basalArea, totalArea), f = percent(g.cells, occurrences)
    const importance = (a + b + f) / 3
    return { label: g.name, values: [g.members.length, g.cells, a.toFixed(2), f.toFixed(2), b.toFixed(2), importance.toFixed(2)], a, b, importance, ids: ids(g.members) }
  }).sort((p, q) => q.importance - p.importance)
  return { columns: ['类群', '株数', '出现格数', '相对密度 %', '相对频度 %', '相对显著度 %', '重要值 %'], rows, caption: `${known.length} 株可鉴定林木，${occurrences} 次类群出现，合计胸高断面积 ${totalArea.toFixed(2)} cm²。` }
}
function layers(): Analysis {
  const live = trees.filter(t => !['枯立木', '倒伏', '死亡'].includes(t.status || ''))
  const names = groupNames(live)
  const rows = [1, 2].map(layer => {
    const members = live.filter(t => t.layer === layer)
    const parts = names.map(name => ({ name, ids: ids(members.filter(t => t.name === name)) }))
    return { label: layer === 1 ? '第一亚层' : '第二亚层', parts, values: [...parts.map(p => p.ids.length), members.length], a: members.length, b: 0, ids: ids(members) }
  })
  return { columns: ['亚层', ...names, '合计'], rows, caption: `统计 ${live.length} 株站立活树，包含微倾伏且存活的水杉。` }
}
function crowns(): Analysis {
  const rows = trees.flatMap(t => {
    if (!t.crown?.includes('×')) return []
    const [east, north] = t.crown.split('×').map(Number)
    const a = t.dbh!, b = (east! + north!) / 2
    return [{ label: `${t.id} 号`, values: [a, east!, north!, b.toFixed(2)], a, b, ids: [t.id] }]
  })
  const meanX = rows.reduce((sum, t) => sum + t.a, 0) / rows.length
  const meanY = rows.reduce((sum, t) => sum + t.b, 0) / rows.length
  const cov = rows.reduce((s, t) => s + (t.a - meanX) * (t.b - meanY), 0)
  const variance = (axis: 'a' | 'b', mean: number) => rows.reduce((s, t) => s + (t[axis] - mean) ** 2, 0)
  const r = cov / Math.sqrt(variance('a', meanX) * variance('b', meanY))
  return { columns: ['树号', '胸径 cm', '冠幅一 m', '冠幅二 m', '平均冠幅 m'], rows, caption: `${rows.length} 株有两向读数，Pearson 相关系数 r = ${r.toFixed(3)}。` }
}
export const analyzeQuadrat: Record<AnalysisId, () => Analysis> = { grid, dominance, layers, crowns }
