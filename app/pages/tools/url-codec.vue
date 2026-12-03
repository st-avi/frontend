<script setup lang="ts">
type UrlEncodeMode = 'component' | 'uri'
type UrlModeSetting = UrlEncodeMode | 'auto'

const urlEncode = (text: string, mode: UrlEncodeMode) =>
  mode === 'component' ? encodeURIComponent(text) : encodeURI(text)

// 解碼失敗（如不完整的 %）會丟出 URIError
const urlDecode = (text: string, mode: UrlEncodeMode) =>
  mode === 'component' ? decodeURIComponent(text) : decodeURI(text)

interface QueryParam {
  key: string
  value: string
}

// 解析 query string
const parseQuery = (text: string): QueryParam[] => {
  const hashless = text.split('#')[0] ?? ''
  const queryIndex = hashless.indexOf('?')
  const query = queryIndex >= 0 ? hashless.slice(queryIndex + 1) : hashless
  if (!query.includes('=')) return []
  return [...new URLSearchParams(query).entries()].map(([key, value]) => ({ key, value }))
}

const mode = ref<UrlModeSetting>('auto')
const modeItems = [
  { label: '自動', value: 'auto' },
  { label: 'URIComponent', value: 'component' },
  { label: 'URI', value: 'uri' },
]

// 自動判斷：開頭像完整網址（scheme://）用 URI，否則視為單一片段用 URIComponent
const detectMode = (text: string): UrlEncodeMode => (/^[a-z][a-z0-9+.-]*:\/\//i.test(text.trim()) ? 'uri' : 'component')
const resolveMode = (text: string): UrlEncodeMode => (mode.value === 'auto' ? detectMode(text) : mode.value)
// 自動模式下，顯示在各欄位標題旁的判斷結果
const autoHint = (text: string) => {
  if (mode.value !== 'auto' || !text) return ''
  const m = detectMode(text)
  return `自動判斷：${m === 'uri' ? '完整網址' : '單一片段'}，使用 ${m === 'uri' ? 'URI' : 'URIComponent'}`
}
const plainHint = computed(() => autoHint(plain.value))
const encodedHint = computed(() => autoHint(encoded.value))

const plain = ref('')
const encoded = ref('')
const error = ref('')

const encode = () => {
  error.value = ''
  encoded.value = urlEncode(plain.value, resolveMode(plain.value))
}
const decode = () => {
  try {
    plain.value = urlDecode(encoded.value, resolveMode(encoded.value))
    error.value = ''
  } catch {
    error.value = '無法解碼：內容含有不完整或不合法的 % 序列'
  }
}

// 原文若像網址／query string，列出參數
const params = computed(() => (plain.value ? parseQuery(plain.value) : []))
</script>

<template>
  <ToolLayout slug="url-codec">
    <div class="mx-auto flex max-w-3xl flex-col gap-4">
      <UTabs v-model="mode" :items="modeItems" :content="false" size="sm" class="w-fit" />

      <UFormField>
        <template #label>
          原始文字／網址
          <span v-if="plainHint" class="text-muted ml-2 text-xs font-normal">{{ plainHint }}</span>
        </template>
        <template #hint><ToolCopyButton :text="plain" /></template>
        <UTextarea
          v-model="plain"
          :rows="6"
          autoresize
          :maxrows="16"
          class="w-full"
          placeholder="貼上要編碼的文字或網址"
        />
      </UFormField>

      <div class="flex flex-wrap items-center justify-center gap-3">
        <UButton icon="i-lucide-arrow-down" :disabled="!plain" @click="encode">編碼</UButton>
        <UButton icon="i-lucide-arrow-up" color="neutral" variant="outline" :disabled="!encoded" @click="decode">
          解碼
        </UButton>
      </div>

      <UFormField>
        <template #label>
          編碼後
          <span v-if="encodedHint" class="text-muted ml-2 text-xs font-normal">{{ encodedHint }}</span>
        </template>
        <template #hint><ToolCopyButton :text="encoded" /></template>
        <UTextarea
          v-model="encoded"
          :rows="6"
          autoresize
          :maxrows="16"
          class="w-full font-mono"
          placeholder="貼上要解碼的內容"
        />
      </UFormField>

      <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="error" />

      <div v-if="params.length" class="space-y-2">
        <h2 class="font-semibold">Query 參數</h2>
        <UTable
          :data="params"
          :columns="[
            { accessorKey: 'key', header: '名稱' },
            { accessorKey: 'value', header: '值' },
          ]"
        />
      </div>
    </div>
  </ToolLayout>
</template>
