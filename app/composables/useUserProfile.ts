import type { ApiResp } from '~~/types/api/common'
import type { UserProfile } from '~~/types/api/user'

/**
 * 目前登入者的個人資料，設定頁共用同一個 key。
 * 更新成功後直接寫回 `data`，不必重新請求。
 */
export function useUserProfile() {
  const { $api } = useNuxtApp()
  return useAsyncData<UserProfile>('user-profile', async () => {
    const resp = await $api<ApiResp<UserProfile>>('/user/profile')
    return resp.data
  })
}
