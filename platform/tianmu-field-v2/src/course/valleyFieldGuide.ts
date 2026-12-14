
export type ValleyFieldPhase = 'letter' | 'observe' | 'repeat' | 'submit' | 'done'

export interface ValleyFieldProgress {
  letter: boolean
  branch: boolean
  film: string | boolean
  posted: boolean
}

export const FIELD_PHASES: readonly ValleyFieldPhase[] = ['letter','observe','repeat','submit']

const FIELD_LESSONS = {
  letter: {
    name: '领任务',
    landmark: '山口信匣',
    instruction: '到山口信匣，取出写着复拍任务的来信。',
    cue: '先看路边的信匣和编号 1。靠近后，底部会出现「拾起山口的信」。',
    skill: '先读任务，再进场',
    evidence: '原照片是比较的起点。先看清哪里可能是树枝，哪里只是被前景遮住。',
  },
  observe: {
    name: '换角度观察',
    landmark: '老树背面',
    instruction: '走到老树背面，观察绿枝与两棵树的位置关系。',
    cue: '可走木桥，也能去茶棚沿汀步过溪。光点只带你走下一段，过溪后沿石栏外侧绕行。',
    skill: '把所见和推断分开',
    evidence: '记下枝条从哪个方向跨进视野。先描述看到的连接关系，不急着断言它长在哪棵树上。',
  },
  repeat: {
    name: '对位复拍',
    landmark: '石栏外旧机位',
    instruction: '回到石栏外的旧机位，用同一角度复拍。',
    cue: '靠近编号 3 后举相机、打开旧照。让树干与围栏边缘重合，再拍照。',
    skill: '控制观察位置',
    evidence: '同一对象从不同角度会互相遮挡。尽量重合栏杆和树干，才能把视角变化和景物变化分开。',
  },
  submit: {
    name: '交观察记录',
    landmark: '山口信匣',
    instruction: '带着观察和复拍回到山口，把记录投进信匣。',
    cue: '沿木桥或汀步过溪，返回山口。靠近编号 4 后选择「把复拍寄给阿芜」。',
    skill: '用证据支持判断',
    evidence: '这次记录包含背面观察和一张可比较的照片。先检查两件证据齐不齐，再交记录。',
  },
  done: {
    name: '已交记录',
    landmark: '山口信匣',
    instruction: '考察记录已交。',
    cue: '可以回看本次观察与对位照片。',
    skill: '复盘观察质量',
    evidence: '若照片重合了但判断不同，先分清哪里是观察差异，哪里是自己的解释。',
  },
} as const

export function valleyFieldGuide(progress: ValleyFieldProgress) {
  const phase: ValleyFieldPhase = progress.posted ? 'done' :
    !progress.letter ? 'letter' : !progress.branch ? 'observe' : !progress.film ? 'repeat' : 'submit'
  const index = phase === 'done' ? FIELD_PHASES.length : FIELD_PHASES.indexOf(phase) + 1
  return {phase, index, total: FIELD_PHASES.length, ...FIELD_LESSONS[phase]}
}

export function valleyFieldDirection(angle: number, distance: number, arrived=distance<=3) {
  if(arrived)return '已抵达，可在下方操作'
  if (!Number.isFinite(angle) || !Number.isFinite(distance)) return '查看山径手记'
  if (Math.abs(angle) > 2.32) return '回头，沿光点走'
  if (angle < -.38) return '向左走，看下个光点'
  if (angle > .38) return '向右走，看下个光点'
  return '向前走，沿光点前进'
}
