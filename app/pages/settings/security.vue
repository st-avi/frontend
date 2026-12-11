<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ApiResp } from '~~/types/api/common'
import type { AuthUser } from '~~/types/api/auth'

definePageMeta({
  layout: 'settings',
  middleware: ['auth'],
})

useHead({ title: '安全性' })

const { $api } = useNuxtApp()
const toast = useToast()
const handleError = useReauthErrorHandler()
const appConfig = useAppConfig()
const form = useTemplateRef('form')
const authUser = useState<AuthUser | null>('auth-user', () => null)

const route = useRoute()
const router = useRouter()

// ---- 重新設定驗證器 ----
const resetTotpOpen = ref(false)

// 從登入頁「驗證器遺失了？立即重設」帶 `?reset=totp` 進來時直接開啟，並清掉 query 避免重新整理又開啟
const openResetFromQuery = async () => {
  if (route.query[RESET_TOTP_QUERY.key] !== RESET_TOTP_QUERY.value) return
  resetTotpOpen.value = true
  const { [RESET_TOTP_QUERY.key]: _, ...query } = route.query
  await router.replace({ query })
}

onMounted(openResetFromQuery)
watch(() => route.query[RESET_TOTP_QUERY.key], openResetFromQuery)

const recoveryCodesRemaining = computed(() => {
  const n = authUser.value?.recovery_codes_remaining
  return typeof n === 'number' ? n : null
})

const schema = z
  .object({
    ...reauthShape,
    new_password: passwordSchema,
    new_password_confirm: z.string(),
  })
  .refine((data) => data.new_password === data.new_password_confirm, {
    path: ['new_password_confirm'],
    message: '兩次輸入的密碼不一致',
  })
  .refine((data) => data.new_password !== data.password, {
    path: ['new_password'],
    message: '新密碼不可與目前的密碼相同',
  })

type Schema = z.output<typeof schema>

const createState = (): Schema => ({ ...createReauthValue(), new_password: '', new_password_confirm: '' })
const state = ref<Schema>(createState())
const showNewPassword = ref(false)
const isSubmitting = ref(false)

const reauth = computed({
  get: () => ({ password: state.value.password, totp: state.value.totp }),
  set: (v: ReauthValue) => {
    state.value = { ...state.value, ...v }
  },
})

const handleSubmit = async (event: FormSubmitEvent<Schema>) => {
  const { password, totp, new_password } = event.data

  isSubmitting.value = true
  try {
    await $api<ApiResp>('/user/password', {
      method: 'PUT',
      body: { password, totp, new_password },
    })
    state.value = createState()
    showNewPassword.value = false
    form.value?.clear()
    toast.add({
      title: '密碼已變更',
      description: '其他裝置已登出，目前裝置仍保持登入。',
      color: 'success',
      icon: 'i-lucide-circle-check',
      duration: 8000,
    })
  } catch (error) {
    state.value.totp = ''

    const status = getApiErrorStatus(error)
    const message = getApiErrorMessage(error)
    if (status === 422 && message.includes('新密碼')) {
      form.value?.setErrors([{ name: 'new_password', message }], 'new_password')
    } else {
      await handleError(error, '無法變更密碼')
    }
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <SettingsPageHeader title="安全性" description="管理密碼與兩步驟驗證等登入方式。" />

    <UPageCard title="修改密碼" description="變更密碼後，其他裝置上的登入狀態將會失效" variant="subtle">
      <UForm ref="form" :schema="schema" :state="state" class="space-y-4" @submit="handleSubmit">
        <SettingsReauthFields v-model="reauth" :disabled="isSubmitting" />

        <USeparator />

        <UFormField label="新密碼" name="new_password" required :help="PASSWORD_RULE_HINT">
          <UInput
            v-model="state.new_password"
            :type="showNewPassword ? 'text' : 'password'"
            autocomplete="new-password"
            placeholder="請輸入新密碼"
            :disabled="isSubmitting"
            class="w-full"
            :ui="{ trailing: 'pe-1' }"
          >
            <template #trailing>
              <UButton
                color="neutral"
                variant="link"
                size="sm"
                :icon="showNewPassword ? appConfig.ui.icons.eyeOff : appConfig.ui.icons.eye"
                :aria-label="showNewPassword ? '隱藏密碼' : '顯示密碼'"
                :aria-pressed="showNewPassword"
                @click="showNewPassword = !showNewPassword"
              />
            </template>
          </UInput>
        </UFormField>

        <UFormField label="確認新密碼" name="new_password_confirm" required>
          <UInput
            v-model="state.new_password_confirm"
            :type="showNewPassword ? 'text' : 'password'"
            autocomplete="new-password"
            placeholder="請再次輸入新密碼"
            :disabled="isSubmitting"
            class="w-full"
          />
        </UFormField>

        <div class="flex justify-end">
          <UButton type="submit" label="更新密碼" :loading="isSubmitting" />
        </div>
      </UForm>
    </UPageCard>

    <UAlert
      color="warning"
      variant="soft"
      icon="i-lucide-triangle-alert"
      title="請妥善保管驗證器與復原碼"
      description="登入需要驗證器 App 的 6 位數。若驗證器與復原碼都遺失，將無法登入，帳號也無法復原。"
    />

    <UPageCard
      title="驗證器與復原碼"
      description="兩步驟驗證所使用的驗證器 App；遺失驗證器時，可用一次性的復原碼代替。重新設定驗證器時會一併換發新的復原碼"
      variant="subtle"
    >
      <div class="space-y-4">
        <p v-if="recoveryCodesRemaining !== null" class="text-highlighted flex items-center gap-2">
          <UIcon name="i-lucide-key-round" class="text-muted size-4 shrink-0" />
          剩餘復原碼：<span class="font-semibold">{{ recoveryCodesRemaining }}</span> 組
        </p>
        <RecoveryCodesAlert v-if="recoveryCodesRemaining !== null" :remaining="recoveryCodesRemaining" />
        <div>
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-refresh-cw"
            label="重新設定驗證器"
            @click="resetTotpOpen = true"
          />
        </div>
      </div>
    </UPageCard>

    <UPageCard title="通行密鑰" description="使用裝置的生物辨識或安全金鑰登入" variant="subtle">
      <SettingsPasskeyManager />
    </UPageCard>

    <SettingsResetTotpModal v-model:open="resetTotpOpen" />
  </div>
</template>
