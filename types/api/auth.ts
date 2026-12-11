export type LoginData = {
  used_recovery_code: boolean
  recovery_codes_remaining: number
}

export type AuthUser = {
  username: string
  email: string
  role: string
  avatar: string
  recovery_codes_remaining: number
}

export type BeginRegisterData = {
  session_id: string
  totp_qr: string
  totp_secret: string
}

export type FinishRegisterData = {
  recovery_codes: string[]
}

export type PasskeyLoginBeginData = {
  publicKey: PublicKeyCredentialRequestOptionsJSON
}
