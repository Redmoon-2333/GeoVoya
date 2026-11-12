<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { useActivityScope, useInlineStudy } from '../inlineStudy'

defineOptions({ inheritAttrs: false })
const props = defineProps<{ to: RouteLocationRaw; replace?: boolean }>()
const study = useInlineStudy()
const scope = useActivityScope()

function follow(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if ((event.currentTarget as HTMLAnchorElement).target === '_blank') return
  event.preventDefault()
  void study!.navigate(props.to, scope?.id, props.replace)
}
</script>

<template>
  <a v-if="study?.enabled.value" :href="study.href(to, scope?.id)" v-bind="$attrs" @click="follow"><slot /></a>
  <RouterLink v-else :to="to" :replace="replace" v-bind="$attrs"><slot /></RouterLink>
</template>
