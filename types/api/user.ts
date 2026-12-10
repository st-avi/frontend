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
