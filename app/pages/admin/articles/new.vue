<script setup lang="ts">
definePageMeta({
  layout: 'dashboard',
  middleware: ['admin'],
})

useHead({ title: '新增文章' })
</script>

<template>
  <AdminArticleForm />
</template>
