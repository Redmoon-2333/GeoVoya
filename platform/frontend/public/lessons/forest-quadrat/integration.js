// TM0016 用教学模拟数据。记录与三里亭实测表分开，不能按树号合并。
const key = window.geovoyaRecordKey
export const progressKey = key('geovoya:forest-survey-v4')
export const backupKey = key('geovoya:forest-survey-before-calibration')
const journalKey = key('geovoya:scene-field-notes')

export function surveyStatus(stage) {
  if (parent !== window) parent.postMessage({type:'geovoya:survey-stage', stage},location.origin)
}

// 保存报告才摘录到手记。姓名、临时草稿和图表设置不随手记导出。
export function addToJournal(report, cells, count) {
  try {
    const notes = JSON.parse(localStorage.getItem(journalKey) || '{}')
    if (!notes || typeof notes !== 'object' || Array.isArray(notes)) return false
    notes['forest-05A'] = 'TM0016 模拟调查 · 独立完成 ' + cells + ' 格，共记录 ' + count + ' 株。' + report.trim()
    localStorage.setItem(journalKey,JSON.stringify(notes))
    return true
  } catch { return false }
}
