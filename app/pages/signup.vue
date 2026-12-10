<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import type { StepperItem } from '@nuxt/ui'
import type { BeginRegisterData } from '~~/types/api/auth'
import type { SignupProfileState } from '~/components/signup/SignupProfileStep.vue'

definePageMeta({
  layout: 'minimal',
  middleware: ['guest'],
})

useSeoMeta({ title: '註冊' })

const toast = useToast()

const steps: StepperItem[] = [
  { title: '基本資料', icon: 'i-lucide-user' },
  { title: '設定驗證器', icon: 'i-lucide-smartphone' },
  { title: '保存復原碼', icon: 'i-lucide-key-round' },
]

const step = ref(0)

const profile = ref<SignupProfileState>({
  email: '',
  verify_email_code: '',
  username: '',
  password: '',
  password_confirm: '',
  phone_country: DEFAULT_PHONE_COUNTRY,
  phone_number: '',
})
const session = ref<BeginRegisterData | null>(null)
const recoveryCodes = ref<string[]>([])
const loggedIn = ref(false)

const onProfileDone = (data: BeginRegisterData) => {
  session.value = data
  step.value = 1
}

const onSessionExpired = (message: string) => {
  session.value = null
  step.value = 0
  toast.add({
    title: '請重新取得驗證碼',
    description: `${message}。基本資料已保留，請重新寄送信箱驗證碼後再送出。`,
    color: 'warning',
    duration: 8000,
  })
}

const onTotpDone = async (codes: string[]) => {
  recoveryCodes.value = codes
  session.value = null
  // 清掉密碼
  profile.value.password = ''
  profile.value.password_confirm = ''

  // 後端已設定登入 cookie，重新取得使用者資訊
  const fetched = useState<boolean>('auth-user-fetched', () => false)
  fetched.value = false
  loggedIn.value = !!(await useAuthUser())

  step.value = 2
}

// 離開頁面提醒：
// 步驟 2 離開會遺失註冊進度
// 步驟 3 復原碼只顯示一次
const finished = ref(false)
const shouldWarnOnLeave = computed(() => !finished.value && step.value > 0)

const leaveMessage = computed(() =>
  step.value === 2
    ? '復原碼只會顯示這一次，確定已保存並要離開此頁嗎？'
    : '離開此頁將中斷註冊流程，需要重新填寫，確定要離開嗎？',
)

if (import.meta.client) {
  useEventListener(window, 'beforeunload', (event: BeforeUnloadEvent) => {
    if (!shouldWarnOnLeave.value) return
    event.preventDefault()
  })
}

onBeforeRouteLeave(() => {
  if (shouldWarnOnLeave.value && !window.confirm(leaveMessage.value)) return false
})

const onRecoveryDone = async () => {
  finished.value = true
  await navigateTo(loggedIn.value ? '/' : '/login', { replace: true })
}
</script>

<template>
  <UPageCard class="w-full max-w-lg">
    <div class="flex w-full justify-center">
      <img src="/logo2.webp" class="h-20" alt="Logo" aria-label="Logo" />
    </div>

    <div class="space-y-1 text-center">
      <h1 class="text-highlighted text-xl font-semibold">註冊</h1>
      <p v-if="step === 0" class="text-muted text-sm">
        已經有帳號了？
        <ULink to="/login" class="text-primary font-medium">登入</ULink>
      </p>
    </div>

    <UStepper :model-value="step" :items="steps" disabled size="sm" class="w-full" />

    <SignupProfileStep v-if="step === 0" v-model:state="profile" @done="onProfileDone" />
    <SignupTotpStep
      v-else-if="step === 1 && session"
      :session="session"
      @done="onTotpDone"
      @expired="onSessionExpired"
    />
    <SignupRecoveryStep
      v-else-if="step === 2"
      :recovery-codes="recoveryCodes"
      :logged-in="loggedIn"
      @done="onRecoveryDone"
    />
  </UPageCard>
</template>
