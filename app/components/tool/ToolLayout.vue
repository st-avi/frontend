<script setup lang="ts">
import { getTool } from '~/utils/tools/registry'

// processing：local = 全程在瀏覽器處理；server = 需上傳到後端處理
const props = withDefaults(defineProps<{ slug: string; processing?: 'local' | 'server' }>(), {
  processing: 'local',
})

const tool = computed(() => getTool(props.slug))

useSeoMeta({ title: () => `${tool.value?.title ?? '工具'} | Stavi 工具` })
</script>

<template>
  <div class="flex flex-1 justify-center py-8">
    <div class="w-full max-w-6xl space-y-6 px-4 sm:px-6 lg:px-8">
      <div class="space-y-3">
        <UButton to="/tools" color="neutral" variant="link" size="sm" icon="i-lucide-arrow-left" class="-ml-2.5">
          所有工具
        </UButton>
        <div class="flex items-center gap-3">
          <UIcon v-if="tool" :name="tool.icon" class="text-primary size-8" />
          <h1 class="text-2xl font-bold">{{ tool?.title }}</h1>
        </div>
        <p v-if="tool" class="text-muted">{{ tool.description }}</p>
        <p class="text-muted flex items-center gap-1 text-xs">
          <template v-if="processing === 'local'">
            <UIcon name="i-lucide-shield-check" class="size-4" />
            所有處理皆在瀏覽器內完成，資料不會上傳。
          </template>
          <template v-else>
            <UIcon name="i-lucide-cloud-upload" class="size-4" />
            檔案會上傳至伺服器處理，處理完成後不會保留。
          </template>
        </p>
      </div>

      <slot />
    </div>
  </div>
</template>
