// 章节只收录可供学生阅读的资料。影像和地图能说明的范围随资料一起展示。
import type { StudyModule } from '../modules'

export interface SceneImage {
  src: string
  caption: string
  credit: string
  href?: string
  portrait?: boolean
}

type SceneLink = { label: string } & ({ to: string } | { href: string })

export interface StoryScene {
  code: string
  title: string
  text: string
  note?: string
  source?: string
  images?: SceneImage[]
  tasks?: StudyModule['id'][]
  links?: SceneLink[]
}

export interface StoryChapter {
  id: string
  label: string
  name: string
  summary: string
  focus: string
  scenes: StoryScene[]
}

const landmark = (file: string) => `/lessons/tianmu/landmarks/${file}`
const fieldPhoto = '研学团队实地拍摄'

// 默认用章节的首张照片，另选的背景在这里记录题名和来源。
export const sceneArt: Record<string, {src:string;caption:string;credit:string}> = {
  '02': {src:'/story/geography/ginkgo-seed.webp',caption:'临安新三宝 · 白果种子及剖面',credit:'Genet · CC BY-SA 3.0 · 原图转为 WebP'},
  '03': {src:'/story/geography/forest-stone-steps.webp',caption:'古道场景 · 林间石阶',credit:'地理组提供'},
  '04': {src:'/story/geography/temple-context.webp',caption:'寺院环境配图 · 拍摄地点不详',credit:'地理组提供'},
  '05A': {src:'/lessons/images/a348f4c44bf828a28e42.webp',caption:'林相与植被分异 · 课程图示',credit:'地理组课程图示'},
  '06': {src:'/lessons/images/87844033495189d0f5a3.webp',caption:'坡向与生境 · 教学示意',credit:'地理组课程图示'},
  '08': {src:'/story/geography/exposed-tree-bark.webp',caption:'树干表面裸露 · 形态观察',credit:'地理组提供'},
  '09': {src:'/lessons/images/b167f74f1071464ebb85.webp',caption:'森林剖面 · 地上地下关系示意',credit:'地理组课程图示'},
  '10': {src:'/story/geography/ginkgo-leaf.webp',caption:'银杏扇形叶 · 物种辨识照片',credit:'Merlin · CC BY 2.5 · 原图转为 WebP'},
}

