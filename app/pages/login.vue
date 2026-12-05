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

const step = ref<'credentials' | 'totp'>('credentials')
const credentials = ref<{ email: string; password: string } | null>(null)

const credentialsSchema = z.object({
  email: z.email('請輸入有效的電子郵件地址'),
  password: z.string().min(1, '請輸入密碼').min(12, '密碼至少需要 12 個字元'),
})
const totpSchema = z.object({
  otp: z
    .array(z.string().regex(/^\d$/, '每一格都必須是數字'), { error: '請輸入 6 位數驗證碼' })
    .length(6, 'TOTP 必須是 6 位數字'),
})

type CredentialsSchema = z.output<typeof credentialsSchema>
type TotpSchema = z.output<typeof totpSchema>

const credentialsFields: AuthFormField[] = [
  { name: 'email', type: 'email', label: '電子郵件地址', placeholder: '請輸入您的電子郵件地址' },
  { name: 'password', type: 'password', label: '密碼', placeholder: '請輸入您的密碼' },
]
const totpFields: AuthFormField[] = [
  { name: 'otp', type: 'otp', label: '驗證器 App 顯示的 6 位數', length: 6, autofocus: true },
]

const handleCredentialsSubmit = (payload: FormSubmitEvent<CredentialsSchema>) => {
  credentials.value = { ...payload.data }
  step.value = 'totp'
}

const backToCredentials = () => {
  step.value = 'credentials'
}

const isSubmitting = ref(false)

const handleTotpSubmit = async (payload: FormSubmitEvent<TotpSchema>) => {
  if (!credentials.value) {
    backToCredentials()
    return
  }

  const { email, password } = credentials.value
  const otpStr = payload.data.otp.join('')
  isSubmitting.value = true
  let loginSucceeded = false

  try {
    const resp = await $fetch<ApiResp<LoginData>>('/login', {
      baseURL: config.public.apiBase,
      method: 'POST',
      credentials: 'include',
      body: {
        email: email,
        password: password,
        totp: otpStr,
      },
    })
    if (resp.code === 0 && resp.message === 'OK') {
      const fetched = useState<boolean>('auth-user-fetched', () => false)
      fetched.value = false
      await useAuthUser()
      loginSucceeded = true
    } else {
      toast.add({
        title: '登入失敗',
        description: '請稍後再試',
        color: 'error',
      })
    }
  } catch (error) {
    if (getApiErrorStatus(error) === 401) {
      backToCredentials()
      toast.add({
        title: '登入失敗',
        description: '電子郵件地址 / 密碼 / TOTP 錯誤',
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

  if (loginSucceeded) {
    credentials.value = null
    await navigateTo(getRedirectTarget(), { replace: true })
  }
}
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
      v-if="step === 'totp'"
      :schema="totpSchema"
      title="兩步驟驗證 TOTP"
      :fields="totpFields"
      :submit="{ label: isSubmitting ? '登入中...' : '登入', block: true, loading: isSubmitting }"
      :ui="{
        otp: 'w-full flex justify-around',
      }"
      @submit="handleTotpSubmit"
    >
      <template #footer>
        <ULink as="button" class="text-primary font-medium" @click="backToCredentials">返回上一步</ULink>
      </template>
    </UAuthForm>
  </UPageCard>
</template>
