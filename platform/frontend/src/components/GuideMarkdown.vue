<script setup lang="ts">
import { computed } from 'vue'
import MarkdownIt from 'markdown-it'

const props = defineProps<{ text: string }>()
const markdown = new MarkdownIt({ html: false, breaks: true, linkify: false }).disable('image')
const validate = markdown.validateLink.bind(markdown)
markdown.validateLink = url => /^(https?:\/\/|mailto:|#)/i.test(url) && validate(url)
markdown.renderer.rules.link_open = (tokens, index, options, _environment, renderer) => {
  tokens[index]!.attrSet('target', '_blank')
  tokens[index]!.attrSet('rel', 'noopener noreferrer')
  return renderer.renderToken(tokens, index, options)
}
const html = computed(() => {
  // Models occasionally leave whitespace inside bold delimiters; preserve code verbatim.
  const source = props.text.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)/g)
    .map((part, index) => index % 2 ? part : part.replace(/\*\*([^\n*]+?)\*\*/g, (_match, body: string) => `**${body.trim()}**`)).join('')
  return markdown.render(source)
})
</script>

<template><div class="guide-markdown" v-html="html" /></template>
