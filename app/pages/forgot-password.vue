<script setup lang="ts">
import * as z from 'zod'
import { useCountdown } from '@vueuse/core'
import type { AuthFormField, FormSubmitEvent } from '@nuxt/ui'
import type { ApiResp } from '~~/types/api/common'

definePageMeta({
  layout: 'minimal',
  middleware: ['guest'],
})

useSeoMeta({ title: '忘記密碼' })

const config = useRuntimeConfig()
const toast = useToast()
const route = useRoute()

const SEND_CODE_HINT = '若此信箱已註冊，將會收到驗證碼'
const CONTACT_EMAIL = 'support@stavi.tw'

const step = ref<'email' | 'reset' | 'done'>('email')
/** 已寄送驗證碼的信箱，reset 步驟一律使用此值 */
const email = ref('')

const resetForm = useTemplateRef('resetForm')

const emailSchema = z.object({
  email: z.email('請輸入有效的電子郵件地址').max(255, '電子郵件地址過長'),
})

const resetSchema = z
  .object({
    otp: z
      .array(z.string().regex(/^\d$/, '每一格都必須是數字'), { error: '請輸入 6 位數驗證碼' })
      .length(6, '驗證碼為 6 位數字'),
    new_password: passwordSchema,
    new_password_confirm: z.string(),
  })
  .refine((data) => data.new_password === data.new_password_confirm, {
    path: ['new_password_confirm'],
    message: '兩次輸入的密碼不一致',
  })

type EmailSchema = z.output<typeof emailSchema>
type ResetSchema = z.output<typeof resetSchema>

const prefillEmail = typeof route.query.email === 'string' ? route.query.email : undefined

const emailFields: AuthFormField[] = [
  {
    name: 'email',
    type: 'email',
    label: '電子郵件地址',
    placeholder: '請輸入註冊時使用的電子郵件地址',
    autocomplete: 'username',
    defaultValue: prefillEmail,
  },
]

const resetFields: AuthFormField[] = [
  { name: 'otp', type: 'otp', label: 'Email 驗證碼', length: 6, autofocus: true },
  {
    name: 'new_password',
    type: 'password',
    label: '新密碼',
    placeholder: '請輸入新密碼',
    autocomplete: 'new-password',
    help: PASSWORD_RULE_HINT,
  },
  {
    name: 'new_password_confirm',
    type: 'password',
    label: '確認新密碼',
    placeholder: '請再次輸入新密碼',
    autocomplete: 'new-password',
  },
]

// ---- 寄送驗證碼 ----
const { remaining: cooldown, start: startCountdown } = useCountdown(0)
const isSending = ref(false)

const resendLabel = computed(() => {
  if (isSending.value) return '寄送中...'
  if (cooldown.value > 0) return `${cooldown.value} 秒後可重新寄送`
  return '重新寄送'
})

const resetError = ref('')
const codeInvalidated = ref(false)

const clearOtp = () => {
  if (resetForm.value) resetForm.value.state.otp = []
}

type SendResult = 'sent' | 'limited' | 'failed'

const sendCode = async (target: string): Promise<SendResult> => {
  if (isSending.value) return 'failed'
  isSending.value = true
  try {
    await $fetch<ApiResp>('/password/forgot/send-code', {
      baseURL: config.public.apiBase,
      method: 'POST',
      credentials: 'include',
      body: { email: target },
    })
    startCountdown(60)
    toast.add({
      title: '驗證碼已寄出',
      description: `${SEND_CODE_HINT}，10 分鐘內有效`,
      color: 'success',
      icon: 'i-lucide-mail-check',
    })
    return 'sent'
  } catch (error) {
    const status = getApiErrorStatus(error)
    if (status === 429) {
      toast.add({
        title: '寄送過於頻繁',
        description: getApiErrorMessage(error, '驗證碼寄送過於頻繁，請稍後再試'),
        color: 'error',
        duration: 10000,
      })
      return 'limited'
    } else if (status === 422) {
      toast.add({
        title: '寄送失敗',
        description: getApiErrorMessage(error, '輸入的資料格式有誤'),
        color: 'error',
      })
    } else {
      toast.add({ title: '系統忙碌中', description: '目前無法寄送驗證碼，請稍後再試', color: 'warning' })
    }
    return 'failed'
  } finally {
    isSending.value = false
  }
}

const handleEmailSubmit = async (payload: FormSubmitEvent<EmailSchema>) => {
  const target = payload.data.email
  // 冷卻中仍進入下一步：使用者可能已持有先前寄出、尚未過期的驗證碼
  if ((await sendCode(target)) === 'failed') return
  email.value = target
  resetError.value = ''
  codeInvalidated.value = false
  step.value = 'reset'
}

