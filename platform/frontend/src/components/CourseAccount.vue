<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { accountDialog, changeSession, courseUser } from '../account'
import { demoMode } from '../demo'

const modal = ref<HTMLDialogElement>()
const username = ref(''), password = ref(''), busy = ref(false), error = ref('')
watch(accountDialog, async mode => {
  error.value = ''
  password.value = ''
  if (!mode) { modal.value?.close(); return }
  await nextTick()
  if (!modal.value?.open) modal.value?.showModal()
})
function closed() { accountDialog.value = null; username.value = ''; password.value = '' }
async function submit() {
  if (!accountDialog.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    const mode = accountDialog.value === 'profile' ? 'logout' : accountDialog.value
    await changeSession(mode, mode === 'logout' ? {} : {username:username.value.trim(),password:password.value})
  } catch (caught) {
    error.value = caught instanceof TypeError ? '网络连接中断，请重试。' : caught instanceof Error ? caught.message : '请求未完成，请重试。'
  } finally { busy.value = false }
}
</script>

<template>
  <dialog ref="modal" class="course-account-dialog" aria-labelledby="course-account-title" @close="closed">
    <button type="button" class="account-close" aria-label="关闭账号窗口" @click="modal?.close()"><X :size="20"/></button>
    <h2 id="course-account-title">{{ accountDialog === 'register' ? '注册研学账号' : accountDialog === 'profile' ? '研学账号' : '登录研学账号' }}</h2>
    <form @submit.prevent="submit">
      <p v-if="accountDialog === 'profile'" class="account-name">{{ courseUser?.username }}</p>
      <template v-else>
        <label>账号<input v-model="username" name="username" autocomplete="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9_]{3,32}" placeholder="3–32 位字母、数字或下划线" /></label>
        <label>密码<input v-model="password" name="password" type="password" :autocomplete="accountDialog === 'register' ? 'new-password' : 'current-password'" required minlength="12" maxlength="128" placeholder="12–128 个字符" /></label>
      </template>
      <p v-if="demoMode" class="account-hint">学习记录按账号保存在当前浏览器。</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <button type="submit" class="account-submit" :disabled="busy">{{ busy ? '正在处理…' : accountDialog === 'profile' ? '退出登录' : accountDialog === 'register' ? '注册并登录' : '登录' }}</button>
      <button v-if="accountDialog !== 'profile'" class="account-switch" type="button" :disabled="busy" @click="accountDialog = accountDialog === 'register' ? 'login' : 'register'">{{ accountDialog === 'register' ? '已有账号，登录' : '注册账号' }}</button>
    </form>
  </dialog>
</template>

<style scoped>
.course-account-dialog{position:fixed;inset:0;margin:auto;width:min(390px,calc(100vw - 40px));max-height:90svh;padding:30px;background:#f3ecd9;color:#213b32;border:1px solid #bba478;border-top:3px solid #9c754a;box-shadow:0 12px 45px #061b1266}
.course-account-dialog::backdrop{background:#10251d99}
h2{font:400 30px/1.3 var(--brush);margin:0 0 24px}
.account-close{position:absolute;right:12px;top:13px;background:none;border:0;color:inherit;min-width:40px;min-height:40px}
form,label{display:grid;gap:8px}
form{gap:16px}
input{width:100%;min-height:44px;padding:9px 12px;border:1px solid #8b947e;background:#fffaf0;color:#18392c;font:inherit}
.account-hint{font-size:14px;color:#4d5e51;margin:0}
p[role=alert]{margin:0;color:#8a392d}
.account-submit,.account-switch{min-height:44px}
.account-submit{background:#224b3b;color:#ffefd1;border:0}
.account-switch{background:transparent;color:#234736;border:0;text-decoration:underline}
.account-name{margin:0;font-size:20px;overflow-wrap:anywhere}
</style>
