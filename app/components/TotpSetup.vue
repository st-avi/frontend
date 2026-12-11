<script setup lang="ts">
/**
 * 設定驗證器：顯示 QR code、可複製的金鑰與 6 位數輸入框。
 * 只負責畫面，送出（呼叫 API、錯誤處理）由父層處理。
 */
const otp = defineModel<string[]>('otp', { required: true })

const props = defineProps<{
  qr: string
  secret: string
  submitLabel: string
  loadingLabel: string
  loading?: boolean
  error?: string
}>()

const emit = defineEmits<{
  submit: [totp: string]
}>()

/** 每 4 個字元分組，方便手動輸入 */
const formattedSecret = computed(() => props.secret.match(/.{1,4}/g)?.join(' ') ?? '')

const handleSubmit = () => {
  if (props.loading) return
  emit('submit', otp.value.join(''))
}
</script>

<template>
  <div class="space-y-5">
    <div class="text-muted space-y-1 text-sm">
      <slot name="description" />
    </div>

    <div class="flex justify-center">
      <img :src="qr" alt="TOTP QR code" class="border-default size-48 rounded-md border bg-white p-2" />
    </div>

    <div class="space-y-2">
      <p class="text-muted text-sm">無法掃描？請在 App 中手動輸入以下金鑰：</p>
      <div class="flex items-center gap-2">
        <code class="bg-elevated flex-1 rounded-md px-3 py-2 font-mono text-sm break-all">
          {{ formattedSecret }}
        </code>
        <ToolCopyButton :text="secret" />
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
          :disabled="loading"
          class="flex w-full justify-around"
          @complete="handleSubmit"
        />
      </UFormField>

      <slot name="actions">
        <UButton type="submit" block :loading="loading">
          {{ loading ? loadingLabel : submitLabel }}
        </UButton>
      </slot>
    </form>
  </div>
</template>
