export type LoginData = object

export type AuthUser = {
  username: string
  email: string
  role: string
  avatar: string
}

export type BeginRegisterData = {
  session_id: string
  totp_qr: string
  totp_secret: string
}

export type FinishRegisterData = {
  recovery_codes: string[]
}
