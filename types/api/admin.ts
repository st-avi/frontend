export type AdminUser = {
  id: number
  username: string
  email: string
  phone_country: string
  phone_number: string
  role: string
  avatar: string
}

export type AdminUsers = {
  users: AdminUser[]
}

export type ArticleStatus = 'draft' | 'published' | 'trashed'

export type AdminArticleListItem = {
  id: number
  title: string
  slug: string
  status: ArticleStatus
  category: string
  category_slug: string
  published_at: string | null
  updated_at: string
}

export type AdminArticles = {
  list: AdminArticleListItem[]
  total: number
}

export type AdminArticle = {
  id: number
  title: string
  slug: string
  summary: string
  content: string
  cover_image: string
  category_id: number
  tag_ids: number[]
  status: ArticleStatus
  published_at: string | null
  created_at: string
  updated_at: string
}

export type AdminArticleReq = {
  title: string
  slug: string
  summary: string
  content: string
  cover_image: string
  category_id: number
  tag_ids: number[]
  status: Exclude<ArticleStatus, 'trashed'>
}

export type AdminArticleSaved = {
  id: number
  slug: string
}

export type AdminTaxonomy = {
  id: number
  name: string
  slug: string
  article_count: number
}

export type AdminTaxonomyReq = {
  name: string
  slug: string
}

export type AdminCategories = {
  categories: AdminTaxonomy[]
}

export type AdminTags = {
  tags: AdminTaxonomy[]
}
