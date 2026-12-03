<script setup lang="ts">
import { tools } from '~/utils/tools/registry'

useSeoMeta({ title: '工具 | Stavi' })

const keyword = ref('')
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  if (!k) return tools
  return tools.filter((t) => `${t.title} ${t.description} ${t.slug}`.toLowerCase().includes(k))
})
</script>

<template>
  <div class="flex flex-1 justify-center py-8">
    <div class="w-full max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
      <UInput v-model="keyword" icon="i-lucide-search" placeholder="搜尋工具" class="w-full sm:max-w-sm" />

      <div v-if="filtered.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <UPageCard
          v-for="tool in filtered"
          :key="tool.slug"
          :to="`/tools/${tool.slug}`"
          :description="tool.description"
        >
          <template #title>
            <span class="flex items-center gap-2">
              <UIcon :name="tool.icon" class="text-primary size-5 shrink-0" />
              {{ tool.title }}
            </span>
          </template>
        </UPageCard>
      </div>
      <p v-else class="text-muted py-12 text-center">找不到符合的工具</p>
    </div>
  </div>
</template>
