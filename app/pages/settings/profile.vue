<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { AuthUser } from '~~/types/api/auth'
import type { ApiResp } from '~~/types/api/common'
import type { UpdateProfileReq, UserProfile } from '~~/types/api/user'

definePageMeta({
  layout: 'settings',
  middleware: ['auth'],
})

useHead({ title: '個人資料' })

const { $api } = useNuxtApp()
const toast = useToast()
const handleError = useReauthErrorHandler()
const authUser = useState<AuthUser | null>('auth-user', () => null)
const form = useTemplateRef('form')

const { data: profile, error: profileError, refresh, status } = await useUserProfile()

const schema = z.object({
  username: usernameSchema,
  phone_country: z.string(),
  phone_number: phoneNumberSchema,
})

type Schema = z.output<typeof schema>

const toFormState = (p: UserProfile | null | undefined): Schema => ({
  username: p?.username ?? '',
  phone_country: p?.phone_country || DEFAULT_PHONE_COUNTRY,
  phone_number: p?.phone_number ?? '',
})

const state = ref<Schema>(toFormState(profile.value))
watch(profile, (p) => (state.value = toFormState(p)))

// 後端若存了清單以外的國碼，仍要能顯示目前的值
const phoneCountryItems = computed(() => {
  const current = state.value.phone_country
  return PHONE_COUNTRIES.some((c) => c.value === current)
    ? PHONE_COUNTRIES
    : [...PHONE_COUNTRIES, { label: current, value: current }]
})

/**
 * 與目前資料比對，只送出有變更的欄位。
 * 沒有電話號碼時國碼沒有意義：兩邊號碼都是空的就忽略國碼差異，清空號碼時也不送國碼。
 */
const changes = computed<UpdateProfileReq>(() => {
  const p = profile.value
  if (!p) return {}

  const next = {
    ...state.value,
    username: state.value.username.trim(),
    phone_number: normalizePhoneNumber(state.value.phone_number),
  }
  const body: UpdateProfileReq = {}

  if (next.username !== p.username) body.username = next.username
  if (next.phone_number !== (p.phone_number ?? '')) body.phone_number = next.phone_number
  if (next.phone_number && next.phone_country !== p.phone_country) body.phone_country = next.phone_country

  return body
})

const isDirty = computed(() => Object.keys(changes.value).length > 0)
const isSubmitting = ref(false)

const resetForm = () => {
  state.value = toFormState(profile.value)
  form.value?.clear()
}

const handleSubmit = async (_event: FormSubmitEvent<Schema>) => {
  if (!isDirty.value) return

  isSubmitting.value = true
  try {
    const resp = await $api<ApiResp<UserProfile>>('/user/profile', {
      method: 'PATCH',
      body: changes.value,
    })
    profile.value = resp.data
    if (authUser.value) authUser.value = { ...authUser.value, username: resp.data.username }
    toast.add({ title: '個人資料已更新', color: 'success', icon: 'i-lucide-circle-check' })
  } catch (error) {
    const status = getApiErrorStatus(error)
    const message = getApiErrorMessage(error)

    if (status === 409 || (status === 422 && message.includes('使用者名稱'))) {
      form.value?.setErrors([{ name: 'username', message }], 'username')
    } else if (status === 422 && message.includes('電話')) {
      form.value?.setErrors([{ name: 'phone_number', message }], 'phone_number')
    } else {
      await handleError(error, '更新失敗')
    }
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <SettingsPageHeader title="個人資料" description="管理其他人看到的使用者名稱、聯絡電話與頭像。" />

    <UAlert
      v-if="profileError || !profile"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      title="無法載入個人資料"
      description="請稍後再試一次"
      :actions="[
        {
          label: '重新載入',
          color: 'error',
          variant: 'outline',
          loading: status === 'pending',
          onClick: () => refresh(),
        },
      ]"
    />

    <UPageCard v-else title="基本資料" description="使用者名稱、電話" variant="subtle">
      <UForm ref="form" :schema="schema" :state="state" class="space-y-4" @submit="handleSubmit">
        <UFormField label="使用者名稱" name="username" required help="3 ~ 40 個字元">
          <UInput v-model="state.username" autocomplete="nickname" placeholder="請輸入使用者名稱" class="w-full" />
        </UFormField>

        <UFormField label="電話號碼" name="phone_number" hint="選填，清空即可移除" :help="PHONE_NUMBER_HINT">
          <div class="flex gap-2">
            <USelect v-model="state.phone_country" :items="phoneCountryItems" class="w-40 shrink-0" />
            <UInput
              v-model="state.phone_number"
              type="tel"
              inputmode="numeric"
              autocomplete="tel-national"
              placeholder="912345678"
              class="flex-1"
              :ui="{ trailing: 'pe-1' }"
              @blur="state.phone_number = normalizePhoneNumber(state.phone_number)"
            >
              <template v-if="state.phone_number" #trailing>
                <UButton
                  color="neutral"
                  variant="link"
                  size="sm"
                  icon="i-lucide-circle-x"
                  aria-label="清除電話號碼"
                  @click="state.phone_number = ''"
                />
              </template>
            </UInput>
          </div>
        </UFormField>

        <div class="flex justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消變更"
            :disabled="!isDirty || isSubmitting"
            @click="resetForm"
          />
          <UButton type="submit" label="儲存" :loading="isSubmitting" :disabled="!isDirty" />
        </div>
      </UForm>
    </UPageCard>

    <UPageCard title="頭像" description="上傳或移除個人頭像" variant="subtle">
      <SettingsComingSoon />
    </UPageCard>
  </div>
</template>