const resendCode = async () => {
  if (cooldown.value > 0 || !email.value) return
  if ((await sendCode(email.value)) !== 'sent') return
  resetError.value = ''
  codeInvalidated.value = false
  clearOtp()
}

const changeEmail = () => {
  resetError.value = ''
  codeInvalidated.value = false
  step.value = 'email'
}

// ---- 重設密碼 ----
const isSubmitting = ref(false)
const isCodeInvalidatedMessage = (message: string) => message.includes('過期') || message.includes('次數過多')

const handleResetSubmit = async (payload: FormSubmitEvent<ResetSchema>) => {
  if (!email.value) {
    changeEmail()
    return
  }

  const { otp, new_password } = payload.data
  isSubmitting.value = true
  resetError.value = ''
  try {
    const resp = await $fetch<ApiResp>('/password/forgot/reset', {
      baseURL: config.public.apiBase,
      method: 'POST',
      credentials: 'include',
      body: { email: email.value, verify_email_code: otp.join(''), new_password },
    })
    if (resp.code === 0 && resp.message === 'OK') {
      step.value = 'done'
    } else {
      toast.add({ title: '重設失敗', description: '請稍後再試', color: 'error' })
    }
  } catch (error) {
    const status = getApiErrorStatus(error)
    if (status === 422) {
      const message = getApiErrorMessage(error, '輸入的資料格式有誤')
      resetError.value = message
      codeInvalidated.value = isCodeInvalidatedMessage(message)
      if (message.includes('驗證碼')) clearOtp()
    } else if (status === 429) {
      toast.add({
        title: '重設失敗',
        description: getApiErrorMessage(error, '嘗試次數過多，請稍後再試'),
        color: 'error',
        duration: 10000,
      })
    } else {
      toast.add({ title: '系統忙碌中', description: '目前無法重設密碼，請稍後再試', color: 'warning' })
    }
  } finally {
    isSubmitting.value = false
  }
}

const goLogin = () => navigateTo('/login', { replace: true })
</script>

<template>
  <UPageCard class="w-full max-w-md">
    <div class="flex w-full justify-center">
      <img src="/logo2.webp" class="h-20" alt="Logo" aria-label="Logo" />
    </div>

    <UAuthForm
      v-show="step === 'email'"
      :schema="emailSchema"
      title="忘記密碼"
      description="輸入註冊時使用的電子郵件地址，我們會寄送驗證碼協助你重設密碼"
      :fields="emailFields"
      :submit="{ label: isSending ? '寄送中...' : '寄送驗證碼', block: true, loading: isSending }"
      @submit="handleEmailSubmit"
    >
      <template #footer>
        想起密碼了？
        <ULink to="/login" class="text-primary font-medium">返回登入</ULink>
      </template>
    </UAuthForm>

    <UAuthForm
      v-if="step === 'reset'"
      ref="resetForm"
      :schema="resetSchema"
      title="重設密碼"
      :fields="resetFields"
      :submit="{ label: isSubmitting ? '處理中...' : '重設密碼', block: true, loading: isSubmitting }"
      :ui="{
        otp: 'w-full flex justify-around',
      }"
      @submit="handleResetSubmit"
    >
      <template #description>
        {{ SEND_CODE_HINT }}：<span class="text-highlighted font-medium break-all">{{ email }}</span>
      </template>

      <template #validation>
        <div class="space-y-3">
          <UAlert
            v-if="resetError"
            color="error"
            variant="subtle"
            icon="i-lucide-circle-alert"
            :title="resetError"
            :description="codeInvalidated ? '請重新寄送驗證碼後再試一次' : undefined"
          />
          <div class="flex items-center justify-between text-sm">
            <ULink
              as="button"
              type="button"
              class="text-primary font-medium disabled:cursor-not-allowed disabled:opacity-60"
              :disabled="cooldown > 0 || isSending"
              @click="resendCode"
            >
              {{ resendLabel }}
            </ULink>
            <ULink as="button" type="button" class="text-primary font-medium" @click="changeEmail">更換信箱</ULink>
          </div>
        </div>
      </template>
    </UAuthForm>

    <div v-if="step === 'done'" class="space-y-5">
      <div class="space-y-1 text-center">
        <UIcon name="i-lucide-circle-check" class="text-success size-10" />
        <h2 class="text-highlighted text-xl font-semibold">密碼已重設</h2>
        <p class="text-muted text-sm">所有裝置已登出，請使用新密碼與驗證器登入</p>
      </div>
      <UButton block label="前往登入" @click="goLogin" />
    </div>

    <p class="text-muted text-center text-xs">
      無法使用驗證器也沒有復原碼？重設密碼後仍無法登入，請透過
      <ULink :to="`mailto:${CONTACT_EMAIL}`" class="text-primary underline">{{ CONTACT_EMAIL }}</ULink>
      與我們聯繫
    </p>
  </UPageCard>
</template>
