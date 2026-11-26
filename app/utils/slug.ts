import * as z from 'zod'

export const SLUG_PATTERN = /^[a-z0-9-]+$/

export const slugSchema = (max: number) =>
  z.string().trim().min(1, '請輸入 Slug').max(max).regex(SLUG_PATTERN, '僅限小寫英文、數字與連字號（-）')
