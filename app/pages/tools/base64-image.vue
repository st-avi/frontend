<script setup lang="ts">
import { useEventListener } from '@vueuse/core'

const SIGNATURES: { mime: string; test: (b: Uint8Array) => boolean }[] = [
  { mime: 'image/png', test: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/gif', test: (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 },
  {
    mime: 'image/webp',
    test: (b) => b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
  { mime: 'image/bmp', test: (b) => b[0] === 0x42 && b[1] === 0x4d },
  { mime: 'image/x-icon', test: (b) => b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0 },
  {
    mime: 'image/avif',
    test: (b) => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 && b[8] === 0x61 && b[9] === 0x76,
  },
]

const EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/bmp': 'bmp',
  'image/x-icon': 'ico',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
}

const extensionOf = (mime: string) => EXTENSIONS[mime] ?? 'bin'

interface Base64Image {
  mime: string
  dataUrl: string
  size: number // 解碼後的位元組數
}

/** 解析 base64（可含 data:image/...;base64, 前綴、換行、URL-safe 字元） */
const parseBase64Image = (input: string): Base64Image => {
  let text = input.trim()
  let declaredMime = ''
  const prefix = text.match(/^data:([^;,]+)?(?:;[^,]*)?,/i)
  if (prefix) {
    declaredMime = prefix[1] ?? ''
    text = text.slice(prefix[0].length)
  }
  text = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  while (text.length % 4) text += '='

  let binary: string
  try {
    binary = atob(text)
  } catch {
    throw new Error('不是有效的 Base64 內容')
  }

  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  let mime = SIGNATURES.find((s) => s.test(bytes))?.mime
  if (!mime) {
    const head = new TextDecoder().decode(bytes.slice(0, 512)).trimStart()
    if (/^(<\?xml|<svg)/i.test(head)) mime = 'image/svg+xml'
  }
  mime ??= declaredMime.startsWith('image/') ? declaredMime : ''
  if (!mime) throw new Error('解碼成功，但看起來不是支援的圖片格式')

  return { mime, dataUrl: `data:${mime};base64,${text}`, size: bytes.length }
}

const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

const readFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('讀取檔案失敗'))
    reader.readAsDataURL(file)
  })

const action = ref<'toImage' | 'toBase64'>('toImage')
const actionItems = [
  { label: 'Base64 → 圖片', value: 'toImage' },
  { label: '圖片 → Base64', value: 'toBase64' },
]

// Base64 → 圖片
const input = ref('')
const decoded = computed(() => {
  if (!input.value.trim()) return { image: null, error: '' }
  try {
    return { image: parseBase64Image(input.value), error: '' }
  } catch (e) {
    return { image: null, error: e instanceof Error ? e.message : '解析失敗' }
  }
})

const downloadName = computed(() => `image.${extensionOf(decoded.value.image?.mime ?? '')}`)

// 圖片 → Base64
const fieldUi = { labelWrapper: 'min-h-8' }
const withPrefix = ref(true)
const fileInfo = ref<{ name: string; type: string; size: number; dataUrl: string } | null>(null)
const fileError = ref('')

const selectedFile = ref<File | null>(null)
watch(selectedFile, (file) => {
  if (file) onFile(file)
})

// UFileUpload 不支援貼上，另外監聽剪貼簿中的圖片
useEventListener('paste', (e: ClipboardEvent) => {
  if (action.value !== 'toBase64') return
  const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'))
  if (file) selectedFile.value = file
})

const onFile = async (file: File) => {
  fileError.value = ''
  if (!file.type.startsWith('image/')) {
    fileError.value = '請選擇圖片檔案'
    return
  }
  try {
    fileInfo.value = { name: file.name, type: file.type, size: file.size, dataUrl: await readFileAsDataUrl(file) }
  } catch (e) {
    fileError.value = e instanceof Error ? e.message : '讀取失敗'
  }
}

const base64Output = computed(() => {
  const url = fileInfo.value?.dataUrl ?? ''
  return withPrefix.value ? url : url.slice(url.indexOf(',') + 1)
})
</script>

<template>
  <ToolLayout slug="base64-image">
    <UTabs v-model="action" :items="actionItems" :content="false" size="sm" class="w-fit" />

    <template v-if="action === 'toImage'">
      <div class="grid gap-4 md:grid-cols-2">
        <UFormField label="Base64 內容" help="可含或不含 data:image/...;base64, 前綴">
          <UTextarea v-model="input" class="w-full" :ui="{ base: 'h-80 resize-none font-mono' }" />
        </UFormField>

        <UFormField label="預覽">
          <div
            class="border-default bg-elevated/30 flex h-80 flex-col items-center justify-center gap-3 rounded-lg border p-4"
          >
            <template v-if="decoded.image">
              <img :src="decoded.image.dataUrl" alt="預覽" class="min-h-0 max-w-full flex-1 rounded object-contain" />
              <p class="text-muted shrink-0 text-sm">
                {{ decoded.image.mime }} · {{ formatBytes(decoded.image.size) }}
              </p>
              <UButton
                :href="decoded.image.dataUrl"
                :download="downloadName"
                icon="i-lucide-download"
                size="sm"
                as="a"
                class="shrink-0"
              >
                下載圖片
              </UButton>
            </template>
            <p v-else class="text-muted text-sm">貼上 Base64 後會在這裡顯示圖片</p>
          </div>
        </UFormField>
      </div>

      <UAlert v-if="decoded.error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="decoded.error" />
    </template>

    <template v-else>
      <UFileUpload
        v-model="selectedFile"
        accept="image/*"
        :preview="false"
        icon="i-lucide-upload"
        label="拖放圖片到這裡，或點擊選擇檔案"
        description="也可以直接 Ctrl+V / ⌘+V 貼上剪貼簿中的圖片"
        class="min-h-40 w-full"
      />
      <UAlert v-if="fileError" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="fileError" />

      <div v-if="fileInfo" class="grid gap-4 md:grid-cols-2">
        <UFormField label="預覽" :ui="fieldUi">
          <div
            class="border-default bg-elevated/30 flex h-80 flex-col items-center justify-center gap-3 rounded-lg border p-4"
          >
            <img :src="fileInfo.dataUrl" alt="預覽" class="min-h-0 max-w-full flex-1 rounded object-contain" />
            <p class="text-muted max-w-full shrink-0 truncate text-sm">
              {{ fileInfo.name }} · {{ fileInfo.type }} · {{ formatBytes(fileInfo.size) }}
            </p>
          </div>
        </UFormField>

        <UFormField label="Base64 輸出" :ui="fieldUi">
          <template #hint>
            <div class="flex items-center gap-3">
              <UCheckbox v-model="withPrefix" label="包含 data:URL 前綴" />
              <ToolCopyButton :text="base64Output" />
            </div>
          </template>
          <UTextarea :model-value="base64Output" readonly class="w-full" :ui="{ base: 'h-80 resize-none font-mono' }" />
        </UFormField>
      </div>
    </template>
  </ToolLayout>
</template>