export const storyChapters: StoryChapter[] = [
  {
    id: 'prologue', label: '序章', name: '入山序 · 云开天目',
    summary: '穿过云雾，俯瞰群山，接受一份来自西天目山的考察邀请。在小目的陪伴下，以青年地理考察者的身份开启山林之旅。',
    focus: '研学情境与考察目标',
    scenes: [{
      code: '00', title: '云深邀客入',
      text: '浮云过岭，万木依山。浙江西北，有一座名为天目的山。山间的一叶、一木、一抔泥土，都藏着自然的故事。今日，不妨循山而行，向林而问。',
      images: [{ src: landmark('xianrending-view-3.webp'), caption: '云雾下的层叠山岭', credit: fieldPhoto }],
    }],
  },
  {
    id: 'ch1', label: '第一章', name: '访山珍 · 一方物华',
    summary: '从群峰全景走近西天目山。遥望天目山东西两峰的山巅池水，探寻“天目”之名的由来，再到山下人家的茶篓、笋篮和果盘里，认一认临安的老三宝与新三宝，初步感受一方水土与地方物产的联系。',
    focus: '区域认知、自然资源、地域特色',
    scenes: [
      {
        code: '01', title: '双峰遥对两泓清',
        text: '浙江西北，东西天目遥遥相望。峰顶附近各有一泓池水，天目之名由此而来。循着山脊与沟谷，且来认识这座“大树王国”。',
        source: 'www.fnrrc.com',
        images: [
          { src: landmark('xianrending-view-1.webp'), caption: '云层间露出蓝天与远处山脊', credit: fieldPhoto },
          { src: landmark('xianrending-sign.webp'), caption: '刻有“仙人顶”的石质介绍牌', credit: fieldPhoto },
        ],
        note: '行政区与峰位供定位练习使用。保护区图示只供教学，现行界线以最新批复为准。',
      },
      {
        code: '02', title: '山家有珍六味鲜',
        text: '沏一盏天目青顶，煮一碗石笋干，再敲开一颗山核桃，便是临安的老三宝。翻过竹匾，还有白果、药枣与猕猴桃。一方水土，孕育一方物华。',
        note: '临安旧三宝是指传统的三种土特产，即“笋干、茶叶、山核桃”。临安新三宝是指“白果、药枣、猕猴桃”。',
        source: 'zjjcmspublic.oss-cn-hangzhou-zwynet-d01-a.internet.cloud.zj.gov.cn',
      },
    ],
  },
  {
    id: 'ch2', label: '第二章', name: '寻幽径 · 杉影禅钟',
    summary: '从禅源寺走向开山老殿，循古道进入幽深杉林，聆听僧人栽杉、护林的往事。沿途学习辨认植物的基本方法，寻找人类活动在山林中留下的印记。',
    focus: '植物识别、人地关系、森林保护',
    scenes: [
      {
        code: '03', title: '古寺杉阴何人植',
        text: '石径入幽林，杉影随山转。相传，古道旁的一些柳杉由寺中僧人栽下。岁月流转，昔日栽下的树木，已成为今日登山人头顶的绿荫。',
        source: 'mdaily.hangzhou.com.cn',
        images: [
          { src: landmark('chanyuan.webp'), caption: '禅源寺外景', credit: 'Yxh1433 · CC BY-SA 4.0', href: 'https://commons.wikimedia.org/wiki/File:Chanyuan_Temple_Outside.jpg' },
          { src: '/story/geography/forest-stone-steps.webp', caption: '林间石阶（古道场景配图）', credit: '地理组提供', portrait: true },
        ],
        note: '阳坡全景由地理组提供。栽杉故事出自地方记述，林中的每棵树是否由人工栽植，还要查种植记录。',
        tasks: ['methods'],
      },
      {
        code: '04', title: '一匾犹记旧时山',
        text: '穿过杉林，石阶通向开山老殿。昔日游山者曾在这里留下关于大树的记述。方才在山间仰望的古树，又在殿中的文字里相遇。',
        source: 'www.shidianguji.com',
        note: '古道图中的寺院照片用于观察建筑与山势。辨认开山老殿时，请以阳坡全景中的地点标注为准。',
      },
    ],
  },
  {
    id: 'ch3', label: '第三章', name: '望秋山 · 层林异色',
    summary: '循着秋色辨山脊、认沟谷，从山麓向山巅逐步探索。观察不同海拔的森林景观，寻找植被变化的空间规律，再从气候、土壤、微生物等资料中探寻山林呈现不同面貌的原因。',
    focus: '山地地形、植被垂直地带性、自然环境整体性与地域分异',
    scenes: [
      {
        code: '05', title: '循径拾秋辨山色',
        text: '秋风过岭，有的树冠渐染金黄，有的依然苍翠。循着测线向上走，山坡上的色彩与林相不断变化。且选两处山林，看看它们有何不同。',
        source: 'www.unesco.org',
        images: [{ src: landmark('xianrending-view-2.webp'), caption: '山坡灌木与远处山脊', credit: fieldPhoto }],
        links: [
          { label: '打开《山间寒暖录》', href: '/lessons/mountain-weather/index.html' },
          { label: '进入实景观察', to: '/explore' },
        ],
      },
      {
        code: '05A', title: '同山何故不同林',
        text: '同是一座山，何以林木各异？将沿途所见放回整座山中，再读一读气温、降水与土壤的记录，或许便能找到山林分异的线索。',
        links: [
          { label: '重建带谱，比较环境资料', to: '/geography/tianmu' },
          { label: '森林样方调查', to: '/geography/quadrat' },
          { label: '全球地带性迁移', to: '/geography/atlas' },
        ],
        tasks: ['explore'],
      },
    ],
  },
  {
    id: 'ch4', label: '第四章', name: '试新茶 · 云间清茗',
    summary: '离开幽深的山林，走进云雾缭绕的茶园。从一片茶叶出发，观察茶园所在的地形与生境，探寻海拔、坡向、云雾、光照和土壤如何影响茶树生长，思考山地资源的合理开发。',
    focus: '农业区位因素、山地小气候、自然资源开发利用',
    scenes: [{
      code: '06', title: '一盏清茗何处生',
      text: '雾过茶垄，嫩叶含翠。一盏天目青顶的清香，始于山间的一面坡。茶树喜湿，却不耐根部积水；山间的光照、温度与土壤，也都影响着茶叶的生长。若由你来择地种茶，又会选哪一面山坡？',
      source: 'www.cnipa.gov.cn',
      note: '三个候选坡地是课堂练习情境。山谷、山腰和山脊的条件用于比较，不对应具体茶园的实测值。',
    }],
  },
  {
    id: 'ch5', label: '第五章', name: '问古杉 · 旧荫何在',
    summary: '从古道上依然直立的枯干讲起，再把目光移向沿途的柳杉。走进全景，寻找枝叶稀疏、树势衰弱等现象，跟随研究者的考察线索，利用多种证据探寻柳杉衰退的可能原因。',
    focus: '自然环境整体性、生态环境变化、多因素综合分析',
    scenes: [
      {
        code: '07', title: '古杉犹立旧山径',
        text: '古道旁，大树王仍然站立，枝头却早已无绿意。昔日浓荫，只留在旧时的记述与影像中。循着树干上的痕迹，且寻一寻古树走过的岁月。',
        source: 'cn.govopendata.com',
        images: [
          { src: landmark('dashuwang-2010.webp'), caption: '老大树王 · 2010年4月历史照片', credit: 'rheins · CC BY 3.0', href: 'https://commons.wikimedia.org/wiki/File:%E6%AD%BB%E5%8E%BB%E7%9A%84%E5%A4%A7%E6%A0%91%E7%8E%8B_-_King_of_Cryptomeria(Dead)_-_2010.04_-_panoramio.jpg' },
          { src: landmark('dashuwang-team.webp'), caption: '围栏内的树干与“老大树王”标牌', credit: fieldPhoto },
        ],
        note: '两张照片的取景位置不同。先找围栏和树干上的共同标记，再判断哪些变化可以比较。',
      },
      {
        code: '08', title: '昔日浓荫今渐疏',
        text: '再抬头，看看那些仍然活着的柳杉。有的树冠渐疏，有的枝干出现异常。研究者也将目光投向了脚下的土壤。这些线索之间，究竟有着怎样的联系？',
        source: 'xblk.ecnu.edu.cn',
        images: [
          { src: landmark('cedar-12.webp'), caption: '柳杉树干上的纵向裂隙和凹洞', credit: fieldPhoto },
          { src: '/story/geography/exposed-tree-bark.webp', caption: '树干表面长条状裸露（仅作形态观察）', credit: '地理组提供', portrait: true },
        ],
        note: '《柳杉衰退》全景由地理组提供，托管于 720 云。照片、全景和土样的采集位置不一定相同，请分别记录。',
        tasks: ['inquiry'],
      },
    ],
  },
  {
    id: 'ch6', label: '第六章', name: '观新生 · 竹杏异趣',
    summary: '竹林边界外，一根新笋显出了地下竹鞭的去向；“五世同堂”银杏脚下，老树基部又萌出新干。两处新生，引出两段不同的生命故事：为什么需要关注毛竹扩张，又为什么要珍视孑遗植物的延续？',
    focus: '植物群落变化、生物多样性、孑遗植物避难所、生态保护',
    scenes: [
      {
        code: '09', title: '一笋悄生林界外',
        text: '林缘似有界，竹鞭却无声。地面上，最后一排竹竿仿佛划出了一道边界；地下，竹鞭可能早已伸向林外。待新笋破土，山林的变化才渐渐显露。',
        source: 'zlxb.zafu.edu.cn',
        note: '剖面图用来说明竹鞭如何越过林缘。图上的长度和移动速度不代表实际生长量。',
      },
      {
        code: '10', title: '千秋古杏又生枝',
        text: '一株古杏，数干相依。循着树干向下，便能发现基部萌生的新枝。古树以这样的方式延续自身，而古老植物谱系的长久留存，还需要适宜的生境与种群更新。',
        source: 'paper.people.com.cn',
        note: '“五世同堂”古银杏全景由地理组提供。下方示意图用来区分基部萌蘖与种子萌发。',
      },
    ],
  },
  {
    id: 'finale', label: '终章', name: '山水约 · 天目长青',
    summary: '回望一路走过的山林，重温旅途中发现的景观、植物与地理秘密。汇集不同考察小组的研究成果，从整座山的视角重新认识自然环境与人类活动的关系，共同思考西天目山的保护与可持续发展。',
    focus: '综合思维、人地协调观、可持续发展',
    scenes: [{
      code: '11', title: '山行有所得，归来寄长青',
      text: '来时，只见一山青翠；归时，方知草木各有来处，山林自有脉络。一路所见，是自然的造化，也是人与山林相处的印记。今日所得，不妨记入手记；此间山水，愿得长青。',
      images: [{ src: landmark('xianrending-view-3.webp'), caption: '云雾下的层叠山岭', credit: fieldPhoto }],
      tasks: ['outcomes', 'feedback'],
    }],
  },
]

/** 竹匾和背包按此顺序读取已收藏的物产编号。 */
export const localProducts: { name: string; group: '老三宝' | '新三宝'; description: string; scene?: string }[] = [
  { name: '天目青顶', group: '老三宝', description: '茶树的嫩芽、嫩叶用于制茶。', scene: '06' },
  { name: '石笋干', group: '老三宝', description: '采收竹的幼嫩竹笋，加工成笋干。' },
  { name: '山核桃', group: '老三宝', description: '食用部分主要是种仁。' },
  { name: '白果', group: '新三宝', description: '银杏的种子，外层肉质部分去除后可见硬壳。', scene: '10' },
  { name: '药枣', group: '新三宝', description: '山茱萸的成熟果肉可作药材。' },
  { name: '猕猴桃', group: '新三宝', description: '采收猕猴桃藤本植物的果实。' },
]

export const storyScenes = storyChapters.flatMap(chapter => chapter.scenes.map(scene => ({ ...scene, chapter })))
