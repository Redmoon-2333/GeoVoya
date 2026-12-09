<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { accountDialog, courseUser, logout } from '../account'
import { demoMode } from '../demo'

const modal = ref<HTMLDialogElement>()
const busy = ref(false), error = ref('')
watch(accountDialog, async open => {
  error.value = ''
  if (!open) { modal.value?.close(); return }
  await nextTick()
  if (!modal.value?.open) modal.value?.showModal()
})
function closed() { accountDialog.value = false }
async function submit() {
  if (!accountDialog.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await logout()
  } catch (caught) {
    error.value = caught instanceof TypeError ? '网络连接中断，请重试。' : caught instanceof Error ? caught.message : '请求未完成，请重试。'
  } finally { busy.value = false }
}
</script>

<template>
  <dialog ref="modal" class="course-account-dialog" aria-labelledby="course-account-title" @close="closed">
    <button type="button" class="account-close" aria-label="关闭账号窗口" @click="modal?.close()"><X :size="20"/></button>
    <h2 id="course-account-title">我的研学账号</h2>
    <form @submit.prevent="submit">
      <p class="account-name">{{ courseUser?.username }}</p>
      <p v-if="demoMode" class="account-hint">学习记录按账号保存在当前浏览器。</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <button type="submit" class="account-submit" :disabled="busy">{{ busy ? '正在退出…' : '退出登录' }}</button>
    </form>
  </dialog>
</template>

<style scoped>
.course-account-dialog{position:fixed;inset:0;margin:auto;width:min(390px,calc(100vw - 40px));max-height:90svh;padding:30px;background:#f3ecd9;color:#213b32;border:1px solid #bba478;border-top:3px solid #9c754a;box-shadow:0 12px 45px #061b1266}
.course-account-dialog::backdrop{background:#10251d99}
h2{font:400 30px/1.3 var(--brush);margin:0 0 24px}
.account-close{position:absolute;right:12px;top:13px;background:none;border:0;color:inherit;min-width:40px;min-height:40px}
form{display:grid;gap:16px}
.account-hint{font-size:14px;color:#4d5e51;margin:0}
p[role=alert]{margin:0;color:#8a392d}
.account-submit{min-height:44px;background:#224b3b;color:#ffefd1;border:0}
.account-name{margin:0;font-size:20px;overflow-wrap:anywhere}
</style>
