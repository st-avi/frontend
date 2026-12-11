<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import type { FormSubmitEvent, StepperItem } from '@nuxt/ui'
import type { AuthUser } from '~~/types/api/auth'
import type { ApiResp } from '~~/types/api/common'
import type { TotpResetBeginData, TotpResetFinishData } from '~~/types/api/user'

const open = defineModel<boolean>('open', { default: false })

const { $api } = useNuxtApp()
const toast = useToast()
const handleError = useReauthErrorHandler()
const authUser = useState<AuthUser | null>('auth-user', () => null)

const steps: StepperItem[] = [
  { title: '驗證身分', icon: 'i-lucide-lock' },
  { title: '設定驗證器', icon: 'i-lucide-smartphone' },
  { title: '保存復原碼', icon: 'i-lucide-key-round' },
]

const step = ref<0 | 1 | 2>(0)

// ---- 步驟 1：重新驗證 ----
const reauthState = ref<ReauthWithRecoveryValue>(createReauthWithRecoveryValue())
const isBeginning = ref(false)
const setup = ref<TotpResetBeginData | null>(null)

const reauth = computed({
  get: () => ({ password: reauthState.value.password, totp: reauthState.value.totp }),
  set: (v: ReauthValue) => {
    reauthState.value = { ...reauthState.value, ...v }
  },
})

const handleBegin = async (event: FormSubmitEvent<ReauthWithRecoveryOutput>) => {
  isBeginning.value = true
  try {
    const resp = await $api<ApiResp<TotpResetBeginData>>('/user/totp/reset/begin', {
      method: 'POST',
      body: toReauthWithRecoveryBody(event.data),
    })
    setup.value = resp.data
    // 重新驗證已完成，不在記憶體保留密碼與復原碼（保留目前的驗證方式）
    reauthState.value = { ...createReauthWithRecoveryValue(), factor: reauthState.value.factor }
    otp.value = []
    otpError.value = ''
    step.value = 1
  } catch (error) {
    reauthState.value.totp = ''
    const kind = await handleError(error, '無法重設驗證器')
    if (kind === 'session-expired') open.value = false
  } finally {
    isBeginning.value = false
  }
}

// ---- 步驟 2：掃描新 QR 並輸入 6 位數 ----
const otp = ref<string[]>([])
const otpError = ref('')
const isFinishing = ref(false)
const recoveryCodes = ref<string[]>([])

const backToReauth = () => {
  step.value = 0
  setup.value = null
  otp.value = []
  otpError.value = ''
}

const handleFinish = async (totp: string) => {
  if (isFinishing.value) return
  if (!/^\d{6}$/.test(totp)) {
    otpError.value = '請輸入 6 位數字'
    return
  }

  otpError.value = ''
  isFinishing.value = true
  try {
    const resp = await $api<ApiResp<TotpResetFinishData>>('/user/totp/reset/finish', {
      method: 'POST',
      body: { totp },
    })
    recoveryCodes.value = resp.data.recovery_codes
    setup.value = null
    otp.value = []
    // 舊復原碼已全部刪除，剩餘數量即為新換發的組數
    if (authUser.value) {
      authUser.value = { ...authUser.value, recovery_codes_remaining: resp.data.recovery_codes.length }
    }
    step.value = 2
  } catch (error) {
    const status = getApiErrorStatus(error)
    const message = getApiErrorMessage(error)
    otp.value = []

    if (status === 422 && message.includes('已過期')) {
      toast.add({ title: '重設流程已過期', description: '請重新驗證身分後再試一次', color: 'warning' })
      backToReauth()
    } else if (status === 422) {
      otpError.value = message || 'TOTP 錯誤'
    } else {
      const kind = await handleError(error, '無法重設驗證器')
      if (kind === 'session-expired') open.value = false
    }
  } finally {
    isFinishing.value = false
  }
}

// ---- 步驟 3：保存新的復原碼 ----
const onDone = () => {
  open.value = false
  toast.add({
    title: '驗證器已重新設定',
    description: '之後請使用新的驗證器登入。',
    color: 'success',
    icon: 'i-lucide-circle-check',
  })
}

// 復原碼只顯示一次：步驟 3 時不可點外面 / Esc 關閉，離開頁面前也要確認
const showingCodes = computed(() => open.value && step.value === 2)
const dismissible = computed(() => !showingCodes.value && !isBeginning.value && !isFinishing.value)

