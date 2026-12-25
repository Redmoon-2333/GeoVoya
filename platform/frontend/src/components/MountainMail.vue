<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ArrowRight, BookmarkCheck, CornerDownRight, Feather, MailOpen } from 'lucide-vue-next'
import { letters, useMail } from '../course/mountainMail'
import { useFieldNotes } from '../course/fieldNotes'
import LocalProductMark from './LocalProductMark.vue'

const mail = useMail()
const notes = useFieldNotes()
const letter = computed(() => letters.find(l => l.code === mail.value.selected)!)
const draft = computed(() => mail.value.drafts[letter.value.code]!)
const source = computed(() => notes.value[letter.value.code] || '')
const key = computed(() => 'mail-' + letter.value.code)
const writing = ref(false)
const sheet = ref<HTMLElement>()
const card = computed(() => [
  '给' + letter.value.sender + '的回信 · ' + letter.value.question,
  draft.value.guess.trim() && '出发前，我想过　' + draft.value.guess.trim(),
  draft.value.quote && '观察摘录　' + draft.value.quote,
  '我的回信　' + draft.value.reply.trim(),
].filter(Boolean).join('\n'))
const saved = computed(() => notes.value[key.value] === card.value)
const outdated = computed(() => !!draft.value.quote && !source.value.includes(draft.value.quote))
// 只接受观察原文中的连续片段。选取范围之外的材料留在手记里，方便对照。
const selection = ref('')
const original = ref<HTMLElement>()
function markSelection() {
  const range = window.getSelection()
  selection.value = range && original.value?.contains(range.anchorNode) && original.value.contains(range.focusNode)
    ? range.toString().trim() : ''
}
function clip() {
  const excerpt = selection.value
  if (excerpt && source.value.includes(excerpt)) draft.value.quote = excerpt
  else draft.value.quote = source.value
  selection.value = ''
}
function turn(value: boolean) {
  writing.value = value
  selection.value = ''
  nextTick(() => {
    sheet.value?.focus({ preventScroll: true })
    if ((sheet.value?.getBoundingClientRect().top ?? 0) < 110 || (sheet.value?.getBoundingClientRect().top ?? 0) > innerHeight * .55) sheet.value?.scrollIntoView({ block: 'start' })
  })
}
function read(code: string) {
  mail.value.selected = code
  turn(false)
}
function save() {
  if (!draft.value.reply.trim() || !draft.value.quote || outdated.value) return
  notes.value[key.value] = card.value
}
</script>

