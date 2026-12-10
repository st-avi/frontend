<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <div class="space-y-1">
    <h2 class="text-highlighted text-xl font-semibold">{{ title }}</h2>
    <p v-if="description" class="text-muted text-sm">{{ description }}</p>
  </div>
</template>
