<script setup lang="ts">
import * as z from 'zod'
import { useIntervalFn } from '@vueuse/core'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ApiResp } from '~~/types/api/common'
import type { BeginRegisterData } from '~~/types/api/auth'

export type SignupProfileState = {
  email: string
  verify_email_code: string
  username: string
  password: string
  password_confirm: string
  phone_country: string
  phone_number: string
}

const state = defineModel<SignupProfileState>('state', { required: true })

const emit = defineEmits<{
  done: [data: BeginRegisterData]
}>()

const { $api } = useNuxtApp()
const toast = useToast()
const form = useTemplateRef('form')

const schema = z
  .object({
    email: z.email('請輸入有效的電子郵件地址').max(255, '電子郵件地址過長'),
    verify_email_code: z.string().regex(/^\d{6}$/, '驗證碼為 6 位數字'),
    username: z.string().trim().min(3, '使用者名稱至少 3 個字元').max(40, '使用者名稱最多 40 個字元'),
    password: z
      .string()
      .min(12, '密碼至少需要 12 個字元')
      .max(18, '密碼最多 18 個字元')
      .regex(/^\S+$/, '密碼不可包含空白')
      .regex(/[a-z]/, '密碼需包含小寫字母')
      .regex(/[A-Z]/, '密碼需包含大寫字母')
      .regex(/\d/, '密碼需包含數字')
      .regex(/[^a-zA-Z0-9]/, '密碼需包含特殊符號'),
    password_confirm: z.string(),
    phone_country: z.string(),
    phone_number: z
      .string()
      .trim()
      .regex(/^\d{0,20}$/, '電話號碼只能包含數字，最多 20 碼'),
  })
  .refine((data) => data.password === data.password_confirm, {
    path: ['password_confirm'],
    message: '兩次輸入的密碼不一致',
  })

type Schema = z.output<typeof schema>

const phoneCountries = [
  { label: '台灣 +886', value: '+886' },
  { label: '香港 +852', value: '+852' },
  { label: '澳門 +853', value: '+853' },
  { label: '中國 +86', value: '+86' },
  { label: '日本 +81', value: '+81' },
  { label: '韓國 +82', value: '+82' },
  { label: '新加坡 +65', value: '+65' },
  { label: '馬來西亞 +60', value: '+60' },
  { label: '美國 / 加拿大 +1', value: '+1' },
]

// ---- 密碼顯示切換 ----
const appConfig = useAppConfig()
const showPassword = ref(false)
const showPasswordConfirm = ref(false)

// ---- 寄送驗證碼（60 秒冷卻） ----
const COOLDOWN_SECONDS = 60
const cooldown = ref(0)
const isSending = ref(false)
const codeSentTo = ref('')

const { pause, resume } = useIntervalFn(
  () => {
    cooldown.value -= 1
    if (cooldown.value <= 0) pause()
  },
  1000,
  { immediate: false },
)

const startCooldown = () => {
  cooldown.value = COOLDOWN_SECONDS
  resume()
}

const sendCodeLabel = computed(() => {
  if (isSending.value) return '寄送中...'
  if (cooldown.value > 0) return `${cooldown.value} 秒後可重寄`
  return codeSentTo.value ? '重新寄送' : '寄送驗證碼'
})

const sendVerifyCode = async () => {
  const valid = await form.value?.validate({ name: 'email', silent: true })
  if (!valid) return

  isSending.value = true
  try {
    await $api<ApiResp>('/user/verify-code', {
      method: 'POST',
      body: { email: state.value.email },
    })
    codeSentTo.value = state.value.email
    startCooldown()
    toast.add({
      title: '驗證碼已寄出',
      description: '請至信箱收信，驗證碼 10 分鐘內有效',
      color: 'success',
      icon: 'i-lucide-mail-check',
    })
  } catch (error) {
    const status = getApiErrorStatus(error)
    const message = getApiErrorMessage(error)
    if (status === 409 || status === 422) {
      form.value?.setErrors([{ name: 'email', message }], 'email')
    } else if (status === 429) {
      toast.add({ title: '寄送過於頻繁', description: message, color: 'warning' })
    } else {
      toast.add({ title: '系統忙碌中', description: '目前無法寄送驗證碼，請稍後再試', color: 'warning' })
    }
  } finally {
    isSending.value = false
  }
}

// ---- 送出基本資料 ----
const isSubmitting = ref(false)

/** 後端錯誤沒有獨立的錯誤代碼，只能依訊息內容對應到欄位 */
const fieldOfError = (message: string): keyof SignupProfileState | undefined => {
  if (message.includes('使用者名稱')) return 'username'
  if (message.includes('驗證碼')) return 'verify_email_code'
  if (message.includes('Email') || message.includes('信箱')) return 'email'
  return undefined
}

