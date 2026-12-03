<script setup lang="ts">
type JsonIndent = '2' | '4' | 'tab'

class JsonParseError extends Error {
  line?: number
  column?: number
}

const locate = (text: string, position: number) => {
  const before = text.slice(0, position)
  const lines = before.split('\n')
  return { line: lines.length, column: (lines[lines.length - 1]?.length ?? 0) + 1 }
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e)
    const error = new JsonParseError(raw)
    const lineMatch = raw.match(/line (\d+) column (\d+)/)
    const posMatch = raw.match(/position (\d+)/)
    if (lineMatch) {
      error.line = Number(lineMatch[1])
      error.column = Number(lineMatch[2])
    } else if (posMatch) {
      Object.assign(error, locate(text, Number(posMatch[1])))
    }
    throw error
  }
}

const sortDeep = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortDeep)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, sortDeep(v)]),
    )
  }
  return value
}

const formatJson = (value: unknown, indent: JsonIndent, sortKeys: boolean) =>
  JSON.stringify(sortKeys ? sortDeep(value) : value, null, indent === 'tab' ? '\t' : Number(indent))

const minifyJson = (value: unknown, sortKeys: boolean) => JSON.stringify(sortKeys ? sortDeep(value) : value)

const isContainer = (value: unknown): value is Record<string, unknown> | unknown[] =>
  typeof value === 'object' && value !== null

/**
 * 依 key 篩選（不分大小寫、包含即符合）：
 * key 符合時保留其完整的值；不符合但內層有符合的，保留通往它的路徑。陣列只保留有符合內容的元素。
 * 沒有任何符合時回傳 undefined。
 */
const filterByKey = (value: unknown, keyword: string, counter: { count: number }): unknown => {
  if (Array.isArray(value)) {
    const items = value.map((item) => filterByKey(item, keyword, counter)).filter((item) => item !== undefined)
    return items.length ? items : undefined
  }
  if (isContainer(value)) {
    const entries: [string, unknown][] = []
    for (const [key, child] of Object.entries(value)) {
      if (key.toLowerCase().includes(keyword)) {
        counter.count++
        entries.push([key, child])
        continue
      }
      const filtered = filterByKey(child, keyword, counter)
      if (filtered !== undefined) entries.push([key, filtered])
    }
    return entries.length ? Object.fromEntries(entries) : undefined
  }
  return undefined
}

const action = ref<'format' | 'minify'>('format')
const indent = ref<JsonIndent>('2')
const sortKeys = ref(false)
const input = ref('')
const keyword = ref('')

const actionItems = [
  { label: '格式化', value: 'format' },
  { label: '壓縮', value: 'minify' },
]
const indentItems = [
  { label: '2 空格', value: '2' },
  { label: '4 空格', value: '4' },
  { label: 'Tab', value: 'tab' },
]

const result = computed(() => {
  if (!input.value.trim()) return { output: '', error: '', matched: null as number | null }
  try {
    let value = parseJson(input.value)
    const kw = keyword.value.trim().toLowerCase()
    let matched: number | null = null
    if (kw) {
      const counter = { count: 0 }
      value = filterByKey(value, kw, counter)
      matched = counter.count
    }
    if (value === undefined) return { output: '', error: '', matched }
    const output =
      action.value === 'format' ? formatJson(value, indent.value, sortKeys.value) : minifyJson(value, sortKeys.value)
    return { output, error: '', matched }
  } catch (e) {
    const err = e as JsonParseError
    const where = err.line ? `（第 ${err.line} 行，第 ${err.column} 欄）` : ''
    return { output: '', error: `JSON 格式錯誤${where}：${err.message}`, matched: null }
  }
})
</script>

<template>
  <ToolLayout slug="json">
    <div class="flex flex-wrap items-center gap-4">
      <UTabs v-model="action" :items="actionItems" :content="false" size="sm" />
      <UTabs v-if="action === 'format'" v-model="indent" :items="indentItems" :content="false" size="sm" />
      <UCheckbox v-model="sortKeys" label="依 key 排序" />
    </div>

    <div class="grid gap-4 md:grid-cols-2">
      <UFormField label="輸入" :ui="{ labelWrapper: 'min-h-8' }">
        <UTextarea
          v-model="input"
          :rows="16"
          autoresize
          :maxrows="32"
          class="w-full font-mono"
          placeholder='{"hello": "world"}'
        />
      </UFormField>
      <UFormField :ui="{ labelWrapper: 'min-h-8' }">
        <template #label>
          輸出
          <span v-if="result.matched !== null" class="text-muted ml-2 text-xs font-normal">
            符合 {{ result.matched }} 個 key
          </span>
        </template>
        <template #hint>
          <div class="flex items-center gap-2">
            <UInput
              v-model="keyword"
              icon="i-lucide-search"
              size="sm"
              placeholder="依 key 篩選"
              class="w-40 sm:w-48"
              :ui="{ trailing: 'pe-1' }"
            >
              <template v-if="keyword" #trailing>
                <UButton
                  color="neutral"
                  variant="link"
                  size="sm"
                  icon="i-lucide-circle-x"
                  aria-label="清除篩選"
                  @click="keyword = ''"
                />
              </template>
            </UInput>
            <ToolCopyButton :text="result.output" />
          </div>
        </template>
        <UTextarea :model-value="result.output" readonly :rows="16" autoresize :maxrows="32" class="w-full font-mono" />
      </UFormField>
    </div>

    <UAlert
      v-if="!result.error && result.matched === 0"
      color="warning"
      variant="subtle"
      icon="i-lucide-search-x"
      title="找不到符合的 key"
    />
    <UAlert v-if="result.error" color="error" variant="subtle" icon="i-lucide-circle-alert" :title="result.error" />
  </ToolLayout>
</template>
