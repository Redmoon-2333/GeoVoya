export function book(D,atlas,photos,modal,esc){
 const record=new Map(),layers=['全部','乔木层','灌木层','草本层']
 for(const [i,rows] of [D.species,D.layers.shrub,D.layers.herb].entries()){
  for(const a of rows){const name=a.name||a.species
   if(!record.has(name))record.set(name,{...atlas[name],name,latin:a.latin,life:a.life,photo:photos[a.latin],group:new Set()})
   record.get(name).group.add(layers[i+1])
  }
 }
 const $=q=>document.querySelector(q)
 return function show(name){
 let page=0,needle='',last=name
 function list(){
 modal(`<div class="botany"><div class="eyebrow">西天目山　/　TM0016</div><h2>植物图鉴</h2><div id="atlasNav" class="row">${layers.map((l,i)=>`<button class="${i===page?'primary':'outline'} small" data-category="${i}">${l}</button>`).join('')}<input type="search" aria-label="查找植物" placeholder="中文名、科属或学名" value="${esc(needle)}"></div><p class="muted">三层共 31 条名录，合并同种后共 28 种。照片供辨认，比对时请注意季节与生境差异。</p><div id="sheets"></div></div>`)
 const fill=()=>{const matches=[...record.values()].filter(s=>(!page||s.group.has(layers[page]))&&(s.name+s.family+s.latin).toLowerCase().includes(needle.trim().toLowerCase()))
 $('#sheets').innerHTML=matches.map(s=>`<button data-sp="${esc(s.name)}"><img loading="lazy" src="${esc(s.photo.file)}" alt=""><b>${s.name}</b><small>${s.family.split(' · ')[0]}</small></button>`).join('')||'<p>未找到这种植物，请换一个名称或调查层。</p>'
 $('#sheets').querySelectorAll('button').forEach(b=>b.onclick=()=>read(b.dataset.sp))
 }
 $('#atlasNav input').oninput=e=>{needle=e.target.value;fill()}
 $('#atlasNav').querySelectorAll('button').forEach(b=>b.onclick=()=>{page=+b.dataset.category;list()})
 fill();$('#modal').scrollTop=0
 }
 function read(n){
 last=n;const s=record.get(n),p=s.photo,lic=p.licenseUrl||(p.license==='cc0'?'https://creativecommons.org/publicdomain/zero/1.0/':'https://creativecommons.org/licenses/'+p.license.replace('cc-','')+'/4.0/')
 const addr=(href,label)=>`<a target="_blank" rel="noopener" href="${esc(href)}">${esc(label)} ↗</a>`
 const ns=[...record.values()].filter(a=>!page||a.group.has(layers[page])).map(a=>a.name),j=ns.indexOf(n)
 modal(`<article class="botany"><div class="row"><button class="small outline" id="allPlants">← 全部图鉴</button><span class="eyebrow">西天目山　/　${[...s.group].join(' · ')}</span></div>
 <div class="plantPage"><figure><button id="zoomPlant" aria-label="放大或缩小照片"><img alt="${s.name}实拍照片" src="${esc(p.file)}"></button><figcaption>${esc(p.note||'形态参考实拍。点击照片放大。')}<br>${esc(p.credit)}<br>${addr(p.source,'照片出处')}　${addr(lic,p.license.toUpperCase())}${p.taxonomySource?'　'+addr(p.taxonomySource,'异名核对'):''}</figcaption></figure>
 <section><h1>${s.name}</h1><i>${s.latin}</i><p>${s.family}${s.life?'　·　'+s.life:''}</p><h3>先看枝叶</h3><p>${s.leaf}</p><h3>再找特征</h3><p>${s.other}</p></section></div>
 <div class="callout"><b>林间观察　</b>${s.watch}</div><p class="muted">${s.group.size>1?'同一物种在不同调查层出现时，结合株高和生长阶段分别记录。':''}资料据 ${addr(s.url,s.source)}${n==='紫楠'?'　'+addr('https://zlxb.zafu.edu.cn/article/doi/10.11833/j.issn.2095-0756.20190631?viewType=HTML','天目山紫楠种群研究'):''}</p><div class="row between"><button class="outline" id="prevPlant">← 上一种</button><small>${j+1} / ${ns.length}</small><button class="outline" id="nextPlant">下一种 →</button></div></article>`)
 $('#allPlants').onclick=list;$('#zoomPlant').onclick=()=>$('.plantPage').classList.toggle('magnify')
 $('#prevPlant').onclick=()=>read(ns[(j+ns.length-1)%ns.length]);$('#nextPlant').onclick=()=>read(ns[(j+1)%ns.length]);$('#modal').scrollTop=0
 }
 name?read(name):list()
 }
}