const onClosePrevent = () => {
  if (showingCodes.value) {
    toast.add({ title: '請先保存復原碼', description: '勾選「我已妥善保存復原碼」後按下完成', color: 'warning' })
  }
}

if (import.meta.client) {
  useEventListener(window, 'beforeunload', (event: BeforeUnloadEvent) => {
    if (showingCodes.value) event.preventDefault()
  })
}

onBeforeRouteLeave(() => {
  if (showingCodes.value && !window.confirm('新的復原碼只會顯示這一次，確定已保存並要離開此頁嗎？')) return false
})

const description = computed(() => {
  if (step.value === 0) return '請先驗證身分；驗證器遺失時可改用一組復原碼'
  if (step.value === 1) return '請使用驗證器 App 掃描新的 QR code'
  return '新的復原碼只會顯示這一次'
})

// 每次開啟都從頭開始
watch(open, (value) => {
  if (!value) return
  step.value = 0
  reauthState.value = createReauthWithRecoveryValue()
  setup.value = null
  otp.value = []
  otpError.value = ''
  recoveryCodes.value = []
})
</script>

<template>
  <UModal
    v-model:open="open"
    title="重新設定驗證器"
    :description="description"
    :dismissible="dismissible"
    :close="!showingCodes"
    @close:prevent="onClosePrevent"
  >
    <template #body>
      <div class="space-y-5">
        <UStepper :model-value="step" :items="steps" disabled size="sm" class="w-full" />

        <UForm
          v-if="step === 0"
          :schema="reauthWithRecoverySchema"
          :state="reauthState"
          class="space-y-4"
          @submit="handleBegin"
        >
          <UAlert
            color="info"
            variant="subtle"
            icon="i-lucide-info"
            description="完成後舊的驗證器與所有舊復原碼都會失效，並換發 10 組新的復原碼；其他裝置上的登入狀態也會被登出。"
          />

          <SettingsReauthFields
            v-model="reauth"
            v-model:factor="reauthState.factor"
            v-model:recovery-code="reauthState.recovery_code"
            allow-recovery-code
            autofocus
            :disabled="isBeginning"
          />

          <div class="flex justify-end gap-2 pt-2">
            <UButton color="neutral" variant="ghost" label="取消" :disabled="isBeginning" @click="open = false" />
            <UButton type="submit" label="下一步" :loading="isBeginning" />
          </div>
        </UForm>

        <TotpSetup
          v-else-if="step === 1 && setup"
          v-model:otp="otp"
          :qr="setup.totp_qr"
          :secret="setup.totp_secret"
          :error="otpError"
          :loading="isFinishing"
          submit-label="完成設定"
          loading-label="驗證中..."
          @submit="handleFinish"
        >
          <template #description>
            <p>請使用驗證器 App 掃描下方 QR code，並輸入 App 顯示的 6 位數以完成設定。</p>
            <p>完成前舊的驗證器仍然有效。</p>
          </template>
          <template #actions>
            <div class="flex justify-between gap-2">
              <UButton
                color="neutral"
                variant="ghost"
                icon="i-lucide-arrow-left"
                label="上一步"
                :disabled="isFinishing"
                @click="backToReauth"
              />
              <UButton type="submit" :label="isFinishing ? '驗證中...' : '完成設定'" :loading="isFinishing" />
            </div>
          </template>
        </TotpSetup>

        <template v-else-if="step === 2">
          <UAlert
            color="success"
            variant="subtle"
            icon="i-lucide-circle-check"
            title="驗證器已重新設定"
            :ui="{ description: 'space-y-1' }"
          >
            <template #description>
              <ul class="list-disc space-y-1 ps-4">
                <li>之後登入請使用新的驗證器，舊的驗證器已失效，可從 App 中移除。</li>
                <li>先前的復原碼已全部失效，請改為保存下方新的復原碼。</li>
                <li>其他裝置上的登入狀態已全部登出，目前裝置仍保持登入。</li>
              </ul>
            </template>
          </UAlert>

          <SignupRecoveryStep :recovery-codes="recoveryCodes" done-label="完成" @done="onDone" />
        </template>
      </div>
    </template>
  </UModal>
</template>