const handleSubmit = async (payload: FormSubmitEvent<Schema>) => {
  const { email, verify_email_code, username, password, phone_country, phone_number } = payload.data

  isSubmitting.value = true
  try {
    const resp = await $api<ApiResp<BeginRegisterData>>('/user/register/begin', {
      method: 'POST',
      body: {
        email,
        verify_email_code,
        username,
        password,
        // 電話為選填：沒填號碼就不送國碼
        ...(phone_number ? { phone_country, phone_number } : {}),
      },
    })
    // 驗證碼已被後端使用並清除，回到此步驟時需重新取得
    state.value.verify_email_code = ''
    codeSentTo.value = ''
    emit('done', resp.data)
  } catch (error) {
    const status = getApiErrorStatus(error)
    const message = getApiErrorMessage(error)
    const field = status === 409 || status === 422 ? fieldOfError(message) : undefined

    if (field) {
      form.value?.setErrors([{ name: field, message }], field)
    } else if (status === 409 || status === 422) {
      toast.add({ title: '註冊失敗', description: message, color: 'error' })
    } else {
      toast.add({ title: '系統忙碌中', description: '目前無法註冊，請稍後再試', color: 'warning' })
    }
  } finally {
    isSubmitting.value = false
  }
}

onBeforeUnmount(pause)
</script>

<template>
  <UForm ref="form" :schema="schema" :state="state" class="space-y-4" @submit="handleSubmit">
    <UFormField label="電子郵件地址" name="email" required>
      <div class="flex gap-2">
        <UInput
          v-model="state.email"
          type="email"
          autocomplete="username"
          placeholder="請輸入您的電子郵件地址"
          class="flex-1"
        />
        <UButton
          color="neutral"
          variant="outline"
          class="shrink-0"
          :loading="isSending"
          :disabled="cooldown > 0"
          @click="sendVerifyCode"
        >
          {{ sendCodeLabel }}
        </UButton>
      </div>
    </UFormField>

    <UFormField
      label="信箱驗證碼"
      name="verify_email_code"
      required
      :hint="codeSentTo ? `已寄至 ${codeSentTo}` : undefined"
    >
      <UInput
        v-model="state.verify_email_code"
        inputmode="numeric"
        autocomplete="one-time-code"
        maxlength="6"
        placeholder="6 位數驗證碼"
        class="w-full"
      />
    </UFormField>

    <UFormField label="使用者名稱" name="username" required help="3 ~ 40 個字元">
      <UInput v-model="state.username" autocomplete="nickname" placeholder="請輸入使用者名稱" class="w-full" />
    </UFormField>

    <UFormField label="密碼" name="password" required help="12 ~ 18 個字元，需包含大寫字母、小寫字母、數字與特殊符號">
      <UInput
        v-model="state.password"
        :type="showPassword ? 'text' : 'password'"
        autocomplete="new-password"
        placeholder="請輸入密碼"
        class="w-full"
        :ui="{ trailing: 'pe-1' }"
      >
        <template #trailing>
          <UButton
            color="neutral"
            variant="link"
            size="sm"
            :icon="showPassword ? appConfig.ui.icons.eyeOff : appConfig.ui.icons.eye"
            :aria-label="showPassword ? '隱藏密碼' : '顯示密碼'"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          />
        </template>
      </UInput>
    </UFormField>

    <UFormField label="確認密碼" name="password_confirm" required>
      <UInput
        v-model="state.password_confirm"
        :type="showPasswordConfirm ? 'text' : 'password'"
        autocomplete="new-password"
        placeholder="請再次輸入密碼"
        class="w-full"
        :ui="{ trailing: 'pe-1' }"
      >
        <template #trailing>
          <UButton
            color="neutral"
            variant="link"
            size="sm"
            :icon="showPasswordConfirm ? appConfig.ui.icons.eyeOff : appConfig.ui.icons.eye"
            :aria-label="showPasswordConfirm ? '隱藏密碼' : '顯示密碼'"
            :aria-pressed="showPasswordConfirm"
            @click="showPasswordConfirm = !showPasswordConfirm"
          />
        </template>
      </UInput>
    </UFormField>

    <UFormField label="電話號碼" name="phone_number" hint="選填">
      <div class="flex gap-2">
        <USelect v-model="state.phone_country" :items="phoneCountries" class="w-40 shrink-0" />
        <UInput
          v-model="state.phone_number"
          type="tel"
          inputmode="numeric"
          autocomplete="tel-national"
          placeholder="912345678"
          class="flex-1"
        />
      </div>
    </UFormField>

    <UButton type="submit" block :loading="isSubmitting">
      {{ isSubmitting ? '處理中...' : '下一步：設定驗證器' }}
    </UButton>
  </UForm>
</template>
