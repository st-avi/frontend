<script setup lang="ts">
import { diffArrays, diffChars } from 'diff'

interface DiffSeg {
  text: string
  hl: boolean
}
interface DiffCell {
  no: number
  segs: DiffSeg[]
}
interface DiffRow {
  type: 'equal' | 'change' | 'add' | 'remove'
  left?: DiffCell
  right?: DiffCell
}
interface DiffOptions {
  ignoreCase: boolean
  ignoreWhitespace: boolean
}

const splitLines = (value: string) => {
  const lines = value.split('\n').map((l) => l.replace(/\r$/, ''))
  if (lines[lines.length - 1] === '') lines.pop()
  return lines
}

const plain = (text: string): DiffSeg[] => [{ text, hl: false }]

const computeDiff = (a: string, b: string, options: DiffOptions) => {
  const normalize = (line: string) => {
    let t = options.ignoreWhitespace ? line.trim().replace(/\s+/g, ' ') : line
    if (options.ignoreCase) t = t.toLowerCase()
    return t
  }
  const parts = diffArrays(splitLines(a), splitLines(b), { comparator: (x, y) => normalize(x) === normalize(y) })
  const rows: DiffRow[] = []
  let leftNo = 1
  let rightNo = 1
  let added = 0
  let removed = 0

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!
    const lines = part.value

    if (!part.added && !part.removed) {
      for (const text of lines) {
        rows.push({
          type: 'equal',
          left: { no: leftNo++, segs: plain(text) },
          right: { no: rightNo++, segs: plain(text) },
        })
      }
    } else if (part.removed) {
      const next = parts[i + 1]
      const addLines = next?.added ? next.value : []
      if (next?.added) i++
      removed += lines.length
      added += addLines.length

      for (let k = 0; k < Math.max(lines.length, addLines.length); k++) {
        const l = lines[k]
        const r = addLines[k]
        if (l !== undefined && r !== undefined) {
          const chars = diffChars(l, r, { ignoreCase: options.ignoreCase })
          rows.push({
            type: 'change',
            left: {
              no: leftNo++,
              segs: chars.filter((c) => !c.added).map((c) => ({ text: c.value, hl: !!c.removed })),
            },
            right: {
              no: rightNo++,
              segs: chars.filter((c) => !c.removed).map((c) => ({ text: c.value, hl: !!c.added })),
            },
          })
        } else if (l !== undefined) {
          rows.push({ type: 'remove', left: { no: leftNo++, segs: plain(l) } })
        } else if (r !== undefined) {
          rows.push({ type: 'add', right: { no: rightNo++, segs: plain(r) } })
        }
      }
    } else {
      added += lines.length
      for (const text of lines) rows.push({ type: 'add', right: { no: rightNo++, segs: plain(text) } })
    }
  }

  return { rows, added, removed }
}

const left = ref('')
const right = ref('')
const view = ref<'split' | 'unified'>('split')
const ignoreCase = ref(false)
const ignoreWhitespace = ref(false)
const foldEqual = ref(true)

const viewItems = [
  { label: '並排', value: 'split' },
  { label: '合併', value: 'unified' },
]

const result = computed(() =>
  computeDiff(left.value, right.value, { ignoreCase: ignoreCase.value, ignoreWhitespace: ignoreWhitespace.value }),
)
const hasInput = computed(() => left.value !== '' || right.value !== '')
const identical = computed(() => hasInput.value && result.value.added === 0 && result.value.removed === 0)

const cellClass = (row: DiffRow, side: 'left' | 'right') => {
  if (row.type === 'equal') return ''
  if (side === 'left') return row.left ? 'bg-error/10' : 'bg-elevated/40'
  return row.right ? 'bg-success/10' : 'bg-elevated/40'
}

const hlClass = (side: 'left' | 'right') => (side === 'left' ? 'bg-error/30' : 'bg-success/30')

// 折疊相同內容：只保留差異前後各 CONTEXT 行，其餘連續相同的行收合成一列，點擊可展開
const CONTEXT = 3
const expanded = ref(new Set<number>())
watch(result, () => expanded.value.clear())

interface FoldItem {
  kind: 'fold'
  id: number
  count: number
}
type DisplayItem = { kind: 'row'; row: DiffRow } | FoldItem

const items = computed<DisplayItem[]>(() => {
  const rows = result.value.rows
  if (!foldEqual.value) return rows.map((row) => ({ kind: 'row', row }))

  const keep = new Array<boolean>(rows.length).fill(false)
  rows.forEach((row, i) => {
    if (row.type === 'equal') return
    for (let k = Math.max(0, i - CONTEXT); k <= Math.min(rows.length - 1, i + CONTEXT); k++) keep[k] = true
  })

  const out: DisplayItem[] = []
  let i = 0
  while (i < rows.length) {
    if (keep[i]) {
      out.push({ kind: 'row', row: rows[i]! })
      i++
      continue
    }
    let j = i
    while (j < rows.length && !keep[j]) j++
    // 只有 1 行時折疊沒有意義，直接顯示
    if (j - i >= 2 && !expanded.value.has(i)) out.push({ kind: 'fold', id: i, count: j - i })
    else for (let k = i; k < j; k++) out.push({ kind: 'row', row: rows[k]! })
    i = j
  }
  return out
})

