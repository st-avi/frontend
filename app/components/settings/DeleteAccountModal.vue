<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { AuthUser } from '~~/types/api/auth'
import type { ApiResp } from '~~/types/api/common'

const open = defineModel<boolean>('open', { default: false })

const props = defineProps<{
  username: string
}>()

const { $api } = useNuxtApp()
const toast = useToast()
const handleError = useReauthErrorHandler()
const authUser = useState<AuthUser | null>('auth-user', () => null)
const authFetched = useState<boolean>('auth-user-fetched', () => false)

const schema = computed(() =>
  z.object({
    ...reauthShape,
    confirm: z.string().refine((v) => v === props.username, '輸入的使用者名稱不正確'),
  }),
)

type Schema = z.output<typeof schema.value>

const createState = (): Schema => ({ ...createReauthValue(), confirm: '' })
const state = ref<Schema>(createState())
const isDeleting = ref(false)

const reauth = computed({
  get: () => ({ password: state.value.password, totp: state.value.totp }),
  set: (v: ReauthValue) => {
    state.value = { ...state.value, ...v }
  },
})

const confirmed = computed(() => state.value.confirm === props.username)

const handleSubmit = async (event: FormSubmitEvent<Schema>) => {
  const { password, totp, confirm } = event.data

  isDeleting.value = true
  try {
    await $api<ApiResp>('/user', {
      method: 'DELETE',
      body: { password, totp, confirm },
    })

    // 後端已清除 cookie，前端同步清掉登入狀態與個人資料快取
    authUser.value = null
    authFetched.value = false
    open.value = false

    toast.add({ title: '帳號已刪除', description: '感謝您曾經使用 Stavi', color: 'success' })
    await navigateTo('/', { replace: true })
    // 離開設定頁後再清快取，避免頁面閃過「無法載入」
    clearNuxtData('user-profile')
  } catch (error) {
    // TOTP 不可重複使用
    state.value.totp = ''
    const kind = await handleError(error, '無法刪除帳號')
    if (kind === 'session-expired') open.value = false
  } finally {
    isDeleting.value = false
  }
}

watch(open, (value) => {
  if (value) state.value = createState()
})
</script>

<template>
  <UModal v-model:open="open" title="刪除帳號" :dismissible="!isDeleting" :ui="{ title: 'text-error' }">
    <template #body>
      <UForm :schema="schema" :state="state" class="space-y-4" @submit="handleSubmit">
        <UAlert
          color="error"
          variant="soft"
          icon="i-lucide-triangle-alert"
          title="此操作無法復原"
          :ui="{ description: 'space-y-1' }"
        >
          <template #description>
            <ul class="list-disc space-y-1 ps-4">
              <li>您的帳號與個人資料（使用者名稱、信箱、電話、頭像、Passkey）將被刪除，且無法再登入。</li>
              <li>所有裝置上的登入狀態都會立即失效。</li>
            </ul>
          </template>
        </UAlert>

        <SettingsReauthFields v-model="reauth" :disabled="isDeleting" />

        <UFormField name="confirm" required>
          <template #label>
            請輸入使用者名稱 <span class="text-highlighted font-mono font-semibold">{{ username }}</span> 以確認
          </template>
          <UInput
            v-model="state.confirm"
            autocomplete="off"
            :placeholder="username"
            :disabled="isDeleting"
            class="w-full"
          />
        </UFormField>

        <div class="flex justify-end gap-2 pt-2">
          <UButton color="neutral" variant="ghost" label="取消" :disabled="isDeleting" @click="open = false" />
          <UButton
            type="submit"
            color="error"
            icon="i-lucide-trash-2"
            label="永久刪除帳號"
            :loading="isDeleting"
            :disabled="!confirmed"
          />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
