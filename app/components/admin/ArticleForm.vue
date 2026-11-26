<script setup lang="ts">
import * as z from 'zod'
import { refDebounced, useEventListener } from '@vueuse/core'
import type { DropdownMenuItem, TabsItem } from '@nuxt/ui'
import type { ApiResp } from '~~/types/api/common'
import type { AdminArticle, AdminArticleReq, AdminArticleSaved, ArticleStatus } from '~~/types/api/admin'

/** 新增 / 編輯文章共用表單；未傳入 article 時為新增 */
const props = defineProps<{
  article?: AdminArticle
}>()

const runtimeConfig = useRuntimeConfig()
const toast = useToast()
const { $api } = useNuxtApp()

const isEdit = computed(() => !!props.article)
const currentStatus = ref<ArticleStatus | null>(props.article?.status ?? null)
const savedSlug = ref(props.article?.slug ?? '')

// 系列 / 標籤選項
const { data: categories, refresh: refreshCategories } = await useAdminTaxonomy('category')
const { data: tags, refresh: refreshTags } = await useAdminTaxonomy('tag')

const categoryItems = computed(() => [{ id: 0, name: '無系列' }, ...categories.value])

const refreshTaxonomies = () => Promise.all([refreshCategories(), refreshTags()])

// 在其他分頁管理系列 / 標籤後，回到此分頁時自動更新選項
useEventListener(import.meta.client ? window : null, 'focus', async () => {
  await refreshTaxonomies()
})