<template>
  <div class="mountain-mail">
    <div class="mountain-post" role="group" aria-label="三封山家来信">
      <div class="mail-heading"><span>西天目山 · 山家来信</span><h5>有人在等你的回信</h5>
        <p>挑一封信，带着问题进山。回到这里，用沿途的发现回答它。</p>
      </div>
      <button v-for="l in letters" :key="l.code" type="button" :aria-pressed="l.code === letter.code" @click="read(l.code)">
        <LocalProductMark :index="l.item" />
        <span>{{ l.place }}<strong>{{ l.sender }}</strong></span>
        <BookmarkCheck v-if="notes['mail-' + l.code]" :size="22" aria-label="已收录回信"/>
        <MailOpen v-else :size="21" aria-hidden="true"/>
      </button>
      <small>山间寒暖录 · 原创山水画　来信为课堂情境</small>
    </div>
    <section ref="sheet" class="post-sheet" :key="letter.code + String(writing)" tabindex="-1" aria-label="往来信笺">
      <header><span>{{ writing ? '回信给' : '来自' }}{{ letter.sender }}</span><span>西天目山<br/>{{ letter.code }}</span></header>
      <template v-if="!writing">
        <h5>{{ letter.subject }}</h5>
        <blockquote>{{ letter.question }}</blockquote>
        <label>出发前，你会怎么回答？
          <textarea v-model="draft.guess" maxlength="280" rows="3" placeholder="先写下猜想，或直接去现场看看。"></textarea>
        </label>
        <div class="post-tools">
          <a :href="'#experience-' + letter.code">{{ letter.action }} <ArrowRight :size="18"/></a>
          <button v-if="source || draft.reply" type="button" @click="turn(true)"><Feather :size="17"/>{{ saved ? '翻看回信' : '翻面写回信' }}</button>
        </div>
        <p class="post-tips">{{ source ? '这一站已有手记。翻到背面，挑出你想引用的线索。' : '在现场选择「记入手记」，再带着观察回来。' }}</p>
      </template>
      <template v-else>
        <p>{{ letter.question }}</p>
        <p v-if="draft.guess.trim()" class="post-initial">出发前　{{ draft.guess }}</p>
        <div v-if="source" class="post-source">
          <details :open="!draft.quote || outdated">
            <summary>翻看第 {{ letter.code }} 站手记</summary>
            <p ref="original" @pointerup="markSelection" @touchend="markSelection" @keyup="markSelection">{{ source }}</p>
            <button type="button" @click="clip"><CornerDownRight :size="15"/>{{ selection ? '摘录选中的文字' : '摘录整条观察' }}</button>
          </details>
          <p v-if="draft.quote">“{{ draft.quote }}”</p>
          <p v-if="outdated" role="status">现场记录变了。请从新记录中再摘一句。</p>
        </div>
        <a v-else :href="'#experience-' + letter.code">去现场留一条手记 ↗</a>
        <label>现在你会怎么答？
          <textarea v-model="draft.reply" rows="4" maxlength="600" placeholder="写给来信的人，讲讲你的发现，还有什么不能确定？"></textarea>
        </label>
        <div class="post-tools">
          <button type="button" class="file-letter" :disabled="!draft.reply.trim() || !draft.quote || saved || outdated" @click="save">
            {{ saved ? '回信已收录' : !draft.quote ? '先摘一句手记' : '收录回信' }}
          </button>
          <a v-if="saved" href="#experience-11">去小组手记 <ArrowRight :size="15"/></a>
          <button type="button" @click="turn(false)">再读来信</button>
        </div>
        <p class="post-tips">回信保存在自己的科考手记里，不会对外寄送。</p>
      </template>
    </section>
  </div>
</template>

