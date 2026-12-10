import * as z from 'zod'

/** 密碼規則說明 */
export const PASSWORD_RULE_HINT = '12 ~ 18 個字元，需包含大寫字母、小寫字母、數字與特殊符號'

/** 密碼規則（新舊密碼一致） */
export const passwordSchema = z
  .string()
  .min(12, '密碼至少需要 12 個字元')
  .max(18, '密碼最多 18 個字元')
  .regex(/^\S+$/, '密碼不可包含空白')
  .regex(/[a-z]/, '密碼需包含小寫字母')
  .regex(/[A-Z]/, '密碼需包含大寫字母')
  .regex(/\d/, '密碼需包含數字')
  .regex(/[^a-zA-Z0-9]/, '密碼需包含特殊符號')

/** 使用者名稱規則 */
export const usernameSchema = z.string().trim().min(3, '使用者名稱至少 3 個字元').max(40, '使用者名稱最多 40 個字元')
