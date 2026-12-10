<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import DefaultLayout from '~/layouts/default.vue'

const items: NavigationMenuItem[] = [
  { label: '個人資料', icon: 'i-lucide-user', to: '/settings/profile' },
  { label: '帳號', icon: 'i-lucide-at-sign', to: '/settings/account' },
  { label: '安全性', icon: 'i-lucide-shield-check', to: '/settings/security' },
]
</script>

<template>
  <DefaultLayout>
    <UContainer class="py-8 lg:py-12">
      <h1 class="text-highlighted mb-6 text-2xl font-bold lg:mb-8">帳號設定</h1>

      <div class="flex flex-col gap-6 lg:flex-row lg:gap-10">
        <!-- 手機版：上方 tabs -->
        <UNavigationMenu
          :items="items"
          highlight
          class="border-default -mx-4 overflow-x-auto border-b px-4 sm:-mx-6 sm:px-6 lg:hidden"
          :ui="{ list: 'gap-1', link: 'whitespace-nowrap' }"
        />

        <!-- 桌機版：左側選單 -->
        <aside class="hidden w-56 shrink-0 lg:block">
          <UNavigationMenu :items="items" orientation="vertical" class="sticky top-(--ui-header-height) pt-2" />
        </aside>

        <div class="min-w-0 flex-1">
          <slot />
        </div>
      </div>
    </UContainer>
  </DefaultLayout>
</template>