// 合併檢視：把 change 拆成「- 舊」「+ 新」兩行
interface UnifiedLine {
  kind: 'line'
  sign: ' ' | '-' | '+'
  cell: DiffCell
  side: 'left' | 'right'
}
const unified = computed<(UnifiedLine | FoldItem)[]>(() =>
  items.value.flatMap((item): (UnifiedLine | FoldItem)[] => {
    if (item.kind === 'fold') return [item]
    const { row } = item
    if (row.type === 'equal') return [{ kind: 'line', sign: ' ', cell: row.left!, side: 'left' }]
    const lines: UnifiedLine[] = []
    if (row.left) lines.push({ kind: 'line', sign: '-', cell: row.left, side: 'left' })
    if (row.right) lines.push({ kind: 'line', sign: '+', cell: row.right, side: 'right' })
    return lines
  }),
)
</script>

<template>
  <ToolLayout slug="diff">
    <div class="grid gap-4 md:grid-cols-2">
      <UFormField label="原始文字">
        <UTextarea v-model="left" :rows="10" autoresize :maxrows="20" class="w-full font-mono" />
      </UFormField>
      <UFormField label="修改後文字">
        <UTextarea v-model="right" :rows="10" autoresize :maxrows="20" class="w-full font-mono" />
      </UFormField>
    </div>

    <div class="flex flex-wrap items-center gap-4">
      <UTabs v-model="view" :items="viewItems" :content="false" size="sm" />
      <UCheckbox v-model="ignoreCase" label="忽略大小寫" />
      <UCheckbox v-model="ignoreWhitespace" label="忽略空白差異" />
      <UCheckbox v-model="foldEqual" label="折疊相同內容" />
      <div v-if="hasInput" class="ml-auto flex gap-3 text-sm">
        <span class="text-success">+{{ result.added }}</span>
        <span class="text-error">-{{ result.removed }}</span>
      </div>
    </div>

    <UAlert v-if="identical" color="success" variant="subtle" icon="i-lucide-check" title="兩段文字內容相同" />

    <div v-else-if="hasInput" class="border-default overflow-x-auto rounded-lg border font-mono text-sm">
      <template v-if="view === 'split'">
        <template v-for="(item, i) in items" :key="i">
          <button
            v-if="item.kind === 'fold'"
            type="button"
            class="bg-elevated/50 text-muted hover:bg-elevated flex w-full min-w-[40rem] cursor-pointer items-center justify-center gap-1 py-1 text-xs"
            @click="expanded.add(item.id)"
          >
            <UIcon name="i-lucide-chevrons-up-down" class="size-4" />
            展開 {{ item.count }} 行相同內容
          </button>
          <div v-else class="grid min-w-[40rem] grid-cols-2">
            <div
              v-for="side in ['left', 'right'] as const"
              :key="side"
              class="flex min-w-0"
              :class="[cellClass(item.row, side), side === 'right' && 'border-default border-l']"
            >
              <span class="text-muted w-10 shrink-0 px-2 text-right select-none">{{ item.row[side]?.no }}</span>
              <span class="min-w-0 flex-1 px-2 break-all whitespace-pre-wrap">
                <template v-if="item.row[side]">
                  <span v-for="(seg, j) in item.row[side]!.segs" :key="j" :class="seg.hl && hlClass(side)">
                    {{ seg.text }}
                  </span>
                </template>
              </span>
            </div>
          </div>
        </template>
      </template>

      <template v-else>
        <template v-for="(line, i) in unified" :key="i">
          <button
            v-if="line.kind === 'fold'"
            type="button"
            class="bg-elevated/50 text-muted hover:bg-elevated flex w-full cursor-pointer items-center justify-center gap-1 py-1 text-xs"
            @click="expanded.add(line.id)"
          >
            <UIcon name="i-lucide-chevrons-up-down" class="size-4" />
            展開 {{ line.count }} 行相同內容
          </button>
          <div
            v-else
            class="flex min-w-0"
            :class="line.sign === '-' ? 'bg-error/10' : line.sign === '+' ? 'bg-success/10' : ''"
          >
            <span class="text-muted w-10 shrink-0 px-2 text-right select-none">{{ line.cell.no }}</span>
            <span class="text-muted w-4 shrink-0 select-none">{{ line.sign }}</span>
            <span class="min-w-0 flex-1 px-2 break-all whitespace-pre-wrap">
              <span v-for="(seg, j) in line.cell.segs" :key="j" :class="seg.hl && hlClass(line.side)">
                {{ seg.text }}
              </span>
            </span>
          </div>
        </template>
      </template>
    </div>
  </ToolLayout>
</template>
