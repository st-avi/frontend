import * as z from 'zod'
import { passwordSchema } from './password'

/** 重新驗證欄位的值 */
export type ReauthValue = {
  password: string
  totp: string
}

export const createReauthValue = (): ReauthValue => ({ password: '', totp: '' })

/** 重新驗證欄位的 zod shape */
export const reauthShape = {
  password: z.string().min(1, '請輸入目前的密碼').pipe(passwordSchema),
  totp: z.string().regex(/^\d{6}$/, '請輸入驗證器 App 顯示的 6 位數'),
}

export const reauthSchema = z.object(reauthShape)
