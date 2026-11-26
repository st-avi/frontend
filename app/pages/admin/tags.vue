<script setup lang="ts">
definePageMeta({
  layout: 'dashboard',
  middleware: ['admin'],
})

useHead({ title: '標籤管理' })
</script>

<template>
  <AdminTaxonomyManager kind="tag" />
</template>
