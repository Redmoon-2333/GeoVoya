<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { ArrowLeft, ChevronRight, RotateCcw, X } from 'lucide-vue-next'
import { accountDialog, courseUser, logout } from '../account'
import { demoMode } from '../demo'
import { failureMessage } from '../notice'
import { resetStudy, type StudyReset } from '../course/resetStudy'

const modal = ref<HTMLDialogElement>()
const heading = ref<HTMLElement>()
const busy = ref(false), error = ref('')
const screen = ref<'account' | 'options' | 'confirm'>('account')
const selected = ref<StudyReset>('last-question')
const options = {
  'last-question': {
    title: '重做最后一题，重新领取图鉴', note: '前 9 题会标为已完成，最后一题的作答记录和图鉴领取状态会清除。答对最后一题后可重新领取植物图鉴。照片、观察笔记和其他课程进度都会保留。', action: '确认进入最后一题',
  },
  methods: {
    title: '重新作答望闻问切', note: '从第一题开始重做。系统会清除「望闻问切」的答题记录、知识卡阅读记录和图鉴领取状态。照片、观察笔记和其他课程进度都会保留。', action: '确认重新作答',
  },
  all: {
    title: '清空本机研学记录', note: '当前浏览器里这个账号的答题记录、背包藏品、照片、笔记、对话、学习进度和其他本机研学记录都将删除，无法恢复。请先导出需要保留的记录。账号和登录状态不变，已提交到服务器的资料会保留。', action: '确认清空本机记录',
  },
}
watch(accountDialog, async open => {
  error.value = ''
  if (!open) { modal.value?.close(); return }
  screen.value = 'account'
  await nextTick()
  if (!modal.value?.open) modal.value?.showModal()
})
function closed() { accountDialog.value = false }
async function navigate(next: typeof screen.value) {
  if (busy.value) return
  screen.value = next
  error.value = ''
  await nextTick()
  heading.value?.focus()
}
function choose(mode: StudyReset) {
  selected.value = mode
  void navigate('confirm')
}
async function confirmReset() {
  if (busy.value || screen.value !== 'confirm') return
  busy.value = true
  error.value = ''
  try {
    await resetStudy(selected.value)
  } catch {
    error.value = '未能重置研学记录。请确认已登录，并允许浏览器保存本站数据后再试。'
    busy.value = false
  }
}
async function submit() {
  if (!accountDialog.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await logout()
  } catch (caught) {
    error.value = failureMessage(caught, '未能退出登录，请检查网络后重试。')
  } finally { busy.value = false }
}
</script>

<template>
  <dialog ref="modal" class="course-account-dialog" aria-labelledby="course-account-title" @close="closed" @cancel="busy && $event.preventDefault()">
    <button type="button" class="account-close" aria-label="关闭账号窗口" :disabled="busy" @click="modal?.close()"><X :size="20"/></button>
    <h2 id="course-account-title" ref="heading" tabindex="-1">{{ screen === 'account' ? '我的研学账号' : screen === 'options' ? '重置研学记录' : options[selected].title }}</h2>
    <form v-if="screen === 'account'" @submit.prevent="submit">
      <p class="account-name">{{ courseUser?.username }}</p>
      <p v-if="demoMode" class="account-hint">学习记录只保存在当前浏览器，换设备前请先导出。</p>
      <button class="reset-entry" type="button" :disabled="busy" @click="navigate('options')"><RotateCcw :size="16"/>重置研学记录<ChevronRight :size="16"/></button>
      <button type="submit" class="account-submit" :disabled="busy">{{ busy ? '正在退出…' : '退出登录' }}</button>
    </form>
    <div v-else-if="screen === 'options'">
      <div class="reset-options">
        <button v-for="(option, mode) in options" :key="mode" type="button" class="reset-entry" @click="choose(mode)">{{ option.title }}<ChevronRight :size="16"/></button>
      </div>
      <button type="button" class="reset-back" @click="navigate('account')"><ArrowLeft :size="16"/>返回账号</button>
    </div>
    <div v-else class="reset-confirm">
      <p>{{ options[selected].note }}</p>
      <div class="confirm-actions">
        <button type="button" class="reset-cancel" :disabled="busy" @click="navigate('options')">取消</button>
        <button type="button" class="account-submit" :class="{ destructive: selected === 'all' }" :disabled="busy" @click="confirmReset">{{ busy ? '正在重置…' : options[selected].action }}</button>
      </div>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
  </dialog>
</template>

<style scoped>
.course-account-dialog{position:fixed;inset:0;margin:auto;width:min(390px,calc(100vw - 40px));max-height:90svh;padding:30px;background:#f3ecd9;color:#213b32;border:1px solid #bba478;border-top:3px solid #9c754a;box-shadow:0 12px 45px #061b1266}
.course-account-dialog::backdrop{background:#10251d99}
h2{font:400 28px/1.35 var(--brush);margin:0 20px 20px 0}
.account-close{position:absolute;right:12px;top:13px;background:none;border:0;color:inherit;min-width:40px;min-height:40px}
form{display:grid;gap:16px}
.account-hint{font-size:14px;color:#4d5e51;margin:0}
p[role=alert]{margin:12px 0 0;color:#8a392d}
.account-submit{min-height:44px;background:#224b3b;color:#ffefd1;border:0}
.account-name{margin:0;font-size:20px;overflow-wrap:anywhere}
.reset-entry,.reset-back,.reset-cancel{color:inherit;background:none;border:0;min-height:44px}
.reset-entry{display:flex;align-items:center;gap:10px;width:100%;padding:12px 0;text-align:left;border-bottom:1px solid #c9b796}
.reset-entry svg:last-child{margin-left:auto}
.reset-entry:hover,.reset-back:hover{color:#79572e}
.reset-options{border-top:1px solid #c9b796}
.reset-back{display:inline-flex;align-items:center;gap:8px;margin-top:12px}
.reset-confirm p{margin:0 0 20px;line-height:1.8}
.confirm-actions{display:flex;justify-content:flex-end;gap:10px}
.confirm-actions button{padding:8px 14px}
.reset-cancel{border:1px solid #a8997d}
.destructive{background:#853e31}
</style>
