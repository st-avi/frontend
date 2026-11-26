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
