<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, ListTree, Map, NotebookPen, X } from 'lucide-vue-next'
import { storyChapters } from '../course/chapters'
import { folios, isTitleFolio } from '../course/folios'
import type { StudyModuleView } from '../modules'

const props = defineProps<{
  current: string
  notes: Record<string, string>
  modules: StudyModuleView[]
}>()
const dialog = ref<HTMLDialogElement>()
// 从实际翻页顺序取目录，第三站的辨认练习排在杉林全景之前。
const chapters = storyChapters.map(chapter => ({
  ...chapter,
  pages: folios.filter(page => page.chapter.id === chapter.id && !isTitleFolio(page)),
}))
const progress = computed(() => Object.fromEntries(props.modules.map(item => ['activity-' + item.id, item])))
function hasNotes(code: string) {
  return [code, 'tour-' + code, 'topic-' + code].some(key => props.notes[key]?.trim())
}

function open() {
  const sheet = dialog.value
  if (!sheet) return
  sheet.showModal()
  const current = sheet.querySelector<HTMLAnchorElement>('a[aria-current]')
  current?.focus({ preventScroll: true })
  current?.scrollIntoView({ block: 'center', behavior: 'instant' })
}
watch(() => props.current, () => dialog.value?.close())
</script>

<template>
  <button type="button" class="index-link" aria-haspopup="dialog" @click="open"><ListTree :size="18" />卷目</button>
  <Teleport to="body">
    <dialog ref="dialog" aria-label="研学卷目" class="chapter-directory" @click.self="dialog?.close()">
      <div class="directory-sheet">
        <header>
          <h2>研学卷目</h2>
          <button type="button" aria-label="关闭卷目" @click="dialog?.close()"><X :size="20" /></button>
        </header>
        <nav aria-label="按章节查找" @click="($event.target as Element).closest('a') && dialog?.close()">
          <section v-for="chapter in chapters" :key="chapter.id">
            <h3><a :href="'#story-' + chapter.id"><small>{{ chapter.label }}</small>{{ chapter.name }}</a></h3>
            <a v-for="page in chapter.pages" :key="page.id" :href="'#' + page.id" class="directory-item"
              :aria-current="current === page.id ? 'page' : undefined">
              <span>{{ progress[page.id] ? '活动' : page.id === 'module-tools' ? '工具' : page.scene.code }}</span>
              <strong>{{ page.title }}</strong>
              <small v-if="progress[page.id]">
                <Check v-if="progress[page.id]?.done" :size="14" />{{ progress[page.id]?.stateLabel }}
              </small>
              <small v-else-if="page.id.startsWith('experience-') && hasNotes(page.scene.code)">
                <NotebookPen :size="14" />有手记
              </small>
            </a>
          </section>
        </nav>
        <a class="directory-map" href="#route-paper" @click="dialog?.close()"><Map :size="18" />查看研学路线图</a>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
.index-link,.directory-sheet button {display:inline-flex;align-items:center;justify-content:center;min-height:44px;gap:8px;padding:0;background:none;border:0;color:inherit}
.index-link {flex:none;font:16px var(--kai);color:#f3d799;white-space:nowrap}
.index-link:hover {color:white}
:global(body:has(dialog.chapter-directory[open])) {overflow:hidden}
.chapter-directory {
  --kai:TianmuReading,STKaiti,KaiTi,serif;margin:0 auto 0 0;inset:0;width:min(410px,100%);max-width:none;height:100dvh;max-height:none;
  padding:0;border:0;background:#f9f6eb;color:#1c3e32;box-shadow:10px 0 45px #081c1938;
}
.chapter-directory::backdrop {background:#091f1cd1}
.directory-sheet {display:grid;grid-template-rows:auto 1fr auto;height:100%}
.directory-sheet header,.directory-map {display:flex;align-items:center;background:#153a30;color:#fff6db}
.directory-sheet header {padding:calc(10px + env(safe-area-inset-top)) 10px 10px 24px;justify-content:space-between}
.directory-sheet h2 {font:26px var(--kai);margin:0}
.directory-sheet button {width:44px}
.directory-sheet nav {overflow:auto;padding:0 14px 12px;overscroll-behavior:contain}
.directory-sheet section {padding:10px 0;border-bottom:1px solid #d9d5c2}
.directory-sheet section:last-child {border:none}
.directory-sheet h3 {margin:0;font:600 18px/1.3 var(--kai)}
.directory-sheet h3 a,.directory-item {display:grid;gap:8px;align-items:center;min-height:44px;grid-template-columns:48px 1fr auto;padding:6px 8px}
.directory-sheet h3 small,.directory-item span {font:13px/1.4 var(--sans,sans-serif);color:#805d2d}
.directory-item strong {font:400 16px/1.4 var(--kai)}
.directory-item small {display:flex;align-items:center;gap:4px;font-size:12px;color:#386352}
.directory-sheet nav a:hover {background:#ece9d9;color:#173c2b}
.directory-item[aria-current] {background:#dbe7db;box-shadow:inset 3px 0 #286547}
.directory-sheet a:focus-visible,.directory-sheet button:focus-visible {outline:2px solid currentColor;outline-offset:-3px}
.directory-map {gap:10px;justify-content:center;min-height:56px;padding:12px 0 calc(12px + env(safe-area-inset-bottom));font:18px var(--kai)}
</style>
