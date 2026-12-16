<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowLeft, Eye, EyeOff, LoaderCircle, Plug, Trash2 } from 'lucide-vue-next'
import { serverRequest } from '../api'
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
  } catch (cause) { error.value = cause instanceof Error ? cause.message : '无法读取 AI 设置，请重试。' }
  finally { busy.value = '' }
})
async function loadModels() {
  busy.value = 'models'; error.value = ''; success.value = ''
  try {
    await serverRequest('/bootstrap')
    const result = await serverRequest<{ models: string[] }>('/guide/config/models', { method: 'POST', body: JSON.stringify(payload()) })
    models.value = result.models
    success.value = `已获取 ${result.models.length} 个模型。`
  } catch (cause) { error.value = cause instanceof Error ? cause.message : '无法获取模型，可直接填写模型名称。' }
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
  } catch (cause) { error.value = cause instanceof Error ? cause.message : '连接未成功，请检查 API Key 后重试。' }
  finally { busy.value = '' }
}
async function remove() {
  busy.value = 'remove'; error.value = ''; success.value = ''
  try {
    const status = await serverRequest<GuideConnectionStatus>('/guide/config', { method: 'DELETE' })
    setGuideConnection(status); key.value = ''; visible.value = false
    success.value = status.configured ? '个人 Key 已移除，当前使用课程共享配置。' : '个人 Key 已移除，实时对话需先配置课程 AI。'
  } catch (cause) { error.value = cause instanceof Error ? cause.message : '未能移除 Key，请重试。' }
  finally { busy.value = '' }
}
</script>

<template>
  <section class="guide-ai-settings" aria-label="AI 设置">
    <button class="guide-settings-back" :disabled="!!busy" @click="emit('back')"><ArrowLeft :size="15" />返回对话</button>
    <h3>连接 chatECNU</h3>
    <p>填写学校的 API Key，测试通过后即可让小目结合学习记录回答。</p>
    <form @submit.prevent="save">
      <fieldset :disabled="!!busy">
        <label class="field-label" for="guide-api-key">API Key</label>
        <div class="guide-key-field">
          <input id="guide-api-key" v-model="key" :type="visible ? 'text' : 'password'" maxlength="4096" autocomplete="off" spellcheck="false" :placeholder="guideConnection?.key_saved ? '已保存；留空继续使用当前 Key' : '粘贴 chatECNU 的 API Key'" />
          <button type="button" class="icon-button" :aria-label="visible ? '隐藏 API Key' : '显示 API Key'" @click="visible = !visible"><EyeOff v-if="visible" :size="17" /><Eye v-else :size="17" /></button>
        </div>
        <a class="guide-key-help" href="https://developer.ecnu.edu.cn/vitepress/llm/authorization.html" target="_blank" rel="noopener noreferrer">如何获取学校令牌</a>
        <label class="field-label" for="guide-ai-model">模型</label>
        <input id="guide-ai-model" v-model="model" list="guide-ai-models" maxlength="100" required autocomplete="off" />
        <datalist id="guide-ai-models"><option v-for="id in models" :key="id" :value="id" /></datalist>
        <button type="button" class="button secondary full" :disabled="!hasKey" @click="loadModels"><LoaderCircle v-if="busy === 'models'" class="spin" :size="15" />获取可用模型</button>
        <p class="guide-endpoint">接口：chat.ecnu.edu.cn/open/api/v1</p>
      </fieldset>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <p v-if="success" class="guide-connection-success" role="status">{{ success }}</p>
      <p class="guide-key-storage">Key 仅保存在本次会话的后端内存中，重启后需重新输入。提问时会将当前学习记录和草稿发送到 chatECNU。</p>
      <button type="submit" class="button primary full" :disabled="!!busy || !hasKey || !model.trim()"><LoaderCircle v-if="busy === 'save'" class="spin" :size="16" /><Plug v-else :size="16" />{{ busy === 'save' ? '正在测试连接…' : '测试并启用' }}</button>
      <button v-if="guideConnection?.key_saved" type="button" class="button subtle full" :disabled="!!busy" @click="remove"><Trash2 :size="15" />移除 Key</button>
    </form>
  </section>
</template>
