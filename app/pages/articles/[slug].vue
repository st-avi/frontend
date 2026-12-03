<script setup lang="ts">
import type { ApiResp } from '~~/types/api/common.ts'
import type { Article } from '~~/types/api/article.ts'
import { parseMarkdown } from '@comark/nuxt/parse'
import toc from '@comark/nuxt/plugins/toc'

const config = useRuntimeConfig()
const route = useRoute()

const { data: articleResp, error: articleError } = await useFetch<ApiResp<Article>>(
  `${config.public.apiBase}/article`,
  {
    method: 'GET',
    params: {
      slug: route.params.slug,
    },
  },
)

if (articleError.value) {
  const statusCode = articleError.value.status ?? 500
  throw createError({
    statusCode,
    statusMessage: statusCode === 404 ? '文章不存在' : (articleError.value.message ?? '文章載入失敗'),
    fatal: true,
  })
}

const article = computed<Article>(() => articleResp.value?.data || ({} as Article))
const tocResult = await parseMarkdown(article.value.content, { plugins: [toc()] })
const publishedAt = computed(() => {
  if (!article.value.published_at) return ''
  const date = new Date(article.value.published_at)
  return date.toLocaleDateString('zh-TW', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
})
</script>

<template>
  <div class="flex flex-1 justify-center px-4 py-4 sm:px-6 lg:py-8">
    <div class="flex w-full max-w-(--breakpoint-2xl) min-w-0 flex-col gap-4 lg:flex-row lg:gap-8">
      <div class="max-w-full min-w-0 flex-1 rounded-lg border border-slate-300 p-4 sm:p-6">
        <div class="space-y-6">
          <div v-if="article.cover_image" class="aspect-video w-full overflow-hidden rounded-lg">
            <img :src="article.cover_image" alt="Article Cover Image" class="h-full w-full object-cover" />
          </div>
          <div class="text-highlighted text-4xl font-bold">{{ article.title }}</div>
          <div>{{ article.summary }}</div>
          <div class="flex items-center">
            <UIcon name="i-lucide-calendar-clock" class="mr-2 h-4 w-4" />
            <div>{{ publishedAt }}</div>
          </div>
          <USeparator />
        </div>
        <ArticleContent :value="article.content" />
      </div>

      <div class="order-first min-w-0 lg:order-last lg:w-64 lg:shrink-0 xl:w-80">
        <UContentToc
          highlight
          highlight-color="primary"
          highlight-variant="circuit"
          :title="article.title"
          :links="tocResult.meta.toc.links"
        />
      </div>
    </div>
    <BackToTop />
  </div>
</template>
