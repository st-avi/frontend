import type { AdminArticle, AdminArticleReq, ArticleStatus } from '~~/types/api/admin'

export const ARTICLE_STATUS: Record<
  ArticleStatus,
  { label: string; color: 'neutral' | 'success' | 'error'; icon: string }
> = {
  draft: { label: '草稿', color: 'neutral', icon: 'i-lucide-pencil-line' },
  published: { label: '已發佈', color: 'success', icon: 'i-lucide-circle-check' },
  trashed: { label: '垃圾桶', color: 'error', icon: 'i-lucide-trash-2' },
}

/** 將後台文章轉為編輯 API 的 request body */
export function toArticleReq(article: AdminArticle, status: AdminArticleReq['status']): AdminArticleReq {
  return {
    title: article.title,
    slug: article.slug,
    summary: article.summary ?? '',
    content: article.content,
    cover_image: article.cover_image ?? '',
    category_id: article.category_id ?? 0,
    tag_ids: article.tag_ids ?? [],
    status,
  }
}

/** API 時間格式為 `YYYY-MM-DD HH:mm:ss`，列表只顯示到分鐘 */
export function formatDateTime(value?: string | null): string {
  return value ? value.slice(0, 16) : '—'
}
