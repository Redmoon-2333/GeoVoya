<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { ArrowLeft, Download, Feather, Plus, X } from 'lucide-vue-next'
import { checkPlantScroll, downloadPlantBook, plantLeaves, readObservations, saveObservation, type Observation } from '../course/plantBook'

const emit = defineEmits<{ back: [] }>()
const heading = ref<HTMLElement>()
const notes = ref<Observation[]>([]), selected = ref(plantLeaves[0]!.id)
const leaf = computed(()=>plantLeaves.find(l=>l.id===selected.value))
const name = ref(''), text = ref(''), pictures = ref<File[]>([]), preview = ref<string[]>([])
const pages = computed(()=>[...plantLeaves.map(l=>({id:l.id,name:l.name})), ...notes.value.filter(n=>!plantLeaves.some(l=>l.id===n.id))])
const notice = ref(''), busy = ref(false), dirty = ref(false), loaded = ref(false)
const pending = shallowRef<{action:()=>void; label:string}>(), keepEditing = ref<HTMLButtonElement>()
const editor = ref<HTMLTextAreaElement>()
watch(pictures, files=>{
  preview.value.forEach(URL.revokeObjectURL)
  preview.value=files.map(f=>URL.createObjectURL(f))
})
onBeforeUnmount(()=>preview.value.forEach(URL.revokeObjectURL))
function show(id:string) {
  const note=notes.value.find(n=>n.id===id)
  selected.value=id
  name.value=note?.name || leaf.value?.name || ''
  text.value=note?.text || ''
  pictures.value=[...(note?.pictures ?? [])]
  dirty.value=false; notice.value=''; pending.value=undefined
}
onMounted(async ()=>{
  heading.value?.focus({preventScroll:true})
  try {
    if(!await checkPlantScroll()){
      notice.value='领取植物图鉴后即可翻阅。'
      return
    }
    notes.value=await readObservations()
    loaded.value=true
    show(plantLeaves[0]!.id)
  } catch { notice.value='读取观察手记失败，请返回图鉴袋后重试。' }
})
async function save() {
  if(!loaded.value || busy.value)return false
  if(!name.value.trim()){notice.value='请填写观察对象。';return false}
  busy.value=true
  const note={id:selected.value,name:name.value.trim(),text:text.value,pictures:[...pictures.value]}
  try {
    await saveObservation(note)
    notes.value=[...notes.value.filter(n=>n.id!==note.id),note]
    dirty.value=false; notice.value='已存入本机此账号的背包。'
    return true
  } catch {notice.value='保存失败，请检查浏览器存储空间后重试。';return false}
  finally {busy.value=false}
}
async function requestLeave(action:()=>void, label:string) {
  if(busy.value)return
  if(dirty.value && !await save()){
    pending.value={action,label}
    await nextTick()
    keepEditing.value?.focus()
    return
  }
  action()
}
function select(id:string) {
  if(loaded.value && selected.value!==id)void requestLeave(()=>show(id),'切换页面')
}
function back(){void requestLeave(()=>emit('back'),'返回图鉴袋')}
async function continueEditing() {
  pending.value=undefined
  await nextTick()
  editor.value?.focus()
}
function escape(){if(pending.value)void continueEditing();else back()}
defineExpose({requestLeave, escape})
function discard() {
  const target=pending.value
  if(!target)return
  pending.value=undefined
  dirty.value=false
  target.action()
}
async function exportBook() {
  if(dirty.value && !await save())return
  busy.value=true
  try {await downloadPlantBook(await readObservations()); notice.value='已下载整卷，含参考图与自己的图文。'}
  catch {notice.value='本次下载未完成，请检查连接后再试。'}
  finally {busy.value=false}
}
function addPictures(e:Event) {
  const input=e.target as HTMLInputElement
  const files=Array.from(input.files||[]); input.value=''
  if(!files.length)return
  if(files.some(f=>!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>10*1024*1024)){
    notice.value='请选择 JPG、PNG 或 WebP 照片，每张最多 10 MB。';return
  }
  pictures.value=[...pictures.value,...files];dirty.value=true;notice.value=''
}
function removePicture(index:number){pictures.value=pictures.value.filter((_,i)=>i!==index);dirty.value=true}
function addPage(){void select(crypto.randomUUID())}
</script>
<template>
  <section class="plant-bag" aria-labelledby="plant-scroll-title">
    <header class="bag-spine">
      <button type="button" class="back-to-pack" @click="back"><ArrowLeft :size="15"/>返回图鉴袋</button>
      <h3 id="plant-scroll-title" ref="heading" tabindex="-1">天目山植物图鉴</h3>
    </header>
    <div v-if="pending" class="sealed-note">
      <p>本页有未保存的图文。{{notice}}</p>
      <div class="unsaved-actions">
        <button ref="keepEditing" class="bag-save" @click="continueEditing">继续编辑</button>
        <button @click="discard">舍弃未保存修改并{{pending.label}}</button>
      </div>
    </div>
    <div v-else-if="loaded" class="plant-vol">
      <nav class="herb-tabs" aria-label="图鉴植物">
        <button v-for="item in pages" :key="item.id" :aria-current="selected===item.id?'page':undefined" @click="select(item.id)">{{item.name}}</button>
        <button @click="addPage"><Plus :size="15"/> 添加植物</button>
      </nav>
      <div class="bag-pages">
        <figure v-if="leaf" class="herb-plate">
          <img :src="leaf.photo.path" :alt="leaf.photo.caption">
          <figcaption>{{leaf.photo.caption}} · {{leaf.photo.creator}} · <a :href="leaf.photo.license_url" target="_blank" rel="noopener">{{leaf.photo.license}}</a> · <a :href="leaf.photo.source_url" target="_blank" rel="noopener">原图</a><br>{{leaf.photo.changes}}</figcaption>
        </figure>
        <section class="herb-copy">
          <template v-if="leaf"><h3>{{leaf.name}}</h3><p>{{leaf.card.body}}</p><details><summary>辨识依据</summary>{{leaf.references.map(r=>r.title).join('、')}}</details></template>
          <label v-else>观察对象<input v-model="name" maxlength="80" placeholder="植物名或待鉴定编号" @input="dirty=true"></label>
          <label>我的野外记录<textarea ref="editor" v-model="text" rows="4" placeholder="在哪儿遇见它？你观察到了什么？" @input="dirty=true"/></label>
          <div class="photo-strip"><figure v-for="(url,i) in preview" :key="url"><img :src="url" :alt="pictures[i]?.name"><button :aria-label="'移除照片 '+pictures[i]?.name" @click="removePicture(i)"><X :size="14"/></button></figure></div>
          <label class="pick-photo"><Plus :size="15"/> 附上观察照片<input type="file" accept="image/jpeg,image/png,image/webp" multiple @change="addPictures"></label>
          <button class="bag-save" :disabled="!dirty||busy" @click="save"><Feather :size="16"/> 保存本页</button>
        </section>
      </div>
      <footer><span>图文保存在本机当前账号下。</span><button :disabled="busy" @click="exportBook"><Download :size="16"/> 下载整卷图文</button></footer>
    </div>
    <p v-else-if="!notice" role="status">正在打开图鉴……</p>
    <p v-if="notice && !pending" class="bag-notice" role="status">{{notice}}</p>
  </section>
