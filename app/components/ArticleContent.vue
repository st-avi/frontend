<script setup lang="ts">
import shiki from '@comark/nuxt/plugins/shiki/core'
import githubLight from '@shikijs/themes/github-light'
import githubDark from '@shikijs/themes/github-dark'
import bash from '@shikijs/langs/bash'
import c from '@shikijs/langs/c'
import cpp from '@shikijs/langs/cpp'
import go from '@shikijs/langs/go'
import python from '@shikijs/langs/python'
import emoji from '@comark/nuxt/plugins/emoji'
import math, { Math } from '@comark/nuxt/plugins/math'

defineProps<{
  value: string
}>()

const plugins = [
  shiki({
    languages: [bash, c, cpp, go, python],
    themes: { light: githubLight, dark: githubDark },
  }),
  emoji(),
  math(),
]
const components = { math: Math }
</script>

<template>
  <div class="article-content">
    <Markdown :value="value" :plugins="plugins" :components="components" />
  </div>
</template>

<style scoped>
.article-content {
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.article-content :deep(img) {
  display: block;
  max-width: min(100%, 40rem);
  max-height: 32rem;
  width: auto;
  height: auto;
  margin-inline: auto;
  border-radius: 0.5rem;
}

.article-content :deep(pre),
.article-content :deep(table) {
  max-width: 100%;
  overflow-x: auto;
}

.article-content :deep(pre.shiki code) {
  counter-reset: line;
  --line-number-width: 1ch;
}

/* 依總行數調整行號欄寬，確保同一區塊內每行對齊 */
.article-content :deep(pre.shiki code:has(> .line:nth-of-type(10))) {
  --line-number-width: 2ch;
}

.article-content :deep(pre.shiki code:has(> .line:nth-of-type(100))) {
  --line-number-width: 3ch;
}

.article-content :deep(pre.shiki code:has(> .line:nth-of-type(1000))) {
  --line-number-width: 4ch;
}

.article-content :deep(pre.shiki code .line::before) {
  counter-increment: line;
  content: counter(line);
  display: inline-block;
  box-sizing: content-box;
  width: var(--line-number-width);
  padding-right: 0.75rem;
  margin-right: 0.75rem;
  border-right: 1px solid var(--ui-text-dimmed);
  text-align: right;
  color: var(--ui-text-dimmed);
  user-select: none;
}

:global(.dark .article-content pre.shiki span) {
  color: var(--shiki-dark, inherit) !important;
}
</style>
