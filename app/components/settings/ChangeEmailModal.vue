<script setup lang="ts">
import * as z from 'zod'
import { useCountdown } from '@vueuse/core'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ApiResp } from '~~/types/api/common'
import type { ChangeEmailFinishData } from '~~/types/api/user'

/**
 * 變更登入信箱：
 * 1. 重新驗證（密碼 + TOTP）+ 新信箱 → `begin`，後端寄驗證碼到新信箱
 * 2. 輸入 6 位數驗證碼 → `finish`；可在冷卻後 `resend`
 */
const open = defineModel<boolean>('open', { default: false })

defineProps<{
  currentEmail: string
}>()

const emit = defineEmits<{
  changed: [email: string]
}>()

const { $api } = useNuxtApp()
const toast = useToast()
const handleError = useReauthErrorHandler()
const beginForm = useTemplateRef('beginForm')

const step = ref<1 | 2>(1)

// 步驟 2 狀態（`backToBegin` 也會用到）
// 重寄冷卻：初始值 0 代表未冷卻；start(60) 開始倒數，stop() 歸零
const cooldown = useCountdown(0)
const code = ref<string[]>([])
const codeError = ref('')

// ---- 步驟 1：重新驗證 + 新信箱 ----
const beginSchema = z.object({
  ...reauthShape,
  new_email: z.string().trim().pipe(z.email('請輸入有效的電子郵件地址').max(255, '電子郵件地址過長')),
})

type BeginSchema = z.output<typeof beginSchema>

const createBeginState = (): BeginSchema => ({ ...createReauthValue(), new_email: '' })
const beginState = ref<BeginSchema>(createBeginState())
const isBeginning = ref(false)
// 已寄出驗證碼的新信箱（步驟 2 顯示用）
const pendingEmail = ref('')

const reauth = computed({
  get: () => ({ password: beginState.value.password, totp: beginState.value.totp }),
  set: (v: ReauthValue) => {
    beginState.value = { ...beginState.value, ...v }
  },
})

// 回到步驟 1 並在新信箱欄位顯示錯誤
const backToBegin = async (emailError?: string) => {
  step.value = 1
  code.value = []
  codeError.value = ''
  cooldown.stop()
  if (emailError) {
    await nextTick()
    beginForm.value?.setErrors([{ name: 'new_email', message: emailError }], 'new_email')
  }
}

const handleBegin = async (event: FormSubmitEvent<BeginSchema>) => {
  const { password, totp, new_email } = event.data

  isBeginning.value = true
  try {
    await $api<ApiResp>('/user/email/change/begin', {
      method: 'POST',
      body: { password, totp, new_email },
    })
    pendingEmail.value = new_email
    // 重新驗證已完成，不在記憶體保留密碼
    beginState.value = { ...createReauthValue(), new_email: beginState.value.new_email }
    step.value = 2
    cooldown.start(60)
  } catch (error) {
    // TOTP 不可重複使用，無論成功失敗都要清空
    beginState.value.totp = ''

    const status = getApiErrorStatus(error)
    const message = getApiErrorMessage(error)
    // 409：信箱已被使用；422 且訊息與信箱相關：一次性信箱 / 與目前相同。其餘 422 視為重新驗證失敗
    if (status === 409 || (status === 422 && /信箱|email/i.test(message))) {
      beginForm.value?.setErrors([{ name: 'new_email', message }], 'new_email')
    } else {
      const kind = await handleError(error, '無法變更信箱')
      if (kind === 'session-expired') open.value = false
    }
  } finally {
    isBeginning.value = false
  }
}

// ---- 步驟 2：輸入驗證碼 ----
const isFinishing = ref(false)
const isResending = ref(false)

const resendLabel = computed(() => {
  if (isResending.value) return '寄送中...'
  if (cooldown.remaining.value > 0) return `${cooldown.remaining.value} 秒後可重寄`
  return '重新寄送'
})

const handleResend = async () => {
  isResending.value = true
  try {
    await $api<ApiResp>('/user/email/change/resend', { method: 'POST', body: {} })
    cooldown.start(60)
    toast.add({ title: '驗證碼已重新寄出', color: 'success', icon: 'i-lucide-mail-check' })
  } catch (error) {
    const status = getApiErrorStatus(error)
    const message = getApiErrorMessage(error)
    if (status === 429) {
      toast.add({ title: '寄送過於頻繁', description: message, color: 'warning' })
    } else if (status === 422) {
      // 流程已過期（15 分鐘），需重新驗證
      toast.add({ title: '變更流程已過期', description: '請重新驗證身分並輸入新信箱', color: 'warning' })
      await backToBegin()
    } else {
      const kind = await handleError(error, '寄送失敗')
      if (kind === 'session-expired') open.value = false
    }
  } finally {
    isResending.value = false
  }
}