</template>
<style scoped>
.plant-bag{width:100%;min-width:0;color:#273c30;font:16px/1.6 var(--kai,serif)}
.plant-bag .back-to-pack{padding:3px 0;min-height:40px;border:0;color:#4c6049}
.unsaved-actions{display:flex;flex-wrap:wrap;gap:12px}
.bag-spine,.plant-vol footer{display:flex;align-items:center;justify-content:space-between;gap:12px}
.bag-spine{align-items:flex-start;flex-direction:column;gap:2px;color:#2a4634}.bag-spine h3,.herb-copy h3{font:400 clamp(23px,2.6vw,34px)/1.25 var(--kai,serif);margin:0}.bag-spine h3:focus{outline:0}
.plant-bag button,.pick-photo{cursor:pointer;color:inherit;font:inherit;background:transparent;border:1px solid #a89467;padding:6px 12px;min-height:38px;display:inline-flex;gap:6px;align-items:center}.plant-bag button:disabled{opacity:.5;cursor:default}
.plant-vol,.sealed-note{padding:12px 0}.herb-tabs{display:flex;gap:4px;flex-wrap:wrap;padding-bottom:12px;border-bottom:1px solid #b2a381}
.herb-tabs button{border-color:transparent}.herb-tabs [aria-current]{background:#274838;color:#f3e6be}
.bag-pages{display:flex;align-items:flex-start;gap:clamp(14px,3vw,32px);margin:20px 0}.herb-plate{flex:1;margin:0;min-width:0}
.herb-plate img{width:100%;height:clamp(210px,30vh,320px);object-fit:contain;background:#e3dbc4}.herb-plate figcaption,.bag-notice,footer span{font-size:14px}.plant-bag a{color:#385b46;text-decoration:underline}
.herb-copy{flex:1.1;min-width:0}.herb-copy h3,.herb-copy p,.herb-copy details{margin:0 0 10px}.herb-copy label{display:block}.herb-copy textarea,.herb-copy input:not([type=file]){box-sizing:border-box;width:100%;display:block;padding:8px;color:#23392d;background:#fff9e9;border:1px solid #a3916e;font:inherit}.pick-photo{margin:8px 0}.pick-photo input{display:block;max-width:100%;font:inherit;font-size:14px}.bag-save{background:#284936!important;color:#fff4d7!important}.plant-vol footer{padding-top:12px;border-top:1px solid #b2a381;flex-wrap:wrap}.bag-notice{margin:0 20px 16px}.photo-strip{display:flex;gap:6px;flex-wrap:wrap}.photo-strip figure{position:relative;margin:6px 0}.photo-strip img{display:block;width:96px;height:76px;object-fit:contain;background:#d9cfb5}.photo-strip button{position:absolute;top:0;right:0;padding:2px;min-height:24px;background:#f7edd7}
@media(max-width:640px){.bag-pages{flex-direction:column}.herb-copy,.herb-plate{width:100%}.herb-plate img{height:160px}}
.herb-copy .pick-photo{position:relative;display:inline-flex;align-items:center;margin-right:8px}.pick-photo input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.pick-photo:focus-within{outline:2px solid #865e34;outline-offset:2px}
</style>
