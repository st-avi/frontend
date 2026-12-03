<script setup lang="ts">
import { useElementBounding, useWindowScroll, useWindowSize } from '@vueuse/core'

const { threshold = 400 } = defineProps<{ threshold?: number }>()

const { y } = useWindowScroll({ behavior: 'smooth' })
const { height: windowHeight } = useWindowSize()

const footer = shallowRef<HTMLElement | null>(null)
const { top: footerTop } = useElementBounding(footer)
onMounted(() => (footer.value = document.querySelector('footer')))

const visible = computed(() => y.value > threshold)
// footer 進入畫面時，按鈕往上推的距離，避免蓋住 footer
const lift = computed(() => (footer.value ? Math.max(0, windowHeight.value - footerTop.value) : 0))
</script>

<template>
  <Transition
    enter-active-class="transition duration-200"
    enter-from-class="translate-y-2 opacity-0"
    leave-active-class="transition duration-200"
    leave-to-class="translate-y-2 opacity-0"
  >
    <UButton
      v-if="visible"
      icon="i-lucide-arrow-up"
      color="primary"
      size="lg"
      class="fixed right-4 bottom-4 z-50 rounded-full shadow-lg sm:right-6 sm:bottom-6"
      :style="{ transform: `translateY(${-lift}px)` }"
      aria-label="回到頂端"
      @click="y = 0"
    />
  </Transition>
</template>
