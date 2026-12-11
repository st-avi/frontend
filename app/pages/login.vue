<script setup lang="ts">
import * as z from 'zod'
import { hasProtocol } from 'ufo'
import type { AuthFormField, FormSubmitEvent } from '@nuxt/ui'
import type { ApiResp } from '~~/types/api/common'
import type { LoginData } from '~~/types/api/auth'

definePageMeta({
  layout: 'minimal',
  middleware: ['guest'],
})

const config = useRuntimeConfig()
const toast = useToast()
const route = useRoute()

const isRootRelativePath = (path: string) => path.startsWith('/')
const isSameOrigin = (path: string) => !hasProtocol(path, { acceptRelative: true })
const isSafeRedirectPath = (path: string) => isRootRelativePath(path) && isSameOrigin(path)

const getRedirectTarget = () => {
  const redirect = route.query.redirect
  return typeof redirect === 'string' && isSafeRedirectPath(redirect) ? redirect : '/'
}

const step = ref<'credentials' | 'totp' | 'notice'>('credentials')
/** 使用驗證器（TOTP）或復原碼；兩種模式各自一個表單，切換時另一個表單會被卸載而清空 */
const secondFactor = ref<'totp' | 'recovery'>('totp')
const credentials = ref<{ email: string; password: string } | null>(null)
/** 登入成功後的提示資料（用復原碼登入或剩餘復原碼不足時才會顯示中間畫面） */
const loginResult = ref<LoginData | null>(null)

const credentialsSchema = z.object({
  email: z.email('請輸入有效的電子郵件地址'),
  password: z.string().min(1, '請輸入密碼').min(12, '密碼至少需要 12 個字元'),
})
const totpSchema = z.object({
  otp: z
    .array(z.string().regex(/^\d$/, '每一格都必須是數字'), { error: '請輸入 6 位數驗證碼' })
    .length(6, 'TOTP 必須是 6 位數字'),
})

const recoverySchema = z.object({
  recovery_code: z.string().trim().min(1, '請輸入復原碼').regex(RECOVERY_CODE_PATTERN, '復原碼格式為 xxxx-xxxx'),
})

type CredentialsSchema = z.output<typeof credentialsSchema>
type TotpSchema = z.output<typeof totpSchema>
type RecoverySchema = z.output<typeof recoverySchema>

const credentialsFields: AuthFormField[] = [
  { name: 'email', type: 'email', label: '電子郵件地址', placeholder: '請輸入您的電子郵件地址' },
  { name: 'password', type: 'password', label: '密碼', placeholder: '請輸入您的密碼' },
]
const totpFields: AuthFormField[] = [
  { name: 'otp', type: 'otp', label: '驗證器 App 顯示的 6 位數', length: 6, autofocus: true },
]
const recoveryFields: AuthFormField[] = [
  {
    name: 'recovery_code',
    type: 'text',
    label: '復原碼',
    placeholder: 'xxxx-xxxx',
    description: '註冊時保存的 10 組復原碼之一，每組只能使用一次',
    autocomplete: 'off',
    autofocus: true,
  },
]

const handleCredentialsSubmit = (payload: FormSubmitEvent<CredentialsSchema>) => {
  credentials.value = { ...payload.data }
  step.value = 'totp'
}

const backToCredentials = () => {
  step.value = 'credentials'
}

const switchSecondFactor = (mode: 'totp' | 'recovery') => {
  secondFactor.value = mode
}

const isSubmitting = ref(false)

const submitLogin = async (factor: { totp: string } | { recovery_code: string }) => {
  if (!credentials.value) {
    backToCredentials()
    return
  }

  const { email, password } = credentials.value
  isSubmitting.value = true
  let result: LoginData | null = null

  try {
    const resp = await $fetch<ApiResp<LoginData>>('/login', {
      baseURL: config.public.apiBase,
      method: 'POST',
      credentials: 'include',
      body: { email, password, ...factor },
    })
    if (resp.code === 0 && resp.message === 'OK') {
      const fetched = useState<boolean>('auth-user-fetched', () => false)
      fetched.value = false
      await useAuthUser()
      result = resp.data
    } else {
      toast.add({
        title: '登入失敗',
        description: '請稍後再試',
        color: 'error',
      })
    }
  } catch (error) {
    const status = getApiErrorStatus(error)
    if (status === 401) {
      backToCredentials()
      toast.add({
        title: '登入失敗',
        description: '電子郵件地址 / 密碼 / TOTP 錯誤',
        color: 'error',
      })
    } else if (status === 429) {
      toast.add({
        title: '登入失敗',
        description: '登入失敗次數過多，請稍後再試',
        color: 'error',
        duration: 10000,
      })
    } else if (status === 422) {
      toast.add({
        title: '登入失敗',
        description: getApiErrorMessage(error, '輸入的資料格式有誤'),
        color: 'error',
      })
    } else {
      toast.add({
        title: '系統忙碌中',
        description: '目前無法登入，請稍後再試',
        color: 'warning',
      })
    }
  } finally {
    isSubmitting.value = false
  }

  if (!result) return
  credentials.value = null

  const remaining = result.recovery_codes_remaining
  const needsNotice =
    result.used_recovery_code || (typeof remaining === 'number' && remaining <= RECOVERY_CODES_WARN_THRESHOLD)
  if (needsNotice) {
    // 停在中間畫面，讓使用者確實看到剩餘復原碼與提醒，按下按鈕後才跳轉
    loginResult.value = result
    step.value = 'notice'
    return
  }
  await navigateTo(getRedirectTarget(), { replace: true })
}

