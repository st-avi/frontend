<script setup lang="ts">
import { watchDebounced } from '@vueuse/core'

type Level = 'L' | 'M' | 'Q' | 'H'

const text = ref('https://stavi.tw')
const size = ref(300)
const margin = ref(2)
const level = ref<Level>('M')
const dark = ref('#000000')
const light = ref('#ffffff')
const transparent = ref(false)

const levelItems = [
  { label: 'L（7%）', value: 'L' },
  { label: 'M（15%）', value: 'M' },
  { label: 'Q（25%）', value: 'Q' },
  { label: 'H（30%）', value: 'H' },
]

const SIZE_MIN = 64
const SIZE_MAX = 2048
const MARGIN_MIN = 0
const MARGIN_MAX = 20

const rangeError = (value: unknown, label: string, min: number, max: number) => {
  if (typeof value !== 'number' || !Number.isInteger(value)) return `${label}必須是整數`
  if (value < min || value > max) return `${label}必須介於 ${min} ~ ${max}`
  return ''
}
const sizeError = computed(() => rangeError(size.value, '尺寸', SIZE_MIN, SIZE_MAX))
const marginError = computed(() => rangeError(margin.value, '邊距', MARGIN_MIN, MARGIN_MAX))
const hasSettingError = computed(() => !!sizeError.value || !!marginError.value)

const pngUrl = ref('')
const svgText = ref('')
const error = ref('')

let seq = 0
const generate = async () => {
  const current = ++seq
  if (!text.value || hasSettingError.value) {
    pngUrl.value = ''
    svgText.value = ''
    error.value = ''
    return
  }
  try {
    const QRCode = (await import('qrcode')).default
    const options = {
      width: size.value,
      margin: margin.value,
      errorCorrectionLevel: level.value,
      color: { dark: dark.value, light: transparent.value ? '#00000000' : light.value },
    }
    const [png, svg] = await Promise.all([
      QRCode.toDataURL(text.value, options),
      QRCode.toString(text.value, { ...options, type: 'svg' }),
    ])
    if (current !== seq) return
    pngUrl.value = png
    svgText.value = svg
    error.value = ''
  } catch {
    if (current !== seq) return
    pngUrl.value = ''
    svgText.value = ''
    error.value = '內容過長，無法產生 QR Code，請縮短內容或降低容錯等級'
  }
}

watchDebounced([text, size, margin, level, dark, light, transparent], generate, { debounce: 150, immediate: true })

const svgUrl = ref('')
watch(svgText, (value, _old, onCleanup) => {
  if (!value) {
    svgUrl.value = ''
    return
  }
  const url = URL.createObjectURL(new Blob([value], { type: 'image/svg+xml' }))
  svgUrl.value = url
  onCleanup(() => URL.revokeObjectURL(url))
})

const download = (url: string, filename: string) => {
  if (!url) return
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
}
</script>

<template>
  <ToolLayout slug="qrcode">
    <div class="grid gap-6 md:grid-cols-2">
      <div class="space-y-4">
        <UFormField label="內容">
          <UTextarea v-model="text" :rows="5" autoresize :maxrows="12" class="w-full" placeholder="輸入文字或網址" />
        </UFormField>

        <div class="grid grid-cols-2 gap-4">
          <UFormField label="尺寸（px）" :error="sizeError || undefined">
            <UInput v-model.number="size" type="number" :min="SIZE_MIN" :max="SIZE_MAX" class="w-full" />
          </UFormField>
          <UFormField label="邊距（格）" :error="marginError || undefined">
            <UInput v-model.number="margin" type="number" :min="MARGIN_MIN" :max="MARGIN_MAX" class="w-full" />
          </UFormField>
        </div>

        <UFormField label="容錯等級">
          <UTabs v-model="level" :items="levelItems" :content="false" size="sm" />
        </UFormField>

        <div class="grid grid-cols-2 gap-4">
          <UFormField label="前景色">
            <ToolColorField v-model="dark" />
          </UFormField>
          <UFormField label="背景色">
            <ToolColorField v-model="light" :disabled="transparent" />
          </UFormField>
        </div>

        <UCheckbox v-model="transparent" label="透明背景" />
      </div>

      <UFormField label="預覽">
        <div class="mx-auto w-full max-w-80 space-y-4">
          <div
            class="border-default flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border p-3"
            :class="transparent ? 'checkerboard' : 'bg-elevated/30'"
          >
            <img
              v-if="pngUrl"
              :src="pngUrl"
              alt="QR Code"
              class="size-full object-contain [image-rendering:pixelated]"
            />
            <p v-else-if="hasSettingError && text" class="text-error text-center text-sm">
              設定不合法，請先修正尺寸或邊距
            </p>
            <UAlert v-else-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />
            <p v-else class="text-muted text-center text-sm">輸入內容後會在這裡顯示 QR Code</p>
          </div>

          <div class="flex justify-center gap-2">
            <UButton icon="i-lucide-download" size="sm" :disabled="!pngUrl" @click="download(pngUrl, 'qrcode.png')">
              下載 PNG
            </UButton>
            <UButton
              icon="i-lucide-download"
              size="sm"
              color="neutral"
              variant="outline"
              :disabled="!svgUrl"
              @click="download(svgUrl, 'qrcode.svg')"
            >
              下載 SVG
            </UButton>
          </div>
        </div>
      </UFormField>
    </div>
  </ToolLayout>
</template>

<style scoped>
/* 透明背景時以棋盤格呈現 */
.checkerboard {
  background-color: #fff;
  background-image:
    linear-gradient(45deg, #ddd 25%, transparent 25%, transparent 75%, #ddd 75%),
    linear-gradient(45deg, #ddd 25%, transparent 25%, transparent 75%, #ddd 75%);
  background-size: 16px 16px;
  background-position:
    0 0,
    8px 8px;
}
</style>
