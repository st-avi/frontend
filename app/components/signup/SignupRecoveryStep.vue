<script setup lang="ts">
const props = defineProps<{
  recoveryCodes: string[]
  /** 註冊 finish 後是否成功自動登入（後端登入失敗時仍會回傳復原碼）；決定預設的按鈕文字 */
  loggedIn?: boolean
  /** 完成按鈕文字，未指定時依 `loggedIn` 顯示「進入網站」或「前往登入」（註冊流程） */
  doneLabel?: string
}>()

const emit = defineEmits<{
  done: []
}>()

const confirmed = ref(false)

const codesText = computed(() => props.recoveryCodes.join('\n'))

const downloadCodes = () => {
  const content = [
    'Stavi 復原碼',
    `產生時間：${new Date().toLocaleString('zh-TW')}`,
    '',
    '每組復原碼只能使用一次。遺失驗證器時，可用復原碼登入並重新設定驗證器。',
    '請妥善保存，不要與他人分享。',
    '',
    ...props.recoveryCodes,
    '',
  ].join('\n')

  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'stavi-recovery-codes.txt'
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="space-y-5">
    <UAlert
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      title="復原碼只會顯示這一次"
      description="遺失驗證器時，可以用復原碼登入並重新設定驗證器，每組只能使用一次。請立即複製或下載，保存在安全的地方。"
    />

    <ul class="bg-elevated grid grid-cols-2 gap-2 rounded-md p-4 font-mono text-sm">
      <li v-for="code in recoveryCodes" :key="code" class="text-center tracking-wider">{{ code }}</li>
    </ul>

    <div class="flex justify-center gap-2">
      <ToolCopyButton :text="codesText" />
      <UButton icon="i-lucide-download" color="neutral" variant="outline" size="sm" @click="downloadCodes">
        下載 .txt
      </UButton>
    </div>

    <UAlert
      color="error"
      variant="subtle"
      icon="i-lucide-shield-alert"
      title="驗證器與復原碼都遺失時，帳號將無法復原"
      description="基於安全考量，我們不提供客服重設驗證器的服務。"
    />

    <UCheckbox v-model="confirmed" label="我已妥善保存復原碼" />

    <UButton block :disabled="!confirmed" @click="emit('done')">
      {{ doneLabel ?? (loggedIn ? '進入網站' : '前往登入') }}
    </UButton>
  </div>
</template>
