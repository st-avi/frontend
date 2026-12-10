<script setup lang="ts">
/**
 * 重新驗證欄位：目前密碼 + 6 位數 TOTP
 */
const model = defineModel<ReauthValue>({ required: true })

const props = withDefaults(
  defineProps<{
    // 父表單 state 中的路徑前綴，例如 `reauth` → 欄位 name 為 `reauth.password`；平鋪時留空
    namePrefix?: string
    disabled?: boolean
    autofocus?: boolean
  }>(),
  {
    namePrefix: '',
    disabled: false,
    autofocus: false,
  },
)

const emit = defineEmits<{
  // TOTP 6 位數輸入完成，父層可藉此自動送出
  complete: []
}>()

const fieldName = (key: keyof ReauthValue) => (props.namePrefix ? `${props.namePrefix}.${key}` : key)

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

    <UFormField label="驗證器 App 顯示的 6 位數" :name="fieldName('totp')" required>
      <UPinInput
        v-model="otp"
        :length="6"
        otp
        inputmode="numeric"
        :disabled="disabled"
        class="flex w-full justify-around"
        @complete="emit('complete')"
      />
    </UFormField>
  </div>
</template>
