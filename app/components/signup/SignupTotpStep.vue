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

/** 每 4 個字元分組，方便手動輸入 */
const formattedSecret = computed(() => props.session.totp_secret.match(/.{1,4}/g)?.join(' ') ?? '')

const handleSubmit = async () => {
  const totp = otp.value.join('')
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
  <div class="space-y-5">
    <div class="text-muted space-y-1 text-sm">
      <p>請使用驗證器 App 掃描下方 QR code，之後每次登入都需要輸入 App 顯示的 6 位數。</p>
    </div>

    <div class="flex justify-center">
      <img :src="session.totp_qr" alt="TOTP QR code" class="border-default size-48 rounded-md border bg-white p-2" />
    </div>

    <div class="space-y-2">
      <p class="text-muted text-sm">無法掃描？請在 App 中手動輸入以下金鑰：</p>
      <div class="flex items-center gap-2">
        <code class="bg-elevated flex-1 rounded-md px-3 py-2 font-mono text-sm break-all">
          {{ formattedSecret }}
        </code>
        <ToolCopyButton :text="session.totp_secret" />
      </div>
    </div>

    <USeparator />

    <form class="space-y-4" @submit.prevent="handleSubmit">
      <UFormField label="輸入驗證器 App 顯示的 6 位數" name="totp" :error="error || undefined">
        <UPinInput
          v-model="otp"
          :length="6"
          otp
          inputmode="numeric"
          autofocus
          :disabled="isSubmitting"
          class="flex w-full justify-around"
          @complete="handleSubmit"
        />
      </UFormField>

      <UButton type="submit" block :loading="isSubmitting">
        {{ isSubmitting ? '驗證中...' : '完成註冊' }}
      </UButton>
    </form>
  </div>
</template>
