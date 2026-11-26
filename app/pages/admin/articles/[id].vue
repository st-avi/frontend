<script setup lang="ts">
import type { ApiResp } from '~~/types/api/common'
import type { AdminArticle } from '~~/types/api/admin'

definePageMeta({
  layout: 'dashboard',
  middleware: ['admin'],
})

const route = useRoute()
const { $api } = useNuxtApp()

const id = Number(route.params.id)
if (!Number.isInteger(id) || id <= 0) {
  throw createError({ statusCode: 404, statusMessage: '找不到文章', fatal: true })
}

const { data: article, error } = await useAsyncData<AdminArticle>(`admin-article-${id}`, async () => {
  const resp = await $api<ApiResp<AdminArticle>>(`/admin/article/${id}`)
  return resp.data
})

if (error.value) {
  const statusCode = getApiErrorStatus(error.value) ?? 500
  throw createError({
    statusCode,
    statusMessage: statusCode === 404 ? '找不到文章' : getApiErrorMessage(error.value, '文章載入失敗'),
    fatal: true,
  })
}

useHead({ title: () => `編輯：${article.value?.title ?? '文章'}` })
</script>

<template>
  <AdminArticleForm v-if="article" :key="id" :article="article" />
</template>
