<script setup lang="ts">
import type { AuthUser } from '~~/types/api/auth'

definePageMeta({
  layout: 'settings',
  middleware: ['auth'],
})

useHead({ title: '帳號' })

const authUser = useState<AuthUser | null>('auth-user', () => null)

const { data: profile, error: profileError, refresh, status } = await useUserProfile()

const changeEmailOpen = ref(false)
const deleteOpen = ref(false)

const onEmailChanged = (email: string) => {
  if (profile.value) profile.value = { ...profile.value, email }
  if (authUser.value) authUser.value = { ...authUser.value, email }
}
</script>

<template>
  <div class="space-y-6">
    <SettingsPageHeader title="帳號" description="查看登入信箱與註冊時間，或刪除您的帳號。" />

    <UAlert
      v-if="profileError || !profile"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="無法載入帳號資料"
      description="請稍後再試一次"
      :actions="[
        {
          label: '重新載入',
          color: 'error',
          variant: 'outline',
          loading: status === 'pending',
          onClick: () => refresh(),
        },
      ]"
    />

    <template v-else>
      <UPageCard title="登入信箱" description="用來登入與接收通知的電子郵件地址" variant="subtle">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-highlighted flex min-w-0 items-center gap-2 font-medium">
            <UIcon name="i-lucide-mail" class="text-muted size-4 shrink-0" />
            <span class="truncate">{{ profile.email }}</span>
          </p>
          <UButton color="neutral" variant="outline" label="變更信箱" @click="changeEmailOpen = true" />
        </div>
      </UPageCard>

      <UPageCard title="註冊時間" variant="subtle">
        <p class="text-highlighted flex items-center gap-2">
          <UIcon name="i-lucide-calendar" class="text-muted size-4 shrink-0" />
          {{ formatDateTime(profile.created_at) }}
        </p>
      </UPageCard>

      <UPageCard
        title="刪除帳號"
        description="刪除您的帳號與個人資料，此操作無法復原；已發佈的文章不受影響。"
        variant="subtle"
        :ui="{ root: 'ring-error/40', title: 'text-error' }"
      >
        <div>
          <UButton color="error" variant="soft" icon="i-lucide-trash-2" label="刪除帳號" @click="deleteOpen = true" />
        </div>
      </UPageCard>

      <SettingsChangeEmailModal
        v-model:open="changeEmailOpen"
        :current-email="profile.email"
        @changed="onEmailChanged"
      />
      <SettingsDeleteAccountModal v-model:open="deleteOpen" :username="profile.username" />
    </template>
  </div>
</template>
