<script setup lang="ts">
import type { ApiResp } from '~~/types/api/common'
import type { BeginRegisterData, FinishRegisterData } from '~~/types/api/auth'

const props = defineProps<{
  session: BeginRegisterData
}>()

const emit = defineEmits<{
  done: [recoveryCodes: string[]]
  /** session 過期或錯誤次數過多，需回到步驟 1 重新註冊 */
  expired: [message: string]
}>()

const { $api } = useNuxtApp()
const toast = useToast()

const otp = ref<string[]>([])
const error = ref('')
const isSubmitting = ref(false)

const handleSubmit = async (totp: string) => {
  if (!/^\d{6}$/.test(totp)) {
    error.value = '請輸入 6 位數字'
    return
  }

  error.value = ''
  isSubmitting.value = true
  try {
    const resp = await $api<ApiResp<FinishRegisterData>>('/user/register/finish', {
      method: 'POST',
      body: { session_id: props.session.session_id, totp },
    })
    emit('done', resp.data.recovery_codes)
  } catch (err) {
    const status = getApiErrorStatus(err)
    const message = getApiErrorMessage(err)

    if (status === 422 && message.includes('重新註冊')) {
      emit('expired', message)
    } else if (status === 422) {
      error.value = message
      otp.value = []
    } else if (status === 409) {
      // 兩步之間 email / 名稱被搶註，需回到步驟 1 修改
      emit('expired', message)
    } else {
      toast.add({ title: '系統忙碌中', description: '目前無法完成註冊，請稍後再試', color: 'warning' })
    }
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <TotpSetup
    v-model:otp="otp"
    :qr="session.totp_qr"
    :secret="session.totp_secret"
    :error="error"
    :loading="isSubmitting"
    submit-label="完成註冊"
    loading-label="驗證中..."
    @submit="handleSubmit"
  >
    <template #description>
      <p>請使用驗證器 App 掃描下方 QR code，之後每次登入都需要輸入 App 顯示的 6 位數。</p>
    </template>
  </TotpSetup>
</template>
