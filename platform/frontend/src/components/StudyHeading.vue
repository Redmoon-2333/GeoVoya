<script setup lang="ts">
import { useActivityScope } from '../inlineStudy'
const embedded = !!useActivityScope()
</script>

<template>
  <component :is="embedded ? 'h3' : 'h1'"><slot /></component>
</template>
