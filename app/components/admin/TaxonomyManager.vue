<script setup lang="ts">
import * as z from 'zod'
import type { FormSubmitEvent, TableColumn } from '@nuxt/ui'
import type { AdminTaxonomy, AdminTaxonomyReq } from '~~/types/api/admin'

const props = defineProps<{
  kind: TaxonomyKind
}>()

const config = TAXONOMY_CONFIG[props.kind]
const { $api } = useNuxtApp()
const toast = useToast()

const { data: list, status, error, refresh } = await useAdminTaxonomy(props.kind)

const search = ref('')
const filtered = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  if (!keyword) return list.value
  return list.value.filter(
    (item) => item.name.toLowerCase().includes(keyword) || item.slug.toLowerCase().includes(keyword),
  )
})

const columns: TableColumn<AdminTaxonomy>[] = [
  { accessorKey: 'name', header: '名稱' },
  { accessorKey: 'slug', header: 'Slug' },
  { accessorKey: 'article_count', header: '文章數', meta: { class: { th: 'text-right', td: 'text-right' } } },
  { id: 'actions', meta: { class: { td: 'text-right w-0' } } },
]

// ---- 新增 / 編輯 ----
const schema = z.object({
  name: z.string().trim().min(1, `請輸入${config.label}名稱`).max(100),
  slug: slugSchema(100),
})
type Schema = z.output<typeof schema>

const modalOpen = ref(false)
const editingId = ref<number | null>(null)
const submitting = ref(false)
const form = useTemplateRef('form')
const state = reactive<Schema>({ name: '', slug: '' })

const openCreate = () => {
  editingId.value = null
  Object.assign(state, { name: '', slug: '' })
  modalOpen.value = true
}

const openEdit = (item: AdminTaxonomy) => {
  editingId.value = item.id
  Object.assign(state, { name: item.name, slug: item.slug })
  modalOpen.value = true
}

const onSubmit = async (event: FormSubmitEvent<Schema>) => {
  const body: AdminTaxonomyReq = event.data
  const isEdit = editingId.value !== null
  submitting.value = true
  try {
    await $api(isEdit ? `${config.itemPath}/${editingId.value}` : config.itemPath, {
      method: isEdit ? 'PUT' : 'POST',
      body,
    })
    toast.add({ title: `${config.label}已${isEdit ? '更新' : '新增'}`, color: 'success' })
    modalOpen.value = false
    await refresh()
  } catch (err) {
    const message = getApiErrorMessage(err, `${config.label}儲存失敗`)
    if (getApiErrorStatus(err) === 409) {
      // 名稱或 Slug 重複，直接標示在對應欄位
      form.value?.setErrors([{ name: message.includes('Slug') ? 'slug' : 'name', message }])
    } else {
      toast.add({ title: message, color: 'error' })
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <UDashboardPanel :id="`admin-${kind}`">
    <template #header>
      <UDashboardNavbar :title="`${config.label}管理`">
        <template #right>
          <UButton icon="i-lucide-plus" :label="`新增${config.label}`" @click="openCreate" />
        </template>
      </UDashboardNavbar>

      <UDashboardToolbar>
        <template #left>
          <UInput v-model="search" icon="i-lucide-search" placeholder="搜尋名稱或 Slug…" />
        </template>
      </UDashboardToolbar>
    </template>

    <template #body>
      <UAlert
        v-if="error"
        color="error"
        variant="soft"
        icon="i-lucide-circle-alert"
        :title="`${config.label}載入失敗`"
        :description="getApiErrorMessage(error)"
      />

      <UTable v-else sticky :data="filtered" :columns="columns" :loading="status === 'pending'">
        <template #slug-cell="{ row }">
          <ULink :to="`${config.frontPath}/${row.original.slug}`" target="_blank" class="font-mono text-sm">
            {{ row.original.slug }}
          </ULink>
        </template>

        <template #actions-cell="{ row }">
          <UButton
            icon="i-lucide-pencil"
            color="neutral"
            variant="ghost"
            :aria-label="`編輯${config.label}`"
            @click="openEdit(row.original)"
          />
        </template>

        <template #empty>
          <div class="text-muted py-6 text-center">尚無{{ config.label }}</div>
        </template>
      </UTable>

      <UModal v-model:open="modalOpen" :title="`${editingId === null ? '新增' : '編輯'}${config.label}`">
        <template #body>
          <UForm ref="form" :schema="schema" :state="state" class="space-y-4" @submit="onSubmit">
            <UFormField name="name" label="名稱" required>
              <UInput v-model="state.name" class="w-full" autofocus />
            </UFormField>

            <UFormField
              name="slug"
              label="Slug"
              required
              :help="`用於網址 ${config.frontPath}/{slug}，僅限小寫英文、數字與連字號`"
            >
              <UInput v-model="state.slug" class="w-full font-mono" placeholder="例如 c-language" />
            </UFormField>

            <div class="flex justify-end gap-2 pt-2">
              <UButton color="neutral" variant="ghost" label="取消" @click="modalOpen = false" />
              <UButton type="submit" label="儲存" :loading="submitting" />
            </div>
          </UForm>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
