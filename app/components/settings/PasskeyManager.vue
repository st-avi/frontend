<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ApiResp } from '~~/types/api/common'
import type { Passkey, PasskeyListData, PasskeyUpdateData } from '~~/types/api/user'

/** Passkey 管理：列表、新增、重新命名、刪除 */
const { $api } = useNuxtApp()
const toast = useToast()
const handleError = useReauthErrorHandler()

const {
  data: passkeys,
  status,
  error: loadError,
  refresh,
} = useAsyncData<Passkey[]>(
  'user-passkeys',
  async () => {
    const resp = await $api<ApiResp<PasskeyListData>>('/passkey')
    return resp.data.passkeys ?? []
  },
  { lazy: true, server: false },
)

// 是否支援 WebAuthn 只能在 client 端判斷
const supported = ref(true)
onMounted(() => {
  supported.value = isPasskeyRegistrationSupported()
})

const reachedLimit = computed(() => (passkeys.value?.length ?? 0) >= PASSKEY_MAX_PER_USER)

// 失敗時：401 導向登入，其餘顯示後端訊息
const onRequestError = async (error: unknown, title: string) => {
  if (getApiErrorStatus(error) === 404) {
    toast.add({ title, description: '找不到這個通行密鑰，可能已被刪除', color: 'warning' })
    await refresh()
    return
  }
  await handleError(error, title)
}

// ---- 新增 ----
const addOpen = ref(false)

// ---- 重新命名 ----
const renameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, '請輸入名稱')
    .max(PASSKEY_NAME_MAX_LENGTH, `名稱最多 ${PASSKEY_NAME_MAX_LENGTH} 個字元`),
})
type RenameSchema = z.output<typeof renameSchema>

const renameTarget = ref<Passkey | null>(null)
const renameState = ref<RenameSchema>({ name: '' })
const isRenaming = ref(false)
const renameOpen = computed({
  get: () => !!renameTarget.value,
  set: (value) => {
    if (!value && !isRenaming.value) renameTarget.value = null
  },
})

const openRename = (passkey: Passkey) => {
  renameState.value = { name: passkey.name }
  renameTarget.value = passkey
}

const handleRename = async (event: FormSubmitEvent<RenameSchema>) => {
  const target = renameTarget.value
  if (!target) return

  isRenaming.value = true
  try {
    const resp = await $api<ApiResp<PasskeyUpdateData>>(`/passkey/${target.id}`, {
      method: 'PATCH',
      body: { name: event.data.name },
    })
    passkeys.value = (passkeys.value ?? []).map((p) => (p.id === target.id ? { ...p, name: resp.data.name } : p))
    toast.add({ title: '名稱已更新', color: 'success', icon: 'i-lucide-circle-check' })
    renameTarget.value = null
  } catch (error) {
    await onRequestError(error, '無法重新命名')
    if (getApiErrorStatus(error) !== 422) renameTarget.value = null
  } finally {
    isRenaming.value = false
  }
}

// ---- 刪除 ----
const deleteTarget = ref<Passkey | null>(null)
const isDeleting = ref(false)
const deleteOpen = computed({
  get: () => !!deleteTarget.value,
  set: (value) => {
    if (!value && !isDeleting.value) deleteTarget.value = null
  },
})

const handleDelete = async () => {
  const target = deleteTarget.value
  if (!target) return

  isDeleting.value = true
  try {
    await $api<ApiResp>(`/passkey/${target.id}`, { method: 'DELETE' })
    passkeys.value = (passkeys.value ?? []).filter((p) => p.id !== target.id)
    toast.add({ title: '通行密鑰已刪除', color: 'success', icon: 'i-lucide-circle-check' })
  } catch (error) {
    await onRequestError(error, '無法刪除通行密鑰')
  } finally {
    isDeleting.value = false
    deleteTarget.value = null
  }
}
</script>

