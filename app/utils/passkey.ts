// 每位使用者最多可註冊的通行密鑰數量
export const PASSKEY_MAX_PER_USER = 10

// Passkey 名稱長度上限
export const PASSKEY_NAME_MAX_LENGTH = 64

// 瀏覽器是否支援以 JSON 形式註冊通行密鑰
export function isPasskeyRegistrationSupported(): boolean {
  if (typeof window === 'undefined' || !window.isSecureContext) return false
  if (typeof window.PublicKeyCredential !== 'function') return false
  return (
    typeof PublicKeyCredential.parseCreationOptionsFromJSON === 'function' &&
    typeof PublicKeyCredential.prototype.toJSON === 'function' &&
    typeof navigator.credentials?.create === 'function'
  )
}

// 瀏覽器是否支援以 JSON 形式使用通行密鑰登入
export function isPasskeyLoginSupported(): boolean {
  if (typeof window === 'undefined' || !window.isSecureContext) return false
  if (typeof window.PublicKeyCredential !== 'function') return false
  return (
    typeof PublicKeyCredential.parseRequestOptionsFromJSON === 'function' &&
    typeof PublicKeyCredential.prototype.toJSON === 'function' &&
    typeof navigator.credentials?.get === 'function'
  )
}

/**
 * 解析 `navigator.credentials.create()` / `get()` 的錯誤。
 * 回傳 `null` 代表使用者取消（或逾時），不需要提示。
 */
export function getWebAuthnErrorMessage(
  error: unknown,
  fallback = '建立通行密鑰時發生錯誤，請稍後再試',
): string | null {
  const name = error instanceof DOMException || error instanceof Error ? error.name : ''
  switch (name) {
    // 使用者取消、逾時或關閉系統對話框，瀏覽器都回 NotAllowedError
    case 'NotAllowedError':
    case 'AbortError':
      return null
    // excludeCredentials 命中：這個驗證器已經註冊過
    case 'InvalidStateError':
      return '此裝置或安全金鑰已經註冊過通行密鑰'
    case 'NotSupportedError':
      return '此裝置不支援所需的通行密鑰類型'
    case 'SecurityError':
      return '目前的網址無法使用通行密鑰'
    default:
      return fallback
  }
}

const TRANSPORT_LABELS: Record<string, string> = {
  internal: '此裝置',
  hybrid: '手機 / 跨裝置',
  usb: 'USB',
  nfc: 'NFC',
  ble: '藍牙',
}

// 驗證器傳輸方式的顯示文字
export function formatPasskeyTransports(transports?: string[] | null): string {
  return (transports ?? []).map((t) => TRANSPORT_LABELS[t] ?? t).join('、')
}
