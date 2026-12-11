import * as z from 'zod'
import { passwordSchema } from './password'
import { recoveryCodeSchema } from './recoveryCode'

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

/**
 * 第二個驗證因素：驗證器 TOTP 或復原碼。
 * 只有「重設驗證器」流程可改用復原碼（驗證器遺失時拿不到 TOTP），其他重新驗證維持只收 TOTP。
 */
export type ReauthFactor = 'totp' | 'recovery'

/** 可改用復原碼的重新驗證欄位值 */
export type ReauthWithRecoveryValue = ReauthValue & {
  factor: ReauthFactor
  recovery_code: string
}

export const createReauthWithRecoveryValue = (): ReauthWithRecoveryValue => ({
  ...createReauthValue(),
  factor: 'totp',
  recovery_code: '',
})

/** 可改用復原碼的重新驗證 schema：依 `factor` 只驗證 TOTP 或復原碼其中一項 */
export const reauthWithRecoverySchema = z.discriminatedUnion('factor', [
  z.object({ factor: z.literal('totp'), ...reauthShape }),
  z.object({ factor: z.literal('recovery'), password: reauthShape.password, recovery_code: recoveryCodeSchema }),
])

export type ReauthWithRecoveryOutput = z.output<typeof reauthWithRecoverySchema>

/** 轉成 API body：`totp` 與 `recovery_code` 二擇一 */
export const toReauthWithRecoveryBody = (
  data: ReauthWithRecoveryOutput,
): { password: string; totp: string } | { password: string; recovery_code: string } =>
  data.factor === 'totp'
    ? { password: data.password, totp: data.totp }
    : { password: data.password, recovery_code: data.recovery_code }

/** 帶此 query 進入 `/settings/security` 時會直接開啟重設驗證器流程（登入頁「驗證器遺失了？立即重設」） */
export const RESET_TOTP_QUERY = { key: 'reset', value: 'totp' } as const
