<script setup lang="ts">
/**
 * 重新驗證欄位：目前密碼 + 6 位數 TOTP
 *
 * `allowRecoveryCode` 開啟時可切換「改用復原碼」（只給重設驗證器流程使用），
 * 搭配 `v-model:factor` 與 `v-model:recovery-code`；其他呼叫端維持只收 TOTP。
 */
const model = defineModel<ReauthValue>({ required: true })
const factor = defineModel<ReauthFactor>('factor', { default: 'totp' })
const recoveryCode = defineModel<string>('recoveryCode', { default: '' })

const props = withDefaults(
  defineProps<{
    // 父表單 state 中的路徑前綴，例如 `reauth` → 欄位 name 為 `reauth.password`；平鋪時留空
    namePrefix?: string
    disabled?: boolean
    autofocus?: boolean
    allowRecoveryCode?: boolean
  }>(),
  {
    namePrefix: '',
    disabled: false,
    autofocus: false,
    allowRecoveryCode: false,
  },
)

const emit = defineEmits<{
  // TOTP 6 位數輸入完成，父層可藉此自動送出
  complete: []
}>()

const fieldName = (key: keyof ReauthValue | 'recovery_code') => (props.namePrefix ? `${props.namePrefix}.${key}` : key)

const showPassword = ref(false)

const password = computed({
  get: () => model.value.password,
  set: (password: string) => {
    model.value = { ...model.value, password }
  },
})

const otp = computed({
  get: () => (model.value.totp ? model.value.totp.split('') : []),
  set: (digits: string[]) => {
    model.value = { ...model.value, totp: digits.join('') }
  },
})

const isRecoveryMode = computed(() => props.allowRecoveryCode && factor.value === 'recovery')

// 切換時清空另一個欄位，避免送出時夾帶過期的值
const switchFactor = (next: ReauthFactor) => {
  factor.value = next
  if (next === 'recovery') {
    model.value = { ...model.value, totp: '' }
  } else {
    recoveryCode.value = ''
  }
}
</script>

<template>
  <div class="space-y-4">
    <UFormField label="目前的密碼" :name="fieldName('password')" required>
      <UInput
        v-model="password"
        :type="showPassword ? 'text' : 'password'"
        autocomplete="current-password"
        placeholder="請輸入目前的密碼"
        :disabled="disabled"
        :autofocus="autofocus"
        class="w-full"
        :ui="{ trailing: 'pe-1' }"
      >
        <template #trailing>
          <UButton
            color="neutral"
            variant="link"
            size="sm"
            :icon="showPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
            :aria-label="showPassword ? '隱藏密碼' : '顯示密碼'"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          />
        </template>
      </UInput>
    </UFormField>

    <UFormField v-if="isRecoveryMode" label="復原碼" :name="fieldName('recovery_code')" required>
      <UInput
        v-model="recoveryCode"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="xxxx-xxxx"
        :disabled="disabled"
        class="w-full font-mono"
      />
      <template #help>輸入一組尚未使用過的復原碼，代替驗證器 App 的 6 位數</template>
      <template #hint>
        <UButton
          variant="link"
          size="xs"
          class="p-0"
          label="改用驗證器"
          :disabled="disabled"
          @click="switchFactor('totp')"
        />
      </template>
    </UFormField>

    <UFormField v-else label="驗證器 App 顯示的 6 位數" :name="fieldName('totp')" required>
      <UPinInput
        v-model="otp"
        :length="6"
        otp
        inputmode="numeric"
        :disabled="disabled"
        class="flex w-full justify-around"
        @complete="emit('complete')"
      />
      <template v-if="allowRecoveryCode" #hint>
        <UButton
          variant="link"
          size="xs"
          class="p-0"
          label="改用復原碼"
          :disabled="disabled"
          @click="switchFactor('recovery')"
        />
      </template>
    </UFormField>
  </div>
</template>
