<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ApiResp } from '~~/types/api/common'
import type { PasskeyRegisterBeginData } from '~~/types/api/user'

const open = defineModel<boolean>('open', { default: false })

const emit = defineEmits<{
  added: []
}>()

const { $api } = useNuxtApp()
const toast = useToast()
const handleError = useReauthErrorHandler()

const schema = z.object({
  ...reauthShape,
  name: z.string().trim().max(PASSKEY_NAME_MAX_LENGTH, `名稱最多 ${PASSKEY_NAME_MAX_LENGTH} 個字元`),
})

type Schema = z.output<typeof schema>

const createState = (): Schema => ({ ...createReauthValue(), name: '' })
const state = ref<Schema>(createState())
const isSubmitting = ref(false)

const reauth = computed({
  get: () => ({ password: state.value.password, totp: state.value.totp }),
  set: (v: ReauthValue) => {
    state.value = { ...state.value, ...v }
  },
})

/** 建立憑證；使用者取消時回傳 null */
const createCredential = async (options: PublicKeyCredentialCreationOptionsJSON) => {
  try {
    const credential = await navigator.credentials.create({
      publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options),
    })
    return credential instanceof PublicKeyCredential ? credential : null
  } catch (error) {
    const message = getWebAuthnErrorMessage(error)
    if (message) toast.add({ title: '無法建立通行密鑰', description: message, color: 'error' })
    return null
  }
}

const handleSubmit = async (event: FormSubmitEvent<Schema>) => {
  const { password, totp, name } = event.data

  if (!isPasskeyRegistrationSupported()) {
    toast.add({ title: '此瀏覽器不支援通行密鑰', description: '請改用最新版本的瀏覽器', color: 'warning' })
    return
  }

  isSubmitting.value = true
  try {
    let options: PublicKeyCredentialCreationOptionsJSON
    try {
      const resp = await $api<ApiResp<PasskeyRegisterBeginData>>('/passkey/register/begin', {
        method: 'POST',
        body: { password, totp },
      })
      options = resp.data.publicKey
    } catch (error) {
      const kind = await handleError(error, '無法新增通行密鑰')
      if (kind === 'session-expired') open.value = false
      return
    } finally {
      state.value.totp = ''
    }

    const credential = await createCredential(options)
    // 使用者取消或建立失敗：留在表單
    if (!credential) return

    try {
      await $api<ApiResp>('/passkey/register/finish', {
        method: 'POST',
        query: name ? { name } : undefined,
        body: credential.toJSON(),
      })
    } catch (error) {
      const status = getApiErrorStatus(error)
      if (status === 422) {
        toast.add({ title: '無法新增通行密鑰', description: getApiErrorMessage(error), color: 'error' })
      } else {
        const kind = await handleError(error, '無法新增通行密鑰')
        if (kind === 'session-expired') open.value = false
      }
      return
    }

    toast.add({ title: '通行密鑰已新增', color: 'success', icon: 'i-lucide-circle-check' })
    emit('added')
    open.value = false
  } finally {
    isSubmitting.value = false
  }
}

watch(open, (value) => {
  if (value) state.value = createState()
})
</script>

<template>
  <UModal
    v-model:open="open"
    title="新增通行密鑰"
    description="請先驗證身分，接著依照瀏覽器或裝置的指示建立通行密鑰"
    :dismissible="!isSubmitting"
  >
    <template #body>
      <UForm :schema="schema" :state="state" class="space-y-4" @submit="handleSubmit">
        <UFormField label="名稱" name="name" help="方便辨識的名稱，例如「MacBook」或「iPhone」；未填寫時使用預設名稱">
          <UInput
            v-model="state.name"
            autocomplete="off"
            placeholder="例如：MacBook"
            :maxlength="PASSKEY_NAME_MAX_LENGTH"
            :disabled="isSubmitting"
            class="w-full"
            autofocus
          />
        </UFormField>

        <SettingsReauthFields v-model="reauth" :disabled="isSubmitting" />

        <div class="flex justify-end gap-2 pt-2">
          <UButton color="neutral" variant="ghost" label="取消" :disabled="isSubmitting" @click="open = false" />
          <UButton type="submit" icon="i-lucide-fingerprint" label="建立通行密鑰" :loading="isSubmitting" />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