const handleTotpSubmit = (payload: FormSubmitEvent<TotpSchema>) => submitLogin({ totp: payload.data.otp.join('') })

const handleRecoverySubmit = (payload: FormSubmitEvent<RecoverySchema>) =>
  submitLogin({ recovery_code: payload.data.recovery_code })

const continueAfterLogin = () => navigateTo(getRedirectTarget(), { replace: true })
const goResetAuthenticator = () => navigateTo('/settings/security', { replace: true })
</script>

<template>
  <UPageCard class="w-full max-w-md">
    <div class="flex w-full justify-center">
      <img src="/logo2.webp" class="h-20" alt="Logo" aria-label="Logo" />
    </div>
    <UAuthForm
      v-show="step === 'credentials'"
      :schema="credentialsSchema"
      title="登入"
      :fields="credentialsFields"
      :submit="{ label: '下一步', block: true }"
      @submit="handleCredentialsSubmit"
    >
      <template #footer>
        還沒有帳號？
        <ULink to="/signup" class="text-primary font-medium">註冊</ULink>
      </template>
    </UAuthForm>

    <UAuthForm
      v-if="step === 'totp' && secondFactor === 'totp'"
      :schema="totpSchema"
      title="兩步驟驗證 TOTP"
      :fields="totpFields"
      :submit="{ label: isSubmitting ? '登入中...' : '登入', block: true, loading: isSubmitting }"
      :ui="{
        otp: 'w-full flex justify-around',
      }"
      @submit="handleTotpSubmit"
    >
      <template #validation>
        <p class="text-sm">
          <ULink as="button" type="button" class="text-primary font-medium" @click="switchSecondFactor('recovery')">
            無法使用驗證器？
          </ULink>
        </p>
      </template>
      <template #footer>
        <ULink as="button" class="text-primary font-medium" @click="backToCredentials">返回上一步</ULink>
      </template>
    </UAuthForm>

    <UAuthForm
      v-if="step === 'totp' && secondFactor === 'recovery'"
      :schema="recoverySchema"
      title="使用復原碼登入"
      description="輸入一組尚未使用過的復原碼代替驗證器 App 的 6 位數"
      :fields="recoveryFields"
      :submit="{ label: isSubmitting ? '登入中...' : '登入', block: true, loading: isSubmitting }"
      @submit="handleRecoverySubmit"
    >
      <template #validation>
        <p class="text-sm">
          <ULink as="button" type="button" class="text-primary font-medium" @click="switchSecondFactor('totp')">
            改用驗證器
          </ULink>
        </p>
      </template>
      <template #footer>
        <ULink as="button" class="text-primary font-medium" @click="backToCredentials">返回上一步</ULink>
      </template>
    </UAuthForm>

    <div v-if="step === 'notice' && loginResult" class="space-y-5">
      <div class="space-y-1 text-center">
        <h2 class="text-highlighted text-xl font-semibold">登入成功</h2>
        <p class="text-muted text-sm">剩餘 {{ loginResult.recovery_codes_remaining }} 組復原碼</p>
      </div>

      <UAlert
        v-if="loginResult.used_recovery_code"
        color="info"
        variant="subtle"
        icon="i-lucide-key-round"
        title="您已使用復原碼登入"
        :description="`這組復原碼已失效，剩餘 ${loginResult.recovery_codes_remaining} 組。若驗證器已遺失，請立即重設驗證器，重設時會一併換發新的復原碼。`"
      />

      <RecoveryCodesAlert :remaining="loginResult.recovery_codes_remaining" />

      <div class="space-y-2">
        <UButton block label="繼續" @click="continueAfterLogin" />
        <UButton
          block
          color="neutral"
          variant="outline"
          icon="i-lucide-refresh-cw"
          :label="loginResult.used_recovery_code ? '驗證器遺失了？立即重設' : '前往重設驗證器'"
          @click="goResetAuthenticator"
        />
      </div>
    </div>
  </UPageCard>
</template>
