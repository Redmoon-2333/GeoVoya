<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowLeft, Eye, EyeOff, LoaderCircle, Plug, Trash2 } from 'lucide-vue-next'
import { serverRequest } from '../api'
import { failureMessage, guideErrorText } from '../notice'
import { guideConnection, refreshGuideConnection, setGuideConnection, type GuideConnectionStatus } from '../guideConnection'

const emit = defineEmits<{ back: []; enabled: [] }>()
const key = ref(''), model = ref('ecnu-plus'), visible = ref(false)
const busy = ref<'load' | 'models' | 'save' | 'remove' | ''>('load')
const error = ref(''), success = ref('')
const models = ref(['ecnu-plus', 'ecnu-max'])
const hasKey = computed(() => !!key.value.trim() || !!guideConnection.value?.key_saved)
const payload = () => ({ api_key: key.value.trim() || null, model: model.value.trim() })
onMounted(async () => {
  try {
    const status = await refreshGuideConnection()
    if (status.source === 'session') model.value = status.model
  } catch (cause) { error.value = guideErrorText(failureMessage(cause, '暂时无法查看连接状态，请稍后重试。')) }
  finally { busy.value = '' }
})
async function loadModels() {
  busy.value = 'models'; error.value = ''; success.value = ''
  try {
    await serverRequest('/bootstrap')
    const result = await serverRequest<{ models: string[] }>('/guide/config/models', { method: 'POST', body: JSON.stringify(payload()) })
    models.value = result.models
    success.value = `已获取 ${result.models.length} 个模型。`
  } catch (cause) { error.value = guideErrorText(failureMessage(cause, '暂时无法获取模型列表，可直接填写模型名称。')) }
  finally { busy.value = '' }
}
async function save() {
  busy.value = 'save'; error.value = ''; success.value = ''
  try {
    await serverRequest('/bootstrap')
    const status = await serverRequest<GuideConnectionStatus>('/guide/config', { method: 'PUT', body: JSON.stringify(payload()) })
    setGuideConnection(status)
    key.value = ''; visible.value = false
    success.value = '连接成功，AI 已启用。返回对话即可向小目提问。'
    emit('enabled')
  } catch (cause) { error.value = guideErrorText(failureMessage(cause, '未能连接 chatECNU，请检查令牌后重试。')) }
  finally { busy.value = '' }
}
async function remove() {
  busy.value = 'remove'; error.value = ''; success.value = ''
  try {
    const status = await serverRequest<GuideConnectionStatus>('/guide/config', { method: 'DELETE' })
    setGuideConnection(status); key.value = ''; visible.value = false
    success.value = status.configured ? '个人 Key 已移除。现在由课程提供 AI 导学。' : '个人 Key 已移除。再次提问前，请重新连接 chatECNU 或联系老师。'
  } catch (cause) { error.value = guideErrorText(failureMessage(cause, '未能移除个人令牌，请稍后重试。')) }
  finally { busy.value = '' }
}
</script>

<template>
  <section class="guide-ai-settings" aria-label="AI 设置">
    <button class="guide-settings-back" :disabled="!!busy" @click="emit('back')"><ArrowLeft :size="15" />返回对话</button>
    <h3>连接 chatECNU</h3>
    <p>使用学校发给你的个人令牌（API Key）连接小目。请勿与他人分享令牌。</p>
    <form @submit.prevent="save">
      <fieldset :disabled="!!busy">
        <label class="field-label" for="guide-api-key">API Key</label>
        <div class="guide-key-field">
          <input id="guide-api-key" v-model="key" :type="visible ? 'text' : 'password'" maxlength="4096" autocomplete="off" spellcheck="false" :placeholder="guideConnection?.key_saved ? '已保存，留空可继续使用' : '粘贴你的 chatECNU 令牌'" />
          <button type="button" class="icon-button" :aria-label="visible ? '隐藏 API Key' : '显示 API Key'" @click="visible = !visible"><EyeOff v-if="visible" :size="17" /><Eye v-else :size="17" /></button>
        </div>
        <a class="guide-key-help" href="https://developer.ecnu.edu.cn/vitepress/llm/authorization.html" target="_blank" rel="noopener noreferrer">如何获取学校令牌</a>
        <label class="field-label" for="guide-ai-model">模型</label>
        <input id="guide-ai-model" v-model="model" list="guide-ai-models" maxlength="100" required autocomplete="off" />
        <datalist id="guide-ai-models"><option v-for="id in models" :key="id" :value="id" /></datalist>
        <button type="button" class="button secondary full" :disabled="!hasKey" @click="loadModels"><LoaderCircle v-if="busy === 'models'" class="spin" :size="15" />获取可用模型</button>
        <p class="guide-endpoint">可以沿用默认模型。若无法使用，请从可用模型中另选一个。</p>
      </fieldset>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <p v-if="success" class="guide-connection-success" role="status">{{ success }}</p>
      <p class="guide-key-storage">令牌仅在本次会话期间临时保存在服务器内存中，服务重启后需重新输入。提问时，最近的对话、学习记录和当前草稿会发给 chatECNU。</p>
      <button type="submit" class="button primary full" :disabled="!!busy || !hasKey || !model.trim()"><LoaderCircle v-if="busy === 'save'" class="spin" :size="16" /><Plug v-else :size="16" />{{ busy === 'save' ? '正在测试连接…' : '测试并启用' }}</button>
      <button v-if="guideConnection?.key_saved" type="button" class="button subtle full" :disabled="!!busy" @click="remove"><Trash2 :size="15" />移除 Key</button>
    </form>
  </section>
</template>
