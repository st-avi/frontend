<script setup lang="ts">
const props = defineProps<{
  remaining: number
}>()

const level = computed<'danger' | 'warning' | null>(() => {
  if (props.remaining <= RECOVERY_CODES_DANGER_THRESHOLD) return 'danger'
  if (props.remaining <= RECOVERY_CODES_WARN_THRESHOLD) return 'warning'
  return null
})

const title = computed(() => {
  if (level.value === 'danger') {
    return props.remaining <= 0
      ? '復原碼已全部用完，請立即重設驗證器'
      : `僅剩 ${props.remaining} 組復原碼，請立即重設驗證器`
  }
  return `剩餘 ${props.remaining} 組復原碼，建議重設驗證器以取得新的復原碼`
})

const description = computed(() => {
  const why = '驗證器遺失時需要用掉 2 組復原碼：登入用 1 組，重設驗證器時重新驗證再用 1 組。'
  if (level.value === 'danger') {
    return `${why}剩不到 2 組時，一旦遺失驗證器就無法重設，帳號將無法復原。請趁驗證器還能使用時重設驗證器，以取得新的復原碼。`
  }
  return `${why}重設驗證器時會一併換發新的復原碼。`
})
</script>

<template>
  <UAlert
    v-if="level"
    :color="level === 'danger' ? 'error' : 'warning'"
    variant="subtle"
    :icon="level === 'danger' ? 'i-lucide-shield-alert' : 'i-lucide-triangle-alert'"
    :title="title"
    :description="description"
  />
</template>
