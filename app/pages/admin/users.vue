<script setup lang="ts">
import type { ApiResp } from '~~/types/api/common'
import type { AdminUser, AdminUsers } from '~~/types/api/admin'

definePageMeta({
  layout: 'dashboard',
  middleware: ['admin'],
})

useHead({ title: '使用者管理' })

const { $api } = useNuxtApp()

const {
  data: users,
  status,
  error,
} = await useAsyncData<AdminUser[]>('admin-users', async () => {
  const resp = await $api<ApiResp<AdminUsers>>('/admin/users')
  return resp.data.users
})

const table = useTemplateRef('table')
</script>

<template>
  <UDashboardPanel id="admin-users">
    <template #header>
      <UDashboardNavbar title="使用者管理" />

      <UDashboardToolbar>
        <template #left>
          <UInput
            :model-value="table?.tableApi?.getColumn('email')?.getFilterValue() as string"
            icon="i-lucide-search"
            placeholder="搜尋 Email…"
            @update:model-value="table?.tableApi?.getColumn('email')?.setFilterValue($event)"
          />
        </template>
      </UDashboardToolbar>
    </template>

    <template #body>
      <UAlert v-if="error" color="error" variant="soft" icon="i-lucide-circle-alert" :title="error.message" />
      <UTable v-else ref="table" sticky :data="users ?? []" :loading="status === 'pending'" class="flex-1" />
    </template>
  </UDashboardPanel>
</template>
