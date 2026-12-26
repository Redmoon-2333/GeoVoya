import { plants } from './plants'
import type { Option, Task } from './model'

// 参考卡和证据条分开组织。每个候选都有两条可能的线索，学生必须回到照片取舍。
const signals: Record<string,[string,string]> = {
  ls:['叶片短而尖，像细锥','叶片绕小枝向不同方向伸出'],
  mg:['叶片扁平，沿小枝两侧展开','沿小枝能找到成对的叶片'],
  ph:['叶细长如针，明显长于枝上的短鳞片','长针叶从枝条四周斜伸，未排成扁平的两列'],
  pa:['短枝末端有许多片叶聚成一簇','各簇叶片沿枝轴间隔分布，呈放射状展开'],
  lf:['相邻叶柄在枝条上前后错开','小果聚成带尖突的球状'],
  ab:['同一个节上两片叶相对生长','果实成对，左右各有一片翅'],
  lc:['叶片先端像被剪去一截，两侧有裂片','许多带翅的小果围着一根中轴排列'],
  gb:['叶片从叶柄处向外展开成扇形','细脉向叶缘扩展，途中不断分叉'],
  qu:['叶脉呈羽状，靠近叶尖的叶缘有齿','坚果基部的杯状结构有环纹'],
  cc:['叶片基部稍上方分出两条明显侧脉','单叶互生，叶缘没有明显锯齿'],
  or:['叶缘有不规则的重锯齿','可见包住小坚果的囊状果苞'],
  cb:['叶脉呈羽状，叶缘有齿','果苞像一片展开的小叶'],
}
interface Case {
  plant:string
  group:[string,string,string]
  focus:string
  extra:[string,string]
  landscape?:string[]
  limited?:boolean
  minimum?:number
}

const specimens: Case[] = [
  {plant:'qu',group:['cc','qu','or'],focus:'沿叶缘看一圈，再找果实下方包着它的部分。',extra:['成熟叶的边缘与叶脉特写','坚果基部的完整壳斗'],landscape:['x31','x32','x41']},
  {plant:'gb',group:['lf','lc','gb'],focus:'从叶柄开始向外追一条脉，看看它在中途怎样分开。',extra:['连着叶柄的完整叶片','逆光下能看清细脉的特写'],landscape:['x79']},
  {plant:'pa',group:['pa','ph','mg'],focus:'沿着主枝找叶片伸出的地方。比较每一处的叶片数量和方向。',extra:['短枝顶端的叶簇','带长枝和短枝的完整枝段'],landscape:['x80']},
  {plant:'mg',group:['ls','ph','mg'],focus:'沿小枝的中线由近及远，比较两侧叶片的着生位置。',extra:['叶基与小枝的连接处','平展小枝的侧面照'],landscape:['x75']},
  {plant:'ph',group:['mg','ph','ls'],focus:'先看叶片的相对长短，再看它们是在一个平面里展开，还是向四周伸出。',extra:['保留叶鞘的针束基部','连着当年小枝的完整针叶'],landscape:['x61'],minimum:1},
  {plant:'or',group:['or','cb','qu'],focus:'先找可以比较的侧脉和叶缘，再查一查能把相似树种分开的器官有没有拍到。',extra:['带果苞的完整果序','同株小枝及完整叶片的正反面'],limited:true,minimum:1},
  {plant:'ab',group:['ab','lc','lf'],focus:'不要只数裂片。看叶柄是否成对，再找薄翅和果柄相连的地方。',extra:['带几个相邻节的完整枝条','能看清果实如何相连的照片']},
  {plant:'ls',group:['pa','mg','ls'],focus:'从叶片伸展的方向，回到叶基和小枝相接的位置。',extra:['小枝上叶片的轮廓','枝轴周围叶片的着生位置'],landscape:['x84']},
  {plant:'lc',group:['lf','lc','ab'],focus:'沿叶片外缘找叶片的前端，数一数一个果序里带翅的小果。',extra:['正常成熟叶完整轮廓','连着枝条的完整果序']},
  {plant:'lf',group:['lf','ab','lc'],focus:'检查相邻两个节和果序的整体轮廓。',extra:['两个节以上的带叶枝条','果序外形和表面的特写']},
  {plant:'cc',group:['qu','or','cc'],focus:'从叶柄向上看最显眼的三条叶脉。再沿着边缘找有无锯齿。',extra:['完整枝条上相邻叶柄的位置','叶基到叶尖的叶脉特写']},
]
export const landscapes = Object.fromEntries(specimens.map(s => [s.plant,s.landscape || []])) as Record<string,string[]>

