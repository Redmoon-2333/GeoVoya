import type { TrailBeat, TrailObject } from './trailTypes'

// option is the original course answer represented by picking this physical object.
type SpecimenObject = TrailObject & { option?: string }
type SpecimenBeat = Omit<TrailBeat, 'question' | 'objects'> & {
  question: { index: number; complete: boolean }
  objects: SpecimenObject[]
}

const swatches: SpecimenObject[] = [
  { id: 'hairy', option: 'hairy', label: '有毛', kind: 'sample', variant: 2, slot: 0, detail: '侧光下，一层细毛在叶面投下短影。' },
  { id: 'papery', option: 'papery', label: '纸质', kind: 'sample', variant: 0, slot: 3, detail: '从折起的边角能看见整张薄片的厚度。' },
  { id: 'smooth', option: 'smooth', label: '光滑', kind: 'sample', variant: 3, slot: 4, detail: '光斑扫过平整的表面，没有突起的绒毛。' },
  { id: 'leathery', option: 'leathery', label: '革质', kind: 'sample', variant: 1, slot: 2, detail: '卷起的切边厚实，整张片仍能挺住。' },
]

const route: SpecimenBeat[] = [
  {
    id: 'first-look', question: { index: 0, complete: true },
    title: '从哪里看这棵树', voice: '过了弯，一棵高树从坡脚一直长到雾里。有人在路边留了张猜树名的签。',
    task: '给第一次观察取景，让后来的人也能看出你看到了什么。', verb: 'frame',
    objects: [
      { id: 'guess-tag', option: 'B', label: '猜名木签', kind: 'post', slot: 3, detail: '木签只写了一个猜测的树名。' },
      { id: 'whole-tree', option: 'A', label: '坡脚整株', kind: 'tree', slot: 2, detail: '从这里能看清主干、树冠和它所在的坡位。' },
    ],
    answer: ['whole-tree'], success: '树冠、主干和坡位都收进了第一张底片。现在走近看看枝头。', miss: '只拍木签，下一位观察者就看不到树本身了。后退一点再取景。',
    evidence: '整株与坡位的观察底片', effect: 'flash',
  },
  {
    id: 'cedar-shoot', question: { index: 1, complete: true },
    title: '辨认风折枝', voice: '头顶的柳杉小枝上，一枚枚细叶尖端收窄，绕着枝条排列。风把几种树的断枝吹到了一起。',
    task: '从地面找出与头顶柳杉相符的枝梢。', verb: 'pick',
    objects: [
      { id: 'lobed', option: 'B', label: '掌裂枝', kind: 'branch', variant: 1, slot: 0, detail: '宽大的单片叶分成几个像手指一样的裂片。' },
      { id: 'pinnate', option: 'C', label: '羽状枝', kind: 'branch', variant: 2, slot: 2, detail: '小叶沿一条叶轴两侧排开。' },
      { id: 'awl', option: 'A', label: '细叶枝', kind: 'branch', variant: 0, slot: 1, detail: '每片叶细长如锥，沿小枝螺旋着生。' },
    ],
    answer: ['awl'], success: '这枝的细叶呈钻形至线形，排列也和头顶的小枝相符。', miss: '沿枝梢看一圈，再比每片叶的形状和着生位置。',
    evidence: '柳杉枝梢形态', effect: 'canopy',
  },
  {
    id: 'cedar-triptych', question: { index: 2, complete: true },
    title: '拼回三联标本照', voice: '标本匣盖上还留着三张底片的顺序，匣里的材料却在下坡时滚乱了。',
    task: '按底片顺序依次取回枝叶、树皮、球果。', verb: 'order',
    objects: [
      { id: 'scale-ball', option: 'W-LS-CONE-01', label: '褐色鳞团', kind: 'cone', slot: 0, detail: '木质鳞片聚成一个近球形的小团。' },
      { id: 'ridged-strip', option: 'W-LS-BARK-01', label: '纵裂薄条', kind: 'bark', variant: 1, slot: 1, detail: '裂纹顺着长轴，纤维边缘微微翘起。' },
      { id: 'green-spray', option: 'W-LS-LEAF-01', label: '绿色枝梢', kind: 'branch', variant: 0, slot: 2, detail: '绿色细叶沿着小枝密生。' },
    ],
    answer: ['green-spray', 'ridged-strip', 'scale-ball'], success: '三张底片各自找到了对应部位。那团木质鳞片是柳杉的球果。', miss: '先对绿色枝梢，再对纵裂薄条，最后找木质鳞片聚成的球状物。',
    evidence: '柳杉三联标本照', effect: 'stamp',
  },
  {
    id: 'cedar-evidence', question: { index: 3, complete: true },
    title: '为柳杉装一个证物袋', voice: '要请山上的护林员复核柳杉。尺杆上有个树高刻度，脚边还有三份带特征的材料。',
    task: '选出应一起送去做形态比对的材料，再封袋。', verb: 'multi',
    objects: [
      { id: 'height', option: 'A', label: '单独的树高刻度', kind: 'stake', slot: 0, detail: '刻度只记下这棵树有多高。' },
      { id: 'ripe-cone', option: 'C', label: '成熟球果', kind: 'cone', slot: 3, detail: '木质种鳞聚成近球形。' },
      { id: 'twig', option: 'B', label: '带叶小枝', kind: 'branch', variant: 0, slot: 4, detail: '可以对照叶形及排列。' },
      { id: 'trunk-strip', option: 'D', label: '落下的树皮', kind: 'bark', variant: 1, slot: 2, detail: '可以对照纤维与纵向剥落的纹理。' },
    ],
    answer: ['twig', 'ripe-cone', 'trunk-strip'], success: '小枝、成熟球果和树皮可以相互印证。三份材料会随初步判断一起送审。', miss: '再查一下是否包含枝叶、繁殖结构与树干纹理。单独的树高刻度辨不出柳杉。',
    evidence: '柳杉三项形态证据', effect: 'stamp',
  },
  {
    id: 'camphor-witness', question: { index: 4, complete: true },
    title: '追查樟香的来处', voice: '香樟枝边夹着一张照片和一本旧手记。手记里写着：“揉搓教师提供的枝叶后，我闻到樟脑样的芳香。”',
    task: '找出这次线上调查中，樟香这条线索的来源。', verb: 'pick',
    objects: [
      { id: 'smell-photo', option: 'A', label: '香樟留影', kind: 'camera', slot: 0, detail: '照片摄下了枝叶的颜色和形状。' },
      { id: 'scent-notes', option: 'B', label: '现场闻香手记', kind: 'journal', slot: 2, detail: '观察者记录了材料、处理方式与闻到的气味。' },
    ],
    answer: ['scent-notes'], success: '闻到芳香的是现场的记录者。我们读到的是他的气味描述。', miss: '照片记录了光线和外形。找一找谁在现场闻过，又把经历写在了哪里。',
    evidence: '注明来源的闻香手记', effect: 'stamp',
  },
  {
    id: 'camphor-crosscheck', question: { index: 5, complete: true },
    title: '给气味记录找搭档', voice: '手记的末尾留着一个疑问：“凭这股香气，就能确定是香樟吗？”',
    task: '移动闻香手记，为香樟的初步判断选择下一步。', verb: 'drag',
    objects: [
      { id: 'scent-slip', label: '闻香手记', kind: 'journal', slot: 1, detail: '这张记录写的是材料被揉搓后的气味。' },
      { id: 'seal-by-scent', option: 'A', label: '只凭气味封袋', kind: 'basket', slot: 0, detail: '封袋就会把香气作为唯一的定种依据。' },
      { id: 'compare-leaves', option: 'B', label: '枝叶比对台', kind: 'branch', variant: 3, slot: 2, detail: '这段枝叶能提供叶形、叶脉和着生位置。' },
    ],
    answer: ['scent-slip', 'compare-leaves'], success: '手记与枝叶放在了一起。气味缩小范围，形态给出了另一条可核查的线索。', miss: '拿起手记，找一项独立于气味的证据。仅凭芳香封袋会把猜测写成定论。',
    evidence: '气味与枝叶的交叉记录', effect: 'canopy',
  },
  {
    id: 'ironwood-check', question: { index: 6, complete: true },
    title: '谁来核对铁木的名字', voice: '识别软件在屏幕上打出“天目铁木”。叶缘的锯齿还看得见，原始照片的地点也有登记。',
    task: '打开下一份材料，处理这个候选名称。', verb: 'pick',
    objects: [
      { id: 'flora', option: 'B', label: '植物志与来源册', kind: 'archive', slot: 0, detail: '附照片来源，可用叶缘与侧脉逐项核对植物志。' },
      { id: 'auto-name', option: 'A', label: '软件定名签', kind: 'flag', slot: 2, detail: '签上只有软件给出的名称，可直接盖章。' },
    ],
    answer: ['flora'], success: '候选名旁附上了可复查的依据。叶片特征和拍摄来源都要核对，材料不足时保留疑问。', miss: '定名签只是把软件的猜测抄了一遍。找一份可以独立核验特征与来源的材料。',
    evidence: '铁木候选名核查记录', effect: 'stamp',
  },
  {
    id: 'ginkgo-frame', question: { index: 7, complete: true },
    title: '银杏镜头的边界', voice: '路弯只留下这一株老银杏的影像。旧调查没有记栽培史，也没有在林下数过幼苗。',
    task: '把取景框对准现有材料可以直接支持的调查对象。', verb: 'frame',
    objects: [
      { id: 'population-flag', option: 'B', label: '天然更新样地', kind: 'flag', slot: 0, detail: '这是待查样地，现有记录未记载幼苗与更新情况。' },
      { id: 'single-ginkgo', option: 'A', label: '影像中的古银杏', kind: 'ginkgo', slot: 2, detail: '枝上的扇形叶和这株个体都在同一幅影像里。' },
    ],
    answer: ['single-ginkgo'], success: '这张影像能证明此处有银杏个体。栽培历史和种群自然更新仍待调查。', miss: '样地旗标出了今后要查的区域。回到这次镜头里实际出现的个体。',
    evidence: '古银杏的个体记录', effect: 'flash',
  },
  {
    id: 'bark-raking-light', question: { index: 8, complete: true },
    title: '侧光下的树皮', voice: '斜光扫过柳杉的树干，裂纹和卷边都投下了细影。手边只有这份影像。',
    task: '选出可以从影像直接核验的痕迹，留下自己的标记。', verb: 'multi',
    objects: [
      { id: 'lifting', option: 'C', label: '翘起的条皮', kind: 'bark', variant: 1, slot: 0, detail: '局部边缘离开表面，留下条状剥落痕迹。' },
      { id: 'soft', option: 'B', label: '柔软触感签', kind: 'post', slot: 1, detail: '签上写着“触碰时一定很软”，没有触摸记录。' },
      { id: 'grooves', option: 'A', label: '纵向裂纹', kind: 'bark', variant: 0, slot: 2, detail: '纹路大致顺着树干的长轴延伸。' },
    ],
    answer: ['grooves', 'lifting'], success: '纵向裂纹和条状剥落都有可见的痕迹。触感一栏留空，等待实物记录。', miss: '沿着画面中的亮边与阴影去找。柔软程度需要另有实际触摸记录。',
    evidence: '柳杉树皮的可见纹理', effect: 'flash',
  },
  {
    id: 'whole-material', question: { index: 9, complete: false },
    title: '叶片从边缘看', voice: '山脊的风掀起四张教学样片。标本匣有上下两层，上层用来收描述整张叶片质地的词。',
    task: '给上层挑出描述整体质地的全部样片。', verb: 'multi',
    objects: swatches, answer: ['papery', 'leathery'],
    success: '纸质、革质两张样片进了上层。还剩表面的词需要登记。', miss: '从样片边缘看厚薄和挺度。毛与光泽要留到观察表面时再记。',
    effect: 'stamp',
  },
  {
    id: 'surface-material', question: { index: 9, complete: true },
    title: '让侧光掠过叶面', voice: '翻开下层，用侧光扫过同一套样片。此刻只看表面上有什么。',
    task: '给下层挑出描述表面特征的全部样片，完成词条归位。', verb: 'multi',
    objects: swatches, answer: ['hairy', 'smooth'],
    success: '有毛、光滑都归在表面特征。两层保存的是描述用语，这些样片只用来类比。', miss: '细毛在表面投下短影，平滑处映出整块亮斑。再看哪些词描述这里。',
    evidence: '整体质地与表面特征的分类匣', effect: 'stamp',
  },
]

