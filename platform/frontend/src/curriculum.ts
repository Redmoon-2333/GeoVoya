export const bands = [
  { id: 'evergreen', title: '常绿阔叶林', range: '700 m 以下', note: '看一看叶片的形状，再比较树冠下各层植物的疏密。' },
  { id: 'mixed', title: '常绿—落叶阔叶混交林', range: '850–1100 m', note: '对照同一地点不同季节的照片，辨认常绿树和落叶树。' },
  { id: 'deciduous', title: '落叶阔叶林', range: '1100–1380 m', note: '比较落叶前后的林冠，林下的光照有什么变化？' },
  { id: 'dwarf', title: '落叶针叶混交林', range: '1380–1506 m', note: '比较山顶和上部山坡的植株高度，想想风、气温和地形会怎样影响它们。' },
]

export const topicDrafts: Record<string, { questions: string[]; needs: string; product: string }> = {
  cryptomeria: { questions: ['识别可见现象', '寻找比较对象', '提出可能解释', '检验证据与解释', '说明局限与建议'], needs: '健康与受损样点、树龄、土壤 pH、酸沉降及病虫害资料', product: '古树保护建议书' },
  bamboo: { questions: ['识别毛竹分布', '比较不同时期边界', '分析环境与经营因素', '检验群落影响', '提出管理建议'], needs: '多期遥感影像、竹阔混交林对照、土壤与经营记录', product: '毛竹扩张调查报告' },
  relict: { questions: ['认识孑遗植物', '比较分布与生境', '回溯第四纪环境', '检验避难所假设', '提出生境保护建议'], needs: '物种与分布点、地形气候资料、古环境研究', product: '孑遗植物保护解说' },
  tea: { questions: ['观察茶园环境', '比较海拔与坡向', '联系水热与土壤', '检验适生条件', '权衡利用与保护'], needs: '茶园样点、温湿度与云雾记录、土壤及经营资料', product: '云雾茶适生条件报告' },
}

// 对照课程原资料（西天目山 V9 · VE01、VE05），保留最高带在两份资料中的不同名称。
export const beltSource = '西天目山垂直地带性课程、《天目山土壤与气候的垂直地带性》第 1 节'

// 旧收藏的出处包含素材目录。只转换已知目录，保留其他资料的署名原文。
export function photoCredit(source: string) {
  if (source.startsWith('团队提供 / 天目山柳杉照片-2026 / 天目山照片-202608 / 普通照片-ziyao / ')) {
    return '团队提供 · ziyao'
  }
  if (source.startsWith('团队提供 / 天目山全景图片-202608 / CAM_001')) return '团队提供'
  return source
}

export const knowledge = [
  { id: 'vegetation', category: '植被', title: '西天目山的四个植被带', text: '从山脚往上，700 m 以下为常绿阔叶林，850–1100 m 为常绿—落叶阔叶混交林，1100–1380 m 为落叶阔叶林，1380–1506 m 为落叶针叶混交林。原资料把最高带称为「落叶矮林」。700–850 m 是植被过渡区，树种组成会逐渐变化。', source: beltSource, tags: ['海拔', '带谱', '垂直地带性'] },
  { id: 'soil', category: '土壤', title: '土壤与植被的垂直分异', text: '600 m 以下以红壤为主，600–1200 m 以黄壤为主，1200 m 以上以棕黄壤为主。把这些高度和植被带对照一下。哪些边界没有重合？试着从成土母质、水热条件和生物作用寻找线索。', source: '《天目山土壤与气候的垂直地带性》第 1 节', tags: ['红壤', '黄壤', '海拔'] },
  { id: 'water', category: '土壤', title: '东南坡的土壤含水率随海拔怎样变化？', text: '2022 年东南坡调查中，海拔 400、800、1000、1300、1500 m 处的表层土壤（0–20 cm）含水率均值依次为 27.36%、35.12%、40.40%、42.51%、43.89%。这些数据只代表当次调查的样地，不能用来推算照片拍摄点的含水率。', source: '《天目山土壤与气候的垂直地带性》表 2-1', tags: ['含水率', '对照', '数据'] },
  { id: 'climate', category: '气候', title: '海拔变化怎样影响植被？', text: '海拔升高会改变热量条件。比较两处植被时，还要看坡向、土壤和水分。仅凭一张照片，无法把群落差异归因于海拔。换个季节或样地，土壤湿度随海拔变化的趋势也可能不同。', source: '《植物地理学野外实习》第 1.2.2 节、《天目山土壤与气候的垂直地带性》第 2.1.1 节', tags: ['水热', '坡向', '温度'] },
  { id: 'method', category: '方法', title: '先描述现象，再提出解释', text: '「画面左上方的树冠较稀疏」是观察，「可能与酸雨有关」是推测。要检验这个推测，可以找健康样点作对照，核对拍摄时间和环境记录。有没有与推测相反的例子？', source: '课程观察任务 · 现象与解释', tags: ['柳杉', '证据', '观察'] },
  { id: 'season', category: '方法', title: '怎样用夏秋照片判断树木是否落叶？', text: '先核对拍摄时间，再找同一地点、视角相近的夏秋照片，比较同一株树的枝叶。两张照片若来自不同地点，看到的差异可能与生境有关，不能直接当作季节变化的证据。', source: '课程观察任务 · 季节对比', tags: ['季节', '常绿', '落叶'] },
]

export function downloadText(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }))
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