<style scoped>
.mountain-mail {display:grid;grid-template-columns:1fr 1.1fr;background:#fcf8e9;border:1px solid #c6c3aa;font:18px/1.75 var(--kai);color:#203d32}
.mountain-mail h5 {font:400 clamp(26px,2.5vw,42px)/1.3 var(--brush);margin:10px 0}
.mountain-post,.post-sheet {min-width:0;padding:clamp(24px,3.2vw,58px)}
.mountain-post {
  display:flex;flex-direction:column;align-items:start;gap:18px;isolation:isolate;position:relative;color:#fff5d6;
  background:linear-gradient(145deg,#0e3029f5 4%,#132e2396 43%,#1b33221a 75%,#10271feb),url(/lessons/mountain-weather/assets/painting.jpg) 58% center/cover
}
.mail-heading {max-width:23em;text-shadow:0 1px 4px #102a23}
.mail-heading span {font-size:15px;letter-spacing:.13em;color:#ffe6af}
.mountain-post button {
  --slant:-3deg;position:relative;display:flex;align-items:center;gap:15px;justify-content:space-between;
  min-height:102px;width:72%;padding:10px 18px 10px 6px;transform:rotate(var(--slant));
  background:linear-gradient(145deg,#fff9e6,#eee1bb);color:#4d4027;
  border:4px double #bdaa7b;box-shadow:0 9px 15px #101f195e;text-align:left;
  transition: transform .25s ease,background-color .25s;
}
.mountain-post button:nth-of-type(2) {--slant:3deg;align-self:end}
.mountain-post button:nth-of-type(3) {--slant:-2deg;margin-left:7%}
.mountain-post button>svg:first-child {width:34%;max-height:95px;filter:drop-shadow(0 2px 1px #59432227)}
.mountain-post button span {flex:1;font-size:15px;white-space:nowrap}
.mountain-post button strong {display:block;font:23px var(--kai)}
.mountain-post button>svg:last-child {color:#9a4022}
.mountain-post button:is(:hover,:focus-visible,[aria-pressed=true]) {transform:translateX(4%) rotate(0deg);color:#143e30;background:#fffef2;outline:2px solid #f7d68a}
.mountain-post button[aria-pressed=true]::after {content:"";position:absolute;top:9px;right:9px;width:8px;height:8px;border-radius:50%;background:#a2472c}
.mountain-mail .mountain-post small {margin-top:auto;font:14px var(--kai);color:#f6efd4;text-shadow:0 1px 4px #102a23}
.post-sheet {align-self:start;scroll-margin-top:calc(var(--header-height) + 52px);overflow-wrap:anywhere}
.post-sheet:focus {outline:none}
.post-sheet header {display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #cbbe9d;padding-bottom:12px;margin-bottom:23px;color:#775329}
.post-sheet header span+span {font-size:13px;line-height:1.3;text-align:center;border:1px solid #aa563b;padding:6px;color:#93442a;transform:rotate(6deg)}
.post-sheet blockquote {margin:18px 0 26px;font-size:clamp(19px,1.5vw,25px)}
.post-sheet textarea {margin:8px 0 18px;font:17px/32px var(--kai);padding:0 5px;border:0;border-radius:0;background:repeating-linear-gradient(transparent 0 31px,#d0c6ab 31px 32px)}
.post-tools {display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.post-tools :is(a,button),.post-source button {display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:4px 8px;font:17px/1.5 var(--kai)}
.mountain-mail .post-sheet .post-tools a,.post-tools .file-letter {color:#fffceb;background:#174534;border-radius:3px;padding:8px 18px}
.post-tools button:disabled {background:#dae1d2;color:#425647;opacity:1}
.post-tips,.post-initial {color:#665537;font-size:15px;line-height:1.6;margin-top:16px}
.post-source {padding:14px 17px;background:#e8eddf;margin:12px 0;font:15px/1.7 "Microsoft YaHei",sans-serif}
.post-source summary {font:18px/1.6 var(--kai)}
.post-source p,.post-initial {white-space:pre-wrap}
.post-source button {padding-inline:0;text-decoration:underline;text-underline-offset:3px}
@media(prefers-reduced-motion:no-preference) {
  .mountain-book:not(.story-still) .post-sheet {animation:turn-sheet .32s ease-out;transform-origin:left}
  @keyframes turn-sheet {from{opacity:.55;transform:perspective(1400px) rotateY(-13deg)}}
}
@media(max-width:1050px) {
  .mountain-post button {width:92%;gap:6px}
  .mountain-post button strong {font-size:19px}
}
@media(max-width:800px) {
  .mountain-mail {grid-template-columns:minmax(0,1fr)}
  .mountain-post {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:18px 13px;gap:14px 5px}
  .mountain-post button {width:100%;padding:4px;flex-direction:column;text-align:center;gap:3px}
  .mountain-post button:nth-of-type(3) {margin:0}
  .mountain-post button[aria-pressed=true] {transform:translateY(-4px);z-index:1}
  .mountain-post button>svg:first-child {width:80%;max-height:67px}
  .mountain-post button>svg:last-child {display:none}
  .mountain-post button span {white-space:normal;font-size:12px}
  .mountain-post button strong {font-size:clamp(12px,3.5vw,16px);margin:4px 0}
  .mail-heading,.mountain-post small {grid-column:1/-1}
  .mail-heading p {font-size:16px}
  .post-sheet {padding:20px 17px}
  .post-sheet header {margin-bottom:16px}
}
</style>