<template>
  <div class="space-y-4">
    <UAlert
      v-if="!supported"
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      title="此瀏覽器不支援新增通行密鑰"
      description="請改用最新版本的 Chrome、Safari、Edge 或 Firefox。已建立的通行密鑰仍可在此管理。"
    />

    <UAlert
      v-if="loadError"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="無法載入通行密鑰"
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

    <div v-else-if="status === 'pending' && !passkeys" class="space-y-2">
      <USkeleton class="h-14 w-full" />
      <USkeleton class="h-14 w-full" />
    </div>

    <p v-else-if="!passkeys?.length" class="text-muted text-sm">尚未建立任何通行密鑰。</p>

    <ul v-else class="divide-default border-default divide-y rounded-md border">
      <li v-for="passkey in passkeys" :key="passkey.id" class="flex items-center gap-3 p-3">
        <UIcon
          :name="passkey.synced ? 'i-lucide-cloud' : 'i-lucide-key-round'"
          class="text-muted size-5 shrink-0"
          :aria-label="passkey.synced ? '已同步的通行密鑰' : '僅存於此驗證器的通行密鑰'"
        />
        <div class="min-w-0 flex-1 space-y-0.5">
          <p class="text-highlighted flex items-center gap-2 font-medium">
            <span class="truncate">{{ passkey.name }}</span>
            <UBadge v-if="passkey.synced" color="neutral" variant="subtle" size="sm" label="已同步" />
          </p>
          <p class="text-muted text-xs">
            建立於 {{ formatDateTime(passkey.created_at) }} · 最後使用
            {{ passkey.last_used_at ? formatDateTime(passkey.last_used_at) : '尚未使用' }}
            <template v-if="passkey.transports?.length"> · {{ formatPasskeyTransports(passkey.transports) }}</template>
          </p>
        </div>
        <div class="flex shrink-0 gap-1">
          <UButton
            color="neutral"
            variant="ghost"
            size="sm"
            icon="i-lucide-pencil"
            :aria-label="`重新命名 ${passkey.name}`"
            @click="openRename(passkey)"
          />
          <UButton
            color="error"
            variant="ghost"
            size="sm"
            icon="i-lucide-trash-2"
            :aria-label="`刪除 ${passkey.name}`"
            @click="deleteTarget = passkey"
          />
        </div>
      </li>
    </ul>

    <div class="flex flex-wrap items-center gap-3">
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-plus"
        label="新增通行密鑰"
        :disabled="!supported || reachedLimit || !!loadError"
        @click="addOpen = true"
      />
      <span v-if="reachedLimit" class="text-muted text-sm">已達上限 {{ PASSKEY_MAX_PER_USER }} 個</span>
    </div>

    <SettingsAddPasskeyModal v-model:open="addOpen" @added="refresh()" />

    <UModal v-model:open="renameOpen" title="重新命名通行密鑰" :dismissible="!isRenaming">
      <template #body>
        <UForm :schema="renameSchema" :state="renameState" class="space-y-4" @submit="handleRename">
          <UFormField label="名稱" name="name" required>
            <UInput
              v-model="renameState.name"
              autocomplete="off"
              :maxlength="PASSKEY_NAME_MAX_LENGTH"
              :disabled="isRenaming"
              class="w-full"
              autofocus
            />
          </UFormField>
          <div class="flex justify-end gap-2 pt-2">
            <UButton color="neutral" variant="ghost" label="取消" :disabled="isRenaming" @click="renameOpen = false" />
            <UButton type="submit" label="儲存" :loading="isRenaming" />
          </div>
        </UForm>
      </template>
    </UModal>

    <UModal v-model:open="deleteOpen" title="刪除通行密鑰" :dismissible="!isDeleting" :ui="{ title: 'text-error' }">
      <template #body>
        <div class="space-y-4">
          <p class="text-sm">
            確定要刪除 <span class="text-highlighted font-semibold">{{ deleteTarget?.name }}</span> 嗎？
            刪除後將無法再使用這個通行密鑰登入，仍可使用密碼 + 驗證器登入。
          </p>
          <p class="text-muted text-sm">裝置或密碼管理員中的通行密鑰不會自動移除，可自行刪除。</p>
          <div class="flex justify-end gap-2 pt-2">
            <UButton color="neutral" variant="ghost" label="取消" :disabled="isDeleting" @click="deleteOpen = false" />
            <UButton color="error" icon="i-lucide-trash-2" label="刪除" :loading="isDeleting" @click="handleDelete" />
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
