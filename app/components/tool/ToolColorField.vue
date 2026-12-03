<script setup lang="ts">
// 顏色欄位：可直接輸入 hex，或點色票開啟 UColorPicker。僅在輸入為合法 #RRGGBB 時才更新 v-model。
const model = defineModel<string>({ required: true })
defineProps<{ disabled?: boolean }>()

const HEX = /^#[0-9a-f]{6}$/i
const normalize = (value: string) => {
  const t = value.trim()
  return t.startsWith('#') ? t : `#${t}`
}

const text = ref(model.value)
const invalid = computed(() => !HEX.test(normalize(text.value)))

watch(model, (value) => {
  if (normalize(text.value).toLowerCase() !== value.toLowerCase()) text.value = value
})
watch(text, (value) => {
  const next = normalize(value)
  if (HEX.test(next)) model.value = next.toLowerCase()
})

// 離開欄位時，若內容不合法就還原成目前的有效顏色
const onBlur = () => {
  if (invalid.value) text.value = model.value
}
</script>

<template>
  <UInput
    v-model="text"
    :disabled="disabled"
    :color="invalid ? 'error' : undefined"
    maxlength="7"
    class="w-full font-mono"
    @blur="onBlur"
  >
    <template #leading>
      <UPopover :open="disabled ? false : undefined">
        <button
          type="button"
          class="border-default size-5 cursor-pointer rounded border"
          :style="{ backgroundColor: model }"
          aria-label="選擇顏色"
        />
        <template #content>
          <UColorPicker v-model="model" class="p-3" />
        </template>
      </UPopover>
    </template>
  </UInput>
</template>
