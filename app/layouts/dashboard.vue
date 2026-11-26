<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

const route = useRoute()

const items = computed<NavigationMenuItem[][]>(() => [
  [
    {
      label: '文章',
      icon: 'i-lucide-file-text',
      to: '/admin/articles',
      active: route.path.startsWith('/admin/articles'),
    },
    { label: '系列', icon: 'i-lucide-library', to: '/admin/categories' },
    { label: '標籤', icon: 'i-lucide-tags', to: '/admin/tags' },
    { label: '使用者', icon: 'i-lucide-users', to: '/admin/users' },
  ],
  [{ label: '回到前台', icon: 'i-lucide-house', to: '/' }],
])
</script>

<template>
  <UDashboardGroup unit="rem">
    <UDashboardSidebar collapsible resizable :ui="{ footer: 'border-t border-default' }">
      <template #header="{ collapsed }">
        <NuxtLink
          to="/admin/articles"
          class="flex w-full items-center gap-2"
          :class="{ 'justify-center': collapsed }"
          aria-label="後台首頁"
        >
          <img v-if="!collapsed" src="/logo2.webp" class="h-9" alt="Logo" />
          <UIcon v-else name="i-lucide-layout-dashboard" class="size-5" />
        </NuxtLink>
      </template>

      <template #default="{ collapsed }">
        <UNavigationMenu :collapsed="collapsed" :items="items[0]" orientation="vertical" tooltip />
        <UNavigationMenu :collapsed="collapsed" :items="items[1]" orientation="vertical" tooltip class="mt-auto" />
      </template>

      <template #footer="{ collapsed }">
        <div class="flex w-full items-center gap-1" :class="collapsed ? 'flex-col' : 'justify-between'">
          <NavbarUserMenu />
          <div class="flex items-center gap-1" :class="{ 'flex-col': collapsed }">
            <UColorModeButton />
            <UDashboardSidebarCollapse />
          </div>
        </div>
      </template>
    </UDashboardSidebar>

    <slot />
  </UDashboardGroup>
</template>
