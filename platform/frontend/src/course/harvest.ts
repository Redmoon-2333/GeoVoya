import { localProducts } from './chapters'

// 编号沿用物产袋存档，桌面上的摆放顺序与新老两组无关。
export const specimens = [
  { tree: '茶树', part: 0, clue: '山里人说，做这味茶要赶在枝梢的叶子长老之前。', source: '茶园', find: '茶园里刚舒展的芽叶', route: '06', link: '去山坡上选茶园' },
  { tree: '竹', part: 0, clue: '要趁它刚钻出土、还没长成硬竹竿时收取。', source: '竹林', find: '竹林里刚出土的嫩笋', route: '09', link: '追踪竹笋的来处' },
  { tree: '山核桃树', part: 1, clue: '去掉青皮后还要敲开一层硬壳，里面才是要取的部分。', source: '山核桃林', find: '敲开硬壳取出的种仁' },
  { tree: '银杏', part: 1, clue: '扇形叶下的金黄小球有肉质外层，去掉它，里面还有一层白色硬壳。', source: '银杏树下', find: '扇形叶下带白壳的种子', route: '10', link: '去找古银杏的新枝' },
  { tree: '山茱萸', part: 2, clue: '小红果要去核，留下的那层红色部分在当地叫「萸肉」。', source: '山茱萸枝头', find: '去核后留下的萸肉' },
  { tree: '猕猴桃藤', part: 2, clue: '藤上挂着褐色的小果。切开来看，黑色的小籽散在绿色的部分里。', source: '藤架', find: '藤上结的多汁果实' },
]
export const plateOrder = [3, 0, 4, 2, 5, 1]
export const parts = ['嫩芽或嫩笋', '种子或种仁', '果实或果肉']
export const registers = [
  { name: '老三宝', hint: '一味沏茶，一味晒干炖汤，还有一味要先敲开硬壳取仁。' },
  { name: '新三宝', hint: '一味来自扇形叶的树，一味去核留下萸肉，还有一味结在藤上。' },
]
export function registerOf(index: number) {
  return registers.findIndex(r => r.name === localProducts[index]?.group)
}

export function describeHarvest(collected: number[], finished: boolean, focus: number) {
  if (finished) {
    const results = registers.map(r => r.name + '有' + localProducts.filter(p => p.group === r.name).map(p => p.name).join('、'))
    return results.join('。') + '。' + localProducts[focus]!.name + '取自' + specimens[focus]!.source + '。' + localProducts[focus]!.description
  }
  return collected.map(i => localProducts[i]!.name + '：' + localProducts[i]!.description).join(' ')
}
