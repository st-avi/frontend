<script setup lang="ts">
definePageMeta({
  layout: 'dashboard',
  middleware: ['admin'],
})

useHead({ title: '系列管理' })
</script>

<template>
  <AdminTaxonomyManager kind="category" />
</template>