const handleFinish = async () => {
  if (isFinishing.value) return
  const verify_email_code = code.value.join('')
  if (!/^\d{6}$/.test(verify_email_code)) {
    codeError.value = '請輸入 6 位數驗證碼'
    return
  }

  codeError.value = ''
  isFinishing.value = true
  try {
    const resp = await $api<ApiResp<ChangeEmailFinishData>>('/user/email/change/finish', {
      method: 'POST',
      body: { verify_email_code },
    })
    emit('changed', resp.data.email)
    toast.add({
      title: '登入信箱已變更',
      description: `之後請使用 ${resp.data.email} 登入`,
      color: 'success',
      icon: 'i-lucide-circle-check',
    })
    open.value = false
  } catch (error) {
    const status = getApiErrorStatus(error)
    const message = getApiErrorMessage(error)
    code.value = []

    if (status === 409) {
      // 兩步之間新信箱被其他帳號使用
      await backToBegin(message)
    } else if (status === 422 && message.includes('流程已過期')) {
      toast.add({ title: '變更流程已過期', description: '請重新驗證身分並輸入新信箱', color: 'warning' })
      await backToBegin()
    } else if (status === 422 || status === 429) {
      codeError.value = message || '驗證碼錯誤'
    } else {
      const kind = await handleError(error, '無法變更信箱')
      if (kind === 'session-expired') open.value = false
    }
  } finally {
    isFinishing.value = false
  }
}

// 每次開啟都從頭開始
watch(open, (value) => {
  if (!value) return
  step.value = 1
  beginState.value = createBeginState()
  pendingEmail.value = ''
  code.value = []
  codeError.value = ''
  cooldown.stop()
})
</script>

<template>
  <UModal
    v-model:open="open"
    title="變更登入信箱"
    :description="step === 1 ? '請先驗證身分，並輸入新的電子郵件地址' : `驗證碼已寄至 ${pendingEmail}`"
    :dismissible="!isBeginning && !isFinishing"
  >
    <template #body>
      <UForm
        v-if="step === 1"
        ref="beginForm"
        :schema="beginSchema"
        :state="beginState"
        class="space-y-4"
        @submit="handleBegin"
      >
        <UFormField label="目前的信箱">
          <UInput :model-value="currentEmail" disabled class="w-full" />
        </UFormField>

        <UFormField label="新的電子郵件地址" name="new_email" required>
          <UInput
            v-model="beginState.new_email"
            type="email"
            autocomplete="email"
            placeholder="請輸入新的電子郵件地址"
            class="w-full"
            autofocus
          />
        </UFormField>

        <SettingsReauthFields v-model="reauth" :disabled="isBeginning" />

        <div class="flex justify-end gap-2 pt-2">
          <UButton color="neutral" variant="ghost" label="取消" :disabled="isBeginning" @click="open = false" />
          <UButton type="submit" label="寄送驗證碼" :loading="isBeginning" />
        </div>
      </UForm>

      <div v-else class="space-y-4">
        <p class="text-muted text-sm">請至新信箱收信，輸入信中的 6 位數驗證碼以完成變更。</p>

        <UFormField label="信箱驗證碼" :error="codeError || undefined" required>
          <UPinInput
            v-model="code"
            :length="6"
            otp
            inputmode="numeric"
            :disabled="isFinishing"
            class="flex w-full justify-around"
            autofocus
            @complete="handleFinish"
          />
          <template #hint>
            <UButton
              variant="link"
              color="neutral"
              size="xs"
              class="p-0"
              :loading="isResending"
              :disabled="cooldown.remaining.value > 0"
              @click="handleResend"
            >
              {{ resendLabel }}
            </UButton>
          </template>
        </UFormField>

        <div class="flex justify-between gap-2 pt-2">
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-arrow-left"
            label="上一步"
            :disabled="isFinishing"
            @click="backToBegin()"
          />
          <UButton label="確認變更" :loading="isFinishing" @click="handleFinish" />
        </div>
      </div>
    </template>
  </UModal>
</template>