// 表單
const schema = z.object({
  title: z.string().trim().min(1, '請輸入標題').max(255),
  slug: slugSchema(255),
  summary: z.string().trim(),
  content: z.string().refine((value) => value.trim().length > 0, '請輸入文章內容'),
  cover_image: z
    .string()
    .trim()
    .max(500)
    .refine((value) => !/^https?:\/\//i.test(value), '請填 S3 路徑即可，不需要包含網域')
    .refine((value) => !value.startsWith('/'), '路徑開頭不需要「/」'),
  category_id: z.number().int().min(0),
  tag_ids: z.array(z.number().int()),
})
type Schema = z.output<typeof schema>

const form = useTemplateRef('form')
const state = reactive<Schema>({
  title: props.article?.title ?? '',
  slug: props.article?.slug ?? '',
  summary: props.article?.summary ?? '',
  content: props.article?.content ?? '',
  cover_image: props.article?.cover_image ?? '',
  category_id: props.article?.category_id ?? 0,
  tag_ids: [...(props.article?.tag_ids ?? [])],
})

// 未儲存提醒
const snapshot = ref(JSON.stringify(state))
const isDirty = computed(() => JSON.stringify(state) !== snapshot.value)
const LEAVE_MESSAGE = '有尚未儲存的變更，確定要離開嗎？'

onBeforeRouteLeave(() => {
  if (isDirty.value && !window.confirm(LEAVE_MESSAGE)) return false
})

useEventListener(import.meta.client ? window : null, 'beforeunload', (event: BeforeUnloadEvent) => {
  if (!isDirty.value) return
  event.preventDefault()
})

// 封面圖
const s3Base = (runtimeConfig.public.s3Base as string | undefined)?.replace(/\/+$/, '') ?? ''
const coverExample = computed(() => `articles/${state.slug || '{slug}'}/cover.webp`)
const coverUrl = computed(() => {
  const path = state.cover_image.trim()
  if (!path || !s3Base || /^https?:\/\//i.test(path)) return ''
  return `${s3Base}/${path.replace(/^\/+/, '')}`
})
const coverLoadFailed = ref(false)
watch(coverUrl, () => (coverLoadFailed.value = false))

// 內文編輯 / 預覽
type EditorMode = 'edit' | 'split' | 'preview'
const editorMode = ref<EditorMode>('split')
const editorModes: TabsItem[] = [
  { label: '編輯', value: 'edit', icon: 'i-lucide-pencil' },
  { label: '分割', value: 'split', icon: 'i-lucide-columns-2' },
  { label: '預覽', value: 'preview', icon: 'i-lucide-eye' },
]
const previewContent = refDebounced(toRef(state, 'content'), 300)

// Tab 鍵插入兩個空白，而不是跳到下一個欄位
const onEditorTab = (event: KeyboardEvent) => {
  const el = event.target as HTMLTextAreaElement
  const { selectionStart, selectionEnd } = el
  state.content = `${state.content.slice(0, selectionStart)}  ${state.content.slice(selectionEnd)}`
  nextTick(() => el.setSelectionRange(selectionStart + 2, selectionStart + 2))
}

// 儲存
const saving = ref<AdminArticleReq['status'] | null>(null)
let targetStatus: AdminArticleReq['status'] = 'draft'

const save = (status: AdminArticleReq['status']) => {
  targetStatus = status
  form.value?.submit()
}

const onSubmit = async () => {
  const data = schema.parse(state)
  const body: AdminArticleReq = { ...data, status: targetStatus }
  saving.value = targetStatus

  try {
    const resp = await $api<ApiResp<AdminArticleSaved>>(
      isEdit.value ? `/admin/article/${props.article!.id}` : '/admin/article',
      { method: isEdit.value ? 'PUT' : 'POST', body },
    )
    const wasTrashed = currentStatus.value === 'trashed'
    snapshot.value = JSON.stringify(state)
    currentStatus.value = body.status
    savedSlug.value = resp.data.slug

    toast.add({
      title: wasTrashed ? '文章已還原' : body.status === 'published' ? '文章已發佈' : '草稿已儲存',
      color: 'success',
    })

    if (!isEdit.value) {
      await navigateTo(`/admin/articles/${resp.data.id}`, { replace: true })
    }
  } catch (err) {
    const message = getApiErrorMessage(err, '文章儲存失敗')
    const status = getApiErrorStatus(err)
    if (status === 409) {
      form.value?.setErrors([{ name: 'slug', message }])
    } else if (status === 422) {
      // 系列或標籤可能已被修改，重新取得選項
      await refreshTaxonomies()
      toast.add({ title: message, description: '已重新載入系列與標籤，請重新選擇', color: 'error' })
    } else {
      toast.add({ title: message, color: 'error' })
    }
  } finally {
    saving.value = null
  }
}

const isPublished = computed(() => currentStatus.value === 'published')
const isTrashed = computed(() => currentStatus.value === 'trashed')

const primaryAction = computed(() => {
  if (isTrashed.value) return { label: '還原並發佈', status: 'published' as const }
  if (isPublished.value) return { label: '更新', status: 'published' as const }
  return { label: '發佈', status: 'published' as const }
})
const secondaryAction = computed(() => {
  if (isTrashed.value) return { label: '還原為草稿', status: 'draft' as const }
  if (isPublished.value) return { label: '改回草稿', status: 'draft' as const }
  return { label: '儲存草稿', status: 'draft' as const }
})

// 移至垃圾桶
const trashModalOpen = ref(false)
const trashing = ref(false)

const moreActions = computed<DropdownMenuItem[][]>(() => [
  [
    {
      label: '檢視前台',
      icon: 'i-lucide-external-link',
      to: `/articles/${savedSlug.value}`,
      target: '_blank',
      disabled: !isPublished.value,
    },
  ],
  [
    {
      label: '移至垃圾桶',
      icon: 'i-lucide-trash-2',
      color: 'error',
      disabled: isTrashed.value,
      onSelect: () => (trashModalOpen.value = true),
    },
  ],
])

const confirmTrash = async () => {
  if (!props.article) return
  trashing.value = true
  try {
    await $api(`/admin/article/${props.article.id}`, { method: 'DELETE' })
    toast.add({ title: '文章已移至垃圾桶', color: 'success' })
    // 文章已刪除，不需再提醒未儲存的變更
    snapshot.value = JSON.stringify(state)
    trashModalOpen.value = false
    await navigateTo('/admin/articles')
  } catch (err) {
    toast.add({ title: getApiErrorMessage(err, '刪除失敗'), color: 'error' })
  } finally {
    trashing.value = false
  }
}
</script>

<template>
  <UDashboardPanel id="admin-article-form">
    <template #header>
      <UDashboardNavbar>
        <template #leading>
          <UButton
            icon="i-lucide-arrow-left"
            color="neutral"
            variant="ghost"
            to="/admin/articles"
            aria-label="返回文章列表"
          />
        </template>

        <template #title>
          <div class="flex min-w-0 items-center gap-2">
            <span class="truncate">{{ isEdit ? '編輯文章' : '新增文章' }}</span>
            <UBadge
              v-if="currentStatus"
              :color="ARTICLE_STATUS[currentStatus].color"
              :label="ARTICLE_STATUS[currentStatus].label"
              variant="subtle"
            />
            <UBadge v-if="isDirty" color="warning" variant="soft" label="未儲存" />
          </div>
        </template>

        <template #right>
          <UButton
            color="neutral"
            variant="outline"
            :label="secondaryAction.label"
            :loading="saving === secondaryAction.status"
            :disabled="!!saving"
            @click="save(secondaryAction.status)"
          />
          <UButton
            :label="primaryAction.label"
            :loading="saving === primaryAction.status"
            :disabled="!!saving"
            @click="save(primaryAction.status)"
          />
          <UDropdownMenu v-if="isEdit" :items="moreActions" :content="{ align: 'end' }">
            <UButton icon="i-lucide-ellipsis-vertical" color="neutral" variant="ghost" aria-label="更多操作" />
          </UDropdownMenu>
        </template>
      </UDashboardNavbar>
    </template>

    <template #body>
      <UAlert
        v-if="isTrashed"
        color="warning"
        variant="subtle"
        icon="i-lucide-trash-2"
        title="這篇文章目前在垃圾桶中"
        description="使用右上角的「還原為草稿」或「還原並發佈」即可還原文章。"
      />

      <UForm ref="form" :schema="schema" :state="state" class="flex flex-col gap-6" @submit="onSubmit">
        <!-- 基本資訊 -->
        <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div class="flex flex-col gap-4">
            <UFormField name="title" label="標題" required>
              <UInput v-model="state.title" size="lg" class="w-full" placeholder="文章標題" />
            </UFormField>

            <UFormField
              name="slug"
              label="Slug"
              required
              :help="`文章網址為 /articles/${state.slug || '{slug}'}，僅限小寫英文、數字與連字號`"
            >
              <UInput v-model="state.slug" class="w-full font-mono" placeholder="例如 c-01" />
            </UFormField>

            <UFormField name="summary" label="摘要">
              <UTextarea
                v-model="state.summary"
                class="w-full"
                :rows="3"
                autoresize
                :maxrows="6"
                placeholder="顯示在文章列表與文章開頭的簡短介紹"
              />
            </UFormField>

            <div class="grid gap-4 sm:grid-cols-2">
              <UFormField name="category_id" label="系列">
                <USelectMenu
                  v-model="state.category_id"
                  :items="categoryItems"
                  value-key="id"
                  label-key="name"
                  icon="i-lucide-library"
                  class="w-full"
                  :search-input="{ placeholder: '搜尋系列…' }"
                />
                <template #hint>
                  <ULink to="/admin/categories" target="_blank" class="text-xs">管理系列</ULink>
                </template>
              </UFormField>

              <UFormField name="tag_ids" label="標籤">
                <USelectMenu
                  v-model="state.tag_ids"
                  :items="tags"
                  value-key="id"
                  label-key="name"
                  multiple
                  icon="i-lucide-tags"
                  placeholder="選擇標籤"
                  class="w-full"
                  :search-input="{ placeholder: '搜尋標籤…' }"
                />
                <template #hint>
                  <ULink to="/admin/tags" target="_blank" class="text-xs">管理標籤</ULink>
                </template>
              </UFormField>
            </div>
          </div>

          <!-- 封面圖 -->
          <UFormField name="cover_image" label="封面圖片">
            <UInput v-model="state.cover_image" class="w-full font-mono" :placeholder="coverExample" />

            <template #help>
              <div class="space-y-1 text-xs">
                <p>請先將圖片上傳至 S3，再填入檔案在 bucket 中的完整路徑（含副檔名）：</p>
                <ul class="list-disc space-y-0.5 pl-4">
                  <li>不含網域、開頭不加「/」</li>
                  <li>
                    例如 <code class="text-highlighted">{{ coverExample }}</code>
                  </li>
                  <li>留空表示不使用封面</li>
                </ul>
              </div>
            </template>

            <div class="border-default bg-elevated/50 mt-3 aspect-video overflow-hidden rounded-lg border">
              <img
                v-if="coverUrl && !coverLoadFailed"
                :src="coverUrl"
                alt="封面預覽"
                class="h-full w-full object-cover"
                @error="coverLoadFailed = true"
              />
              <div v-else class="text-muted flex h-full flex-col items-center justify-center gap-1 p-4 text-center">
                <UIcon :name="coverLoadFailed ? 'i-lucide-image-off' : 'i-lucide-image'" class="size-6" />
                <span class="text-xs">
                  <template v-if="coverLoadFailed">找不到圖片，請確認路徑是否正確</template>
                  <template v-else-if="!s3Base && state.cover_image">未設定 NUXT_PUBLIC_S3_BASE，無法預覽</template>
                  <template v-else>封面預覽</template>
                </span>
              </div>
            </div>
            <p v-if="coverUrl" class="text-dimmed mt-1 truncate text-xs" :title="coverUrl">{{ coverUrl }}</p>
          </UFormField>
        </div>

        <!-- 內文 -->
        <UFormField name="content" label="內文（Markdown）" required>
          <template #hint>
            <UTabs v-model="editorMode" :items="editorModes" :content="false" size="xs" variant="pill" />
          </template>

          <div
            class="mt-1 grid h-[75vh] min-h-96 gap-4"
            :class="{ 'grid-rows-2 lg:grid-cols-2 lg:grid-rows-1': editorMode === 'split' }"
          >
            <textarea
              v-show="editorMode !== 'preview'"
              v-model="state.content"
              class="border-default bg-default text-default focus:ring-primary h-full w-full resize-none rounded-lg border p-4 font-mono text-sm leading-relaxed focus:ring-2 focus:outline-none"
              placeholder="# 從這裡開始撰寫文章…"
              spellcheck="false"
              @keydown.tab.exact.prevent="onEditorTab"
            />

            <div
              v-show="editorMode !== 'edit'"
              class="border-default h-full overflow-y-auto rounded-lg border px-6 py-4"
            >
              <ArticleContent v-if="previewContent.trim()" :value="previewContent" />
              <p v-else class="text-dimmed text-sm">預覽會顯示在這裡</p>
            </div>
          </div>
        </UFormField>
      </UForm>

      <UModal
        v-model:open="trashModalOpen"
        title="移至垃圾桶"
        :description="`確定要將「${state.title}」移至垃圾桶嗎？之後可以在垃圾桶中還原。`"
      >
        <template #footer>
          <div class="flex w-full justify-end gap-2">
            <UButton color="neutral" variant="ghost" label="取消" @click="trashModalOpen = false" />
            <UButton color="error" label="移至垃圾桶" :loading="trashing" @click="confirmTrash" />
          </div>
        </template>
      </UModal>
    </template>
  </UDashboardPanel>
</template>