const challengePhotos: Record<string,string[]> = {
  gb:['p29','p30','p28'], mg:['p35','p36','p27'], ab:['p45','p14','p18'],
  ls:['p01','p52','p07','p05','p26'], lc:['p19','p49','p44','p23'],
  lf:['p46','p12','p42'], cc:['p56','p54','p55'],
}
const observationPrompts: Record<string,{label?:string;note:string}> = {
  p53:{label:'果实近照', note:'从果实顶端看到基部。它和枝条连接的地方长什么样？放大后再看这一部分的表面。'},
  p31:{note:'沿着枝条由近到远，找出叶片和枝条相接的位置。相邻叶片之间的距离都一样吗？'},
  p32:{note:'选择一段没有被遮挡的枝条。试着追踪几片叶子的基部，比较它们分别从什么地方长出来。'},
  p18:{note:'从果柄向下看。比较小果的形状，沿着边缘找一找它们与附近的小果有什么联系。'},
  p23:{label:'散落的小果',note:'比较几个散落的小果，再回到枝头的照片。它们在枝上是怎样长在一起的？'},
  p55:{note:'从叶柄沿最粗的叶脉往上看。转到叶片的背面，找一找较明显的侧脉分别从什么位置分出。'},
  p25:{note:'找到一片光线均匀的叶子。记下叶缘和侧脉的特点，再看看除了枝叶，还能观察到哪些器官。'},
}

function makeChallenge(specimen:Case,i:number): Task {
  const {plant,group,focus,extra,limited,minimum=2} = specimen
  const actual = plants[plant]!
  const id = 'U'+String(i+1).padStart(2,'0')
  const options:Option[] = group.map((code,n) => ({
    id:'ABC'[n]!,text:plants[code]!.name,
    feedback:limited ? '你选了'+plants[code]!.name+'。试着找出它和另外两种植物不同的结构，照片中能找到吗？'
      : '回到照片，核对「'+plants[code]!.name+'」资料中的两处特征，看看是否都出现了。',
  }))
  options.push({id:'unknown',text:'暂不能确定',feedback:'选出最值得补充的两份材料，再判断已有照片中是否能查到同样的证据。'})
  const evidence:Option[] = []
  const keys:string[] = []
  const order = [[0,3,4,1,5,2],[4,1,2,5,0,3],[1,4,0,2,3,5]][i%3]!
  for (const number of order) {
    const code = group[Math.floor(number/2)]!
    const key = 'e'+number
    const text = signals[code]![number%2]!
    evidence.push({ id:key,text,feedback:'放大照片检查「'+text+'」这一条，能指出它的位置吗？' })
    if (code===plant) keys.push(key)
  }
  const need:Option[] = [extra[0],'同株树冠在夏秋两季的颜色对照','同株树干基部的裂纹与周长记录',extra[1]].map((text,n) => ({
    id:'m'+n,text,feedback:n===1?'远景能看清用来分开候选的器官吗？':n===2?'树干粗细和树龄有关，能否靠这一项排除近似植物？':'比一比这处细节和候选资料。',
  }))
  // 图鉴可以看完整资料。考查时另挑一组照片，观察说明只交代看哪里。
  const samples = challengePhotos[plant]
  const observations = (samples ? samples.map(id => actual.photos.find(p => p.asset===id)!) : actual.photos)
    .map(p => ({...p,...observationPrompts[p.asset]}))
  const photos = observations.filter(p => p.diagnostic).slice(0,3)
  const conclusion = limited
    ? '暂不能确定。叶缘和侧脉可以支持多个候选，照片未显示果苞。需要同株的完整枝叶、果苞和果序才能继续核验。档案保留候选状态。'
    : '在本组候选里，'+actual.name+'最符合。'+actual.traits
  return {
    id,plant,module:'识',title:'未知样本 '+id.slice(1),comparison:!limited,
    scene:'打开几个不同部位，把观察收进记录。图组取自外部参考资料，同组照片可能来自不同个体。',
    steps:[{
      type:'explore',prompt:minimum===1 ? '至少观察一处能帮助辨认的细节，再查看候选资料。' : '至少观察两处可用于比较的细节，再查看候选资料。',
      observations,minimum,
      hints:['从看得清的地方入手。',focus,'把每处能看清的结构和没看到的部分分开记。'],
      lesson:'这些是你查看过的部位。接下来逐条核对候选，资料不够时也可以选择暂不能确定。',
    },{
      type:'identify',prompt:'哪一个判断更合理？用两条观察依据支持它。',photos,candidates:group,options,
      correct:limited?['unknown']:['ABC'[group.indexOf(plant)]!],evidence,keys,need,missing:['m0','m3'],
      hints:['从你实际能在照片上指出的部位入手。',focus,
        limited?'叶缘和侧脉相近时，缺少果苞会使判断停在候选阶段。去找同一株的完整枝叶和果序。'
          :'先按这两点对照照片，再查候选资料。'+signals[plant]!.join('。')+'。'],
      lesson:conclusion,
    }],
  }
}
export const challenges = specimens.map(makeChallenge)
