import * as z from 'zod'

export type PhoneCountry = { label: string; value: string }

/** 電話國碼下拉選單 */
export const PHONE_COUNTRIES: PhoneCountry[] = [
  { label: '台灣 +886', value: '+886' },
  { label: '香港 +852', value: '+852' },
  { label: '澳門 +853', value: '+853' },
  { label: '中國 +86', value: '+86' },
  { label: '日本 +81', value: '+81' },
  { label: '韓國 +82', value: '+82' },
  { label: '新加坡 +65', value: '+65' },
  { label: '馬來西亞 +60', value: '+60' },
  { label: '美國 / 加拿大 +1', value: '+1' },
]

export const DEFAULT_PHONE_COUNTRY = '+886'

/**
 * 正規化電話號碼：去除前後空白與開頭的 0（國內長途字首）
 * 國碼與號碼分開存，號碼要存國際格式，例如台灣 0912345678 → 912345678（+886 912345678）
 */
export const normalizePhoneNumber = (phone: string) => phone.trim().replace(/^0+/, '')

/** 電話號碼輸入欄位的提示 */
export const PHONE_NUMBER_HINT = '不需輸入開頭的 0，例如 0912345678 請輸入 912345678'

/** 電話號碼（選填）：只能是數字，最多 20 碼，不可全是 0 */
export const phoneNumberSchema = z
  .string()
  .trim()
  .regex(/^\d{0,20}$/, '電話號碼只能包含數字，最多 20 碼')
  .refine((v) => v === '' || normalizePhoneNumber(v) !== '', '電話號碼格式錯誤')
  .transform(normalizePhoneNumber)
