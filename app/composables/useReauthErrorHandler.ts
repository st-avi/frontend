/**
 * 處理重新驗證 API 的錯誤：顯示 toast，session 失效時導向登入頁。
 *
 * 回傳錯誤種類，讓呼叫端決定後續（例如 `invalid` 時清空 TOTP、`locked` 時停用送出按鈕）。
 * 401 的 refresh / 清除 auth state 由 `plugins/api.ts` 處理，這裡不重複清除，只負責導頁。
 */
export function useReauthErrorHandler() {
  const toast = useToast()
  const route = useRoute()

  return async (error: unknown, title = '驗證失敗'): Promise<ReauthErrorKind> => {
    const { kind, message } = getReauthError(error)

    if (kind === 'session-expired') {
      toast.add({ title: '登入狀態已失效', description: '請重新登入後再試一次', color: 'warning' })
      await navigateTo({ path: '/login', query: { redirect: route.fullPath } }, { replace: true })
      return kind
    }

    toast.add({ title, description: message, color: kind === 'unknown' ? 'warning' : 'error' })
    return kind
  }
}
