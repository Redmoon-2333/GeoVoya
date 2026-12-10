import { ref } from 'vue'
import { recordKey } from '../account'
import { methods } from './methods'

export const backpackOpen = ref(false)
export const plantBagOpen = ref(false)
export const plantGiftOpen = ref(false)
export const plantScrollClaimed = ref(false)
export const plantLeaves = ['L02','F01','E01','Y01','T01','H01'].map(id => {
  const card = methods.cards.find(c => c.card_id === id)!
  const photo = methods.assets.find(a => a.asset_id === card.asset_ids[0])!
  const references = methods.references.filter(r => card.source_ids.includes(r.id))
  return { id, name:card.title.split(' ')[0]!, card, photo, references }
})
export type Observation = { id:string; name:string; text:string; pictures:File[] }
const owner = () => recordKey('plant-scroll')
function openDatabase():Promise<IDBDatabase> {
  return new Promise((resolve,reject) => {
    const req = indexedDB.open('geovoya-field-notebooks', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('plants')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export async function checkPlantScroll() {
  const account = owner()
  const db = await openDatabase()
  try {
    const received = await new Promise<boolean>((resolve,reject) => {
      const tx = db.transaction('plants')
      const store = tx.objectStore('plants')
      const receipt = store.get(account + ':received')
      // Students who wrote in the atlas before receipts existed already own their scroll.
      const entries = store.count(IDBKeyRange.bound([account],[account, []]))
      tx.oncomplete = () => resolve(receipt.result ?? (entries.result > 0))
      tx.onabort = () => reject(tx.error)
    })
    if (account === owner()) plantScrollClaimed.value = received
    return received
  } finally { db.close() }
}
export async function resetPlantCollection(clearNotes: boolean) {
  const account = owner()
  const db = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('plants', 'readwrite')
      const store = tx.objectStore('plants')
      if (clearNotes) {
        store.delete(IDBKeyRange.bound([account], [account, []]))
        store.delete(account + ':received')
      } else {
        // Explicitly unclaimed, even when notebooks from the previous run still exist.
        store.put(false, account + ':received')
      }
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
    if (account === owner()) plantScrollClaimed.value = false
  } finally { db.close() }
}
export async function receivePlantScroll() {
  const account = owner()
  const db = await openDatabase()
  try {
    await new Promise<void>((resolve,reject) => {
      const tx = db.transaction('plants','readwrite')
      tx.objectStore('plants').put(true, account + ':received')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
    if (account === owner()) plantScrollClaimed.value = true
  } finally { db.close() }
}
export async function readObservations():Promise<Observation[]> {
  const db = await openDatabase()
  try {
    return await new Promise<Observation[]>((resolve,reject) => {
      const req = db.transaction('plants').objectStore('plants').getAll(IDBKeyRange.bound([owner()], [owner(), []]))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  } finally { db.close() }
}
export async function saveObservation(note:Observation) {
  const db = await openDatabase()
  try {
    await new Promise<void>((resolve,reject) => {
      const tx = db.transaction('plants','readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      tx.objectStore('plants').put(note,[owner(),note.id])
    })
  } finally { db.close() }
}
function dataUrl(blob:Blob):Promise<string> {
  return new Promise((resolve,reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
const escapeHtml = (text:string) => text.replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]!))

export async function downloadPlantBook(notes:Observation[]) {
  const sections = []
  const pages = [...plantLeaves.map(l => ({id:l.id,name:l.name})), ...notes.filter(n => !plantLeaves.some(l => l.id === n.id))]
  for (const page of pages) {
    const leaf = plantLeaves.find(l => l.id===page.id), note = notes.find(n => n.id===page.id)
    let reference = ''
    if (leaf) {
      const {photo} = leaf
      const res = await fetch(photo.path)
      if (!res.ok || !res.headers.get('Content-Type')?.startsWith('image/')) throw new Error('未能读取底图，请刷新后重试。')
      reference = '<figure><img alt="'+escapeHtml(photo.caption)+'" src="'+await dataUrl(await res.blob())+'"><figcaption>'+escapeHtml(photo.caption)+' · '+escapeHtml(photo.creator)+' · <a href="'+escapeHtml(photo.license_url)+'">'+escapeHtml(photo.license)+'</a> · <a href="'+escapeHtml(photo.source_url)+'">原图</a> · '+escapeHtml(photo.changes)+'</figcaption></figure><p>'+escapeHtml(leaf.card.body)+'</p><small>'+escapeHtml(leaf.references.map(r=>r.title).join('、'))+'</small>'
    }
    const pictures = []
    for (const file of note?.pictures ?? []) {
      pictures.push('<figure><img alt="我的观察照片" src="'+await dataUrl(file)+'"><figcaption>'+escapeHtml(file.name)+'</figcaption></figure>')
    }
    sections.push('<section><h2>'+escapeHtml(page.name)+'</h2>'+reference+(note?'<h3>我的观察</h3><p>'+escapeHtml(note.text)+'</p>'+pictures.join(''):'')+'</section>')
  }
  const html = '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>天目山植物图鉴</title><style>body{max-width:54rem;margin:auto;padding:2rem;color:#243e32;background:#f6efde;font:18px/1.7 serif}img{max-width:100%;max-height:28rem}figure{margin:1em 0}figcaption,small{font-size:.83em}section{border-top:1px solid #aa9670;break-before:page}p{white-space:pre-wrap}h1,h2{font-weight:500}</style><h1>天目山植物图鉴</h1>'+sections.join('')+'</html>'
  const url = URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
  const a = document.createElement('a'); a.href=url; a.download='天目山植物图鉴及我的观察.html'; a.click()
  setTimeout(()=>URL.revokeObjectURL(url),3000)
}
