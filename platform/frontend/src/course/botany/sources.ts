import raw from '../identification.json'

export const botanySources: Record<string,{ title:string; url:string }> = {
  ...Object.fromEntries(raw.references.map(item => [item.id,item])),
  ss:{title:'《中国植物志》水杉属',url:'https://www.iplant.cn/z/frps/1443'},
  gb:{title:'植物智 · 银杏',url:'https://www.iplant.cn/bhzw/info/157'},
  qu:{title:'植物智 · 青冈',url:'https://www.iplant.cn/fsz/info/Cyclobalanopsis%20glauca'},
  ph:{title:'植物智 · 黄山松',url:'https://www.iplant.cn/info/%E9%BB%84%E5%B1%B1%E6%9D%BE?t=z'},
  pa:{title:'植物智 · 金钱松',url:'https://www.iplant.cn/bhzw/info/224'},
  cb:{title:'Flora of China · 桦木科',url:'https://www.iplant.cn/foc/pdf/Betulaceae.pdf'},
  ab:{title:'植物智 · 三角槭（三角枫）',url:'https://www.iplant.cn/info/Acer%20buergerianum?t=focn'},
  lc:{title:'《中国植物志》鹅掌楸属',url:'https://www.iplant.cn/z/frps/10120'},
}
