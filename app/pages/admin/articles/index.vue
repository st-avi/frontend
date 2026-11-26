<script setup lang="ts">
import type { DropdownMenuItem, TableColumn, TabsItem } from '@nuxt/ui'
import type { ApiResp } from '~~/types/api/common'
import type { AdminArticle, AdminArticleListItem, AdminArticles, ArticleStatus } from '~~/types/api/admin'

definePageMeta({
  layout: 'dashboard',
  middleware: ['admin'],
})

useHead({ title: '文章管理' })

const PAGE_SIZE = 20

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { $api } = useNuxtApp()

type StatusFilter = 'all' | ArticleStatus

const statusTabs: TabsItem[] = [
  { label: '全部', value: 'all', icon: 'i-lucide-files' },
  { label: ARTICLE_STATUS.draft.label, value: 'draft', icon: ARTICLE_STATUS.draft.icon },
  { label: ARTICLE_STATUS.published.label, value: 'published', icon: ARTICLE_STATUS.published.icon },
  { label: ARTICLE_STATUS.trashed.label, value: 'trashed', icon: ARTICLE_STATUS.trashed.icon },
]

const statusFilter = computed<StatusFilter>({
  get: () => {
    const value = route.query.status
    return value === 'draft' || value === 'published' || value === 'trashed' ? value : 'all'
  },
  set: (value) => {
    router.replace({ query: { ...route.query, status: value === 'all' ? undefined : value, page: undefined } })
  },
})

const page = computed<number>({
  get: () => Math.max(1, Number(route.query.page) || 1),
  set: (value) => {
    router.replace({ query: { ...route.query, page: value > 1 ? value : undefined } })
  },
})

const { data, status, error, refresh } = await useAsyncData<AdminArticles>(
  'admin-articles',
  async () => {
    const resp = await $api<ApiResp<AdminArticles>>('/admin/articles', {
      query: {
        status: statusFilter.value === 'all' ? undefined : statusFilter.value,
        page: page.value,
        size: PAGE_SIZE,
      },
    })
    return resp.data
  },
  { watch: [statusFilter, page], default: () => ({ list: [], total: 0 }) },
)

const articles = computed(() => data.value.list ?? [])

// 表格
const columns: TableColumn<AdminArticleListItem>[] = [
  { accessorKey: 'title', header: '標題' },
  { accessorKey: 'category', header: '系列' },
  { accessorKey: 'status', header: '狀態' },
  { accessorKey: 'published_at', header: '發佈時間' },
  { accessorKey: 'updated_at', header: '更新時間' },
  { id: 'actions', meta: { class: { td: 'text-right w-0' } } },
]

const rowActions = (article: AdminArticleListItem): DropdownMenuItem[][] => {
  const groups: DropdownMenuItem[][] = [
    [{ label: '編輯', icon: 'i-lucide-pencil', to: `/admin/articles/${article.id}` }],
  ]

  if (article.status === 'published') {
    groups[0]!.push({
      label: '檢視前台',
      icon: 'i-lucide-external-link',
      to: `/articles/${article.slug}`,
      target: '_blank',
    })
  }

  if (article.status === 'trashed') {
    groups.push([{ label: '還原為草稿', icon: 'i-lucide-undo-2', onSelect: () => restoreArticle(article) }])
  } else {
    groups.push([
      { label: '移至垃圾桶', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => (trashTarget.value = article) },
    ])
  }

  return groups
}

// 移至垃圾桶
const trashTarget = ref<AdminArticleListItem | null>(null)
const trashModalOpen = computed({
  get: () => trashTarget.value !== null,
  set: (value) => {
    if (!value) trashTarget.value = null
  },
})
const trashing = ref(false)

const confirmTrash = async () => {
  if (!trashTarget.value) return
  trashing.value = true
  try {
    await $api(`/admin/article/${trashTarget.value.id}`, { method: 'DELETE' })
    toast.add({ title: '文章已移至垃圾桶', color: 'success' })
    trashTarget.value = null
    await refresh()
  } catch (err) {
    toast.add({ title: getApiErrorMessage(err, '刪除失敗'), color: 'error' })
  } finally {
    trashing.value = false
  }
}

// 還原成草稿
const restoreArticle = async (item: AdminArticleListItem) => {
  try {
    const resp = await $api<ApiResp<AdminArticle>>(`/admin/article/${item.id}`)
    await $api(`/admin/article/${item.id}`, { method: 'PUT', body: toArticleReq(resp.data, 'draft') })
    toast.add({ title: '文章已還原為草稿', color: 'success' })
    await refresh()
  } catch (err) {
    toast.add({ title: getApiErrorMessage(err, '還原失敗'), color: 'error' })
  }
}
</script>

<template>
  <UDashboardPanel id="admin-articles">
    <template #header>
      <UDashboardNavbar title="文章管理">
        <template #right>
          <UButton icon="i-lucide-plus" label="新增文章" to="/admin/articles/new" />
        </template>
      </UDashboardNavbar>

      <UDashboardToolbar>
        <template #left>
          <UTabs v-model="statusFilter" :items="statusTabs" :content="false" size="sm" variant="link" />
        </template>
      </UDashboardToolbar>
    </template>

    <template #body>
      <UAlert
        v-if="error"
        color="error"
        variant="soft"
        icon="i-lucide-circle-alert"
        title="文章載入失敗"
        :description="getApiErrorMessage(error)"
      />

      <template v-else>
        <UTable sticky :data="articles" :columns="columns" :loading="status === 'pending'">
          <template #title-cell="{ row }">
            <div class="flex min-w-0 flex-col">
              <ULink :to="`/admin/articles/${row.original.id}`" class="text-highlighted truncate font-medium">
                {{ row.original.title }}
              </ULink>
              <span class="text-muted truncate font-mono text-xs">{{ row.original.slug }}</span>
            </div>
          </template>

          <template #category-cell="{ row }">
            <span v-if="row.original.category">{{ row.original.category }}</span>
            <span v-else class="text-dimmed">—</span>
          </template>

          <template #status-cell="{ row }">
            <UBadge
              :color="ARTICLE_STATUS[row.original.status].color"
              :label="ARTICLE_STATUS[row.original.status].label"
              variant="subtle"
            />
          </template>

          <template #published_at-cell="{ row }">
            <span class="text-muted whitespace-nowrap">{{ formatDateTime(row.original.published_at) }}</span>
          </template>

          <template #updated_at-cell="{ row }">
            <span class="text-muted whitespace-nowrap">{{ formatDateTime(row.original.updated_at) }}</span>
          </template>

          <template #actions-cell="{ row }">
            <UDropdownMenu :items="rowActions(row.original)" :content="{ align: 'end' }">
              <UButton icon="i-lucide-ellipsis-vertical" color="neutral" variant="ghost" aria-label="操作" />
            </UDropdownMenu>
          </template>

          <template #empty>
            <div class="text-muted py-6 text-center">目前沒有文章</div>
          </template>
        </UTable>

        <div v-if="data.total > PAGE_SIZE" class="border-default flex justify-center border-t pt-4">
          <UPagination v-model:page="page" :total="data.total" :items-per-page="PAGE_SIZE" />
        </div>
      </template>

      <UModal
        v-model:open="trashModalOpen"
        title="移至垃圾桶"
        :description="`確定要將「${trashTarget?.title ?? ''}」移至垃圾桶嗎？之後可以在垃圾桶中還原。`"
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
