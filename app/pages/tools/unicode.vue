<script setup lang="ts">
const pad4 = (code: number) => code.toString(16).padStart(4, '0')

/** 將非 ASCII 字元轉成 \uXXXX（以 UTF-16 code unit 為單位，emoji 會是 surrogate pair） */
const unicodeEncode = (text: string) =>
  text
    .split('')
    .map((char) => (char.charCodeAt(0) > 0x7f ? `\\u${pad4(char.charCodeAt(0))}` : char))
    .join('')

const fromCodePoint = (code: number, fallback: string) => {
  try {
    return String.fromCodePoint(code)
  } catch {
    return fallback
  }
}

/** 解碼 \uXXXX、\u{X...}、&#xHEX;、&#DEC; */
const unicodeDecode = (text: string) =>
  text
    .replace(/\\u\{([0-9a-fA-F]{1,6})\}/g, (m, hex: string) => fromCodePoint(parseInt(hex, 16), m))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#x([0-9a-fA-F]{1,6});/g, (m, hex: string) => fromCodePoint(parseInt(hex, 16), m))
    .replace(/&#(\d{1,7});/g, (m, dec: string) => fromCodePoint(parseInt(dec, 10), m))

const escaped = ref('')
const plain = ref('')
const decodeHelp = '支援 \\uXXXX、\\u{...}、&#x4f60;、&#20320;'

const decode = () => {
  plain.value = unicodeDecode(escaped.value)
}
const encode = () => {
  escaped.value = unicodeEncode(plain.value)
}
</script>

<template>
  <ToolLayout slug="unicode">
    <div class="mx-auto flex max-w-3xl flex-col gap-4">
      <UFormField>
        <template #label>
          Unicode 序列
          <span class="text-muted ml-2 text-xs font-normal">{{ decodeHelp }}</span>
        </template>
        <template #hint><ToolCopyButton :text="escaped" /></template>
        <UTextarea v-model="escaped" :rows="8" autoresize :maxrows="16" class="w-full font-mono" />
      </UFormField>

      <div class="flex flex-wrap items-center justify-center gap-3">
        <UButton icon="i-lucide-arrow-down" :disabled="!escaped" @click="decode">解碼成文字</UButton>
        <UButton icon="i-lucide-arrow-up" color="neutral" variant="outline" :disabled="!plain" @click="encode">
          編碼成 Unicode
        </UButton>
      </div>

      <UFormField label="文字">
        <template #hint><ToolCopyButton :text="plain" /></template>
        <UTextarea v-model="plain" :rows="8" autoresize :maxrows="16" class="w-full" />
      </UFormField>
    </div>
  </ToolLayout>
</template>
