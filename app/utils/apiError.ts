import type { FetchError } from 'ofetch'

/** 取得 API 錯誤的 HTTP 狀態碼 */
export function getApiErrorStatus(error: unknown): number | undefined {
  const err = error as FetchError | undefined
  return err?.statusCode ?? err?.response?.status
}

/** 取得 API 回傳的錯誤訊息 */
export function getApiErrorMessage(error: unknown, fallback = '發生未知錯誤，請稍後再試'): string {
  const err = error as FetchError<{ message?: string }> | undefined
  return err?.data?.message || fallback
}

export type ReauthErrorKind = 'invalid' | 'locked' | 'session-expired' | 'unknown'

/**
 * 解析重新驗證（密碼 + TOTP）相關 API 的錯誤。
 *
 * - 422：密碼或 TOTP 錯誤（以後端 message 為準）
 * - 429：錯誤次數過多被暫時鎖定
 * - 401：session 已失效。`plugins/api.ts` 已自動 refresh 並重試一次，
 *   走到這裡代表 refresh 也失敗，auth state 已被清空；只剩導向登入頁需要處理（見 `useReauthErrorHandler`）
 */
export function getReauthError(error: unknown): { kind: ReauthErrorKind; message: string } {
  switch (getApiErrorStatus(error)) {
    case 422:
      return { kind: 'invalid', message: getApiErrorMessage(error, '密碼或 TOTP 錯誤') }
    case 429:
      return { kind: 'locked', message: '嘗試次數過多，請 15 分鐘後再試' }
    case 401:
      return { kind: 'session-expired', message: '登入狀態已失效，請重新登入' }
    default:
      return { kind: 'unknown', message: getApiErrorMessage(error) }
  }
}

/** 重新驗證錯誤的顯示訊息 */
export function reauthErrorMessage(error: unknown): string {
  return getReauthError(error).message
}
