export interface ToolMeta {
  slug: string
  title: string
  description: string
  icon: string
}

export const tools: ToolMeta[] = [
  {
    slug: 'qrcode',
    title: 'QRCode 產生器',
    description: '文字或網址轉 QR Code，可調整尺寸、顏色與容錯等級，下載 PNG / SVG',
    icon: 'i-lucide-qr-code',
  },
  {
    slug: 'base64-image',
    title: 'Base64 ↔ 圖片',
    description: 'Base64 還原成圖片預覽下載，或將圖片轉成 Base64',
    icon: 'i-lucide-image',
  },
  {
    slug: 'unicode',
    title: 'Unicode 轉換',
    description: '\\uXXXX、\\u{...}、&#x...; 與文字互相轉換',
    icon: 'i-lucide-languages',
  },
  {
    slug: 'url-codec',
    title: 'URL 編碼／解碼',
    description: 'URI / URIComponent 編碼與解碼，並可解析 query string',
    icon: 'i-lucide-link',
  },
  {
    slug: 'json',
    title: 'JSON 格式化',
    description: '格式化、壓縮與驗證 JSON，錯誤會標示行列位置',
    icon: 'i-lucide-braces',
  },
  {
    slug: 'diff',
    title: '文字比對',
    description: '比較兩段文字的差異，行級與字元級高亮，並排或合併檢視',
    icon: 'i-lucide-git-compare',
  },
]

export const getTool = (slug: string) => tools.find((tool) => tool.slug === slug)
