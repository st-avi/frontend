import type { ApiResp } from '~~/types/api/common'
import type { AdminCategories, AdminTags, AdminTaxonomy } from '~~/types/api/admin'

export type TaxonomyKind = 'category' | 'tag'

export const TAXONOMY_CONFIG = {
  category: {
    label: '系列',
    icon: 'i-lucide-library',
    listPath: '/admin/categories',
    itemPath: '/admin/category',
    frontPath: '/categories',
  },
  tag: {
    label: '標籤',
    icon: 'i-lucide-tags',
    listPath: '/admin/tags',
    itemPath: '/admin/tag',
    frontPath: '/tags',
  },
} as const

export function useAdminTaxonomy(kind: TaxonomyKind) {
  const { $api } = useNuxtApp()
  const config = TAXONOMY_CONFIG[kind]

  return useAsyncData<AdminTaxonomy[]>(
    `admin-${kind}-list`,
    async () => {
      if (kind === 'category') {
        const resp = await $api<ApiResp<AdminCategories>>(config.listPath)
        return resp.data.categories ?? []
      }
      const resp = await $api<ApiResp<AdminTags>>(config.listPath)
      return resp.data.tags ?? []
    },
    { default: () => [] },
  )
}
