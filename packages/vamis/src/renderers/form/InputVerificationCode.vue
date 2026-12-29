<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Input } from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  eventEvalData,
  filterTpl,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()
const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const pristine = name.value ? fieldApi.getValue(name.value) : props.schema.value
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const readOnly = computed(() => props.schema.readOnly === true)
const length = computed(() => {
  const raw = Number(props.schema.length)
  return raw > 0 ? Math.floor(raw) : 6
})
const innerValue = ref<string | null>(null)
watch(
  () => props.schema.value,
  (v) => {
    if (!name.value) innerValue.value = v == null ? '' : String(v)
  },
)
const rawValue = computed(() => {
  if (name.value) {
    const v = fieldApi.getValue(name.value)
    return v == null ? '' : String(v)
  }
  const v = innerValue.value !== null ? innerValue.value : props.schema.value
  return v == null ? '' : String(v)
})
const chars = computed(() => {
  const text = rawValue.value
  return new Array(length.value).fill('').map((_, index) => text[index] ?? '')
})
const inputs = ref<(HTMLInputElement | null)[]>([])
const masked = computed(() => props.schema.masked === true)

function setInputRef(index: number, el: unknown) {
  const node = (el as { $el?: unknown } | null)?.$el ?? el
  inputs.value[index] = (node as HTMLInputElement | null) ?? null
}

function focusList(): HTMLInputElement[] {
  return inputs.value.filter((item): item is HTMLInputElement => !!item)
}

function focusFirstEmpty(nextChars?: string[]) {
  const list = focusList()
  if (!list.length) return
  const next = nextChars ?? chars.value
  const active = typeof document !== 'undefined' ? document.activeElement : null
  if (!active || !list.includes(active as HTMLInputElement)) return
  if (next.every(Boolean)) {
    list[list.length - 1]?.blur()
    return
  }
  const index = next.findIndex((item) => !item)
  if (index > -1) list[Math.min(index, list.length - 1)]?.focus()
}

async function emitEvent(eventName: string, value: string): Promise<boolean> {
  const payload = {
    ...data.value,
    value,
    ...(name.value ? { [name.value]: value } : {}),
  }
  const event = createVamisEvent(eventName, payload)
  await runOnEvent(props.schema, eventName, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  return !event.prevented
}

async function commitText(text: string) {
  if (locked.value) return
  const nextText = text.slice(0, length.value)
  if (nextText === rawValue.value) return
  if (!(await emitEvent('change', nextText))) return
  if (name.value) fieldApi.setValue(name.value, nextText, 'input')
  else innerValue.value = nextText
  await nextTick()
  const nextChars = new Array(length.value).fill('').map((_, index) => nextText[index] ?? '')
  focusFirstEmpty(nextChars)
  if (nextChars.every(Boolean)) {
    await emitEvent('finish', nextText)
    const list = focusList()
    list[list.length - 1]?.blur()
  }
}

function onInput(index: number, value: string | number) {
  if (locked.value || readOnly.value) return
  const raw = String(value ?? '').trim()
  const indexVal = chars.value[index]
  const next = chars.value.slice()
  next[index] = raw.replace(indexVal, '').split('').pop() || ''
  void commitText(next.join(''))
}

function onClick(index: number, event: MouseEvent) {
  if (locked.value || readOnly.value) {
    event.preventDefault()
    return
  }
  event.preventDefault()
  if (chars.value[index]) return
  const first = chars.value.findIndex((item) => !item)
  if (first > -1) {
    const list = focusList()
    list[Math.min(first, list.length - 1)]?.focus()
  }
}

function onKeydown(index: number, event: KeyboardEvent) {
  if (locked.value || readOnly.value) return
  if (event.key !== 'Backspace') return
  if (chars.value[index + 1]) {
    event.preventDefault()
    return
  }
  let target = index
  if (!chars.value[index]) target -= 1
  if (target < 0) return
  event.preventDefault()
  const next = chars.value.slice()
  next[target] = ''
  void commitText(next.join(''))
}

function onPaste(index: number, event: ClipboardEvent) {
  if (locked.value || readOnly.value) return
  event.preventDefault()
  const text = event.clipboardData?.getData('text') || ''
  if (!text) return
  const merged = chars.value.slice(0, index).concat(text.split('')).join('')
  void commitText(merged)
}

function separatorOf(index: number, character: string): string {
  const raw = props.schema.separator
  if (typeof raw !== 'string' || !raw) return ''
  const result = filterTpl(raw, { index, character })
  return result == null ? '' : String(result)
}

function writeValue(value: unknown) {
  if (name.value) {
    fieldApi.setValue(name.value, value)
    return
  }
  innerValue.value = value == null ? '' : String(value)
}

async function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  if (locked.value) return
  const type = action?.actionType
  if (type === 'clear') {
    writeValue('')
    return
  }
  if (type === 'reset') {
    const resetValue = props.schema.resetValue !== undefined ? props.schema.resetValue : pristine
    writeValue(resetValue ?? '')
    return
  }
  if (type === 'setValue') {
    writeValue(action.args?.value ?? action.value)
  }
}

function makeApi(id: string) {
  return {
    name: id,
    doAction,
    getValue: () => rawValue.value,
    getData: () => ({ value: rawValue.value, ...(name.value ? { [name.value]: rawValue.value } : {}) }),
  }
}
const scopedId = String(props.schema.id || '')
const apis = [
  scopedId ? makeApi(scopedId) : null,
  name.value && name.value !== scopedId ? makeApi(name.value) : null,
].filter(Boolean) as ReturnType<typeof makeApi>[]
for (const api of apis) scoped?.register(api as never)
onBeforeUnmount(() => {
  for (const api of apis) scoped?.unregister(api as never)
})
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-verification-code">
      <template v-for="(ch, i) in chars" :key="i">
        <Input
          :ref="(el: unknown) => setInputRef(i, el)"
          class="vamis-verification-code__input"
          :class="{ 'is-disabled': disabled || schema.disabled === true }"
          :type="masked ? 'password' : 'text'"
          :model-value="ch"
          :disabled="disabled || schema.disabled === true"
          :readonly="readOnly"
          :aria-label="`${i + 1}`"
          @update:model-value="onInput(i, $event)"
          @click="onClick(i, $event)"
          @keydown="onKeydown(i, $event)"
          @paste="onPaste(i, $event)"
        />
        <span
          v-if="separatorOf(i, ch)"
          class="vamis-verification-code__separator"
        >{{ separatorOf(i, ch) }}</span>
      </template>
    </div>
  </FormItem>
</template>
