<script setup lang="ts">
import { useClipboard } from '@vueuse/core'

const props = defineProps<{ text: string }>()

const toast = useToast()
const { copy, copied } = useClipboard({ copiedDuring: 1500 })

const onCopy = async () => {
  await copy(props.text)
  toast.add({ title: '已複製到剪貼簿', color: 'success', icon: 'i-lucide-check' })
}
</script>

<template>
  <UButton
    :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
    color="neutral"
    variant="outline"
    size="sm"
    :disabled="!text"
    @click="onCopy"
  >
    {{ copied ? '已複製' : '複製' }}
  </UButton>
</template>
