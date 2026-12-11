export type UserProfile = {
  username: string
  email: string
  phone_country: string
  phone_number: string
  avatar: string
  created_at: string
}

export type UpdateProfileReq = Partial<Pick<UserProfile, 'username' | 'phone_country' | 'phone_number'>>

export type ChangeEmailFinishData = {
  email: string
}

/** POST /user/totp/reset/begin */
export type TotpResetBeginData = {
  totp_qr: string
  totp_secret: string
}

/** POST /user/totp/reset/finish */
export type TotpResetFinishData = {
  recovery_codes: string[]
}

/** 驗證器傳輸方式 */
export type PasskeyTransport = 'usb' | 'nfc' | 'ble' | 'internal' | 'hybrid' | (string & {})

/** GET /passkey 列表項目；時間格式為 `YYYY-MM-DD HH:mm:ss` */
export type Passkey = {
  id: number
  name: string
  synced: boolean
  transports: PasskeyTransport[] | null
  created_at: string | null
  last_used_at: string | null
}

/** GET /passkey */
export type PasskeyListData = {
  passkeys: Passkey[] | null
}

/** POST /passkey/register/begin；`publicKey` 傳入 `PublicKeyCredential.parseCreationOptionsFromJSON()` */
export type PasskeyRegisterBeginData = {
  publicKey: PublicKeyCredentialCreationOptionsJSON
}

/** PATCH /passkey/{id} */
export type PasskeyUpdateData = {
  id: number
  name: string
}

/** DELETE /passkey/{id} */
export type PasskeyDeleteData = {
  id: number
}