export const specimenBeats: TrailBeat[] = route

/** Recover the student's actual legacy answer, including wrong and incomplete attempts. */
export function methodReply(index: number, solved: Readonly<Record<string, string[]>>): string[] | Record<string, string> {
  const steps = route.filter(step => step.question.index === index)
  const first = steps[0]
  if (!first) return []

  const picked = (step: SpecimenBeat) => (solved[step.id] ?? []).map(id => step.objects.find(item => item.id === id)?.option)
  if (first.id === 'cedar-triptych') {
    const views = ['leaf', 'bark', 'cone']
    const reply: Record<string, string> = {}
    picked(first).forEach((photo, i) => { if (photo && views[i]) reply[views[i]] = photo })
    return reply
  }
  if (first.id === 'whole-material') {
    const [whole, surface] = steps.map(step => new Set(picked(step)))
    const reply: Record<string, string> = {}
    for (const item of swatches) {
      // A specimen placed in both drawers has no unambiguous match.
      if (item.option && whole.has(item.option) !== surface.has(item.option)) {
        reply[item.option] = whole.has(item.option) ? '整体质地' : '表面特征'
      }
    }
    return reply
  }
  if (first.verb === 'drag') {
    const [source, target, ...extra] = solved[first.id] ?? []
    const destination = first.objects.find(item => item.id === target)?.option
    return source === first.answer[0] && destination && !extra.length ? [destination] : []
  }
  const options = picked(first)
  return options.every((option): option is string => option !== undefined) ? options : []
}
