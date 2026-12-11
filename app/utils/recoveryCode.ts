import * as z from 'zod'

/** 剩餘復原碼 ≤ 此數量時提醒重設驗證器以取得新的復原碼 */
export const RECOVERY_CODES_WARN_THRESHOLD = 3

/**
 * 剩餘復原碼 ≤ 此數量時強烈提醒：驗證器遺失時要用 2 組（登入 1 組 + 重設驗證器重新驗證 1 組），
 * 只剩 1 組時一旦遺失驗證器就無法重設，帳號將無法復原
 */
export const RECOVERY_CODES_DANGER_THRESHOLD = 1

/** 復原碼格式 xxxx-xxxx */
export const RECOVERY_CODE_PATTERN = /^[0-9a-z]{4}[-\s]?[0-9a-z]{4}$/i

/** 復原碼欄位的 zod schema（會去除前後空白） */
export const recoveryCodeSchema = z
  .string()
  .trim()
  .min(1, '請輸入復原碼')
  .regex(RECOVERY_CODE_PATTERN, '復原碼格式為 xxxx-xxxx')
