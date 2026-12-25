<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  SchemaRenderer,
  provideData,
  provideValueHost,
  useData,
  useValueHost,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { Button } from '@maxid-open/vamis-ui'
import { readThemeFieldValue, writeThemeFieldValue } from './theme-css-keys'
import {
  THEME_SIZE_OPTIONS,
  themeInlineSelectSchema,
  themeSwatchColorSchema,
} from './theme-base-builder'
import {
  BORDER_SIDES,
  RADIUS_KEYS,
  buildBorderField,
  buildRadiusField,
  buildSpacingField,
  pxValue,
  readBorderModel,
  readRadiusModel,
  readSpacingModel,
  setSpacingValue,
  type BorderModel,
  type BorderSide,
  type RadiusKey,
  type SpacingKey,
  type SpacingModel,
} from './theme-box-model'

type BoxKind = 'border' | 'radius' | 'padding-and-margin'

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()

const data = useData()
const host = useValueHost()

const boxKind = computed<BoxKind>(() => {
  const explicit = props.schema.boxKind
  if (explicit === 'border' || explicit === 'radius' || explicit === 'padding-and-margin') return explicit
  if (props.schema.type === 'theme-radius-control') return 'radius'
  if (props.schema.type === 'theme-padding-control') return 'padding-and-margin'
  return 'border'
})

const rawName = computed(() => String(props.schema.name || ''))
const fieldName = computed(() => {
  const name = rawName.value
  if (name.startsWith('themeCss.') && !/:(default|hover|active|focused|disabled)$/.test(name)) {
    return `${name}:default`
  }
  return name
})
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const rowLabel = computed(() =>
  String(
    props.schema.label ||
      (boxKind.value === 'border' ? '边框' : boxKind.value === 'radius' ? '圆角' : '边距'),
  ),
)

function incomingJson(): string {
  return JSON.stringify(readThemeFieldValue(data.value, fieldName.value) ?? null)
}
let lastCommittedJson = incomingJson()
const hasLocalModel = ref(readThemeFieldValue(data.value, fieldName.value) !== undefined)

function commitBoxModel(next: Record<string, string> | undefined) {
  if (locked.value) return
  lastCommittedJson = JSON.stringify(next ?? null)
  hasLocalModel.value = next !== undefined
  writeThemeFieldValue(host, data.value, fieldName.value, next)
}

const BORDER_WIDTH_OPTIONS = [
  { label: '无(0px)', value: '0px' },
  { label: '常规(1px)', value: '1px' },
  { label: '中粗(2px)', value: '2px' },
  { label: '特粗(4px)', value: '4px' },
]
const BORDER_STYLE_SELECT_OPTIONS = [
  { label: '无', value: 'none' },
  { label: '实线', value: 'solid' },
  { label: '虚线', value: 'dashed' },
  { label: '点线', value: 'dotted' },
]
const RADIUS_OPTIONS = [
  { label: '无(0px)', value: '0px' },
  { label: '圆角1(2px)', value: '2px' },
  { label: '圆角2(4px)', value: '4px' },
  { label: '圆角3(6px)', value: '6px' },
  { label: '圆角4(8px)', value: '8px' },
  { label: '圆角5(10px)', value: '10px' },
  { label: '圆角6(50%)', value: '50%' },
]

function withCurrentOption(
  options: Array<{ label: string; value: string }>,
  current: string,
): Array<{ label: string; value: string }> {
  if (!current || current === 'custom' || options.some((opt) => opt.value === current)) return options
  return [...options, { label: current, value: current }]
}

const borderModel = ref<BorderModel>(readBorderModel(undefined))
const activeSide = ref<'all' | BorderSide>('all')
const sideLabels: Array<{ side: 'all' | BorderSide; label: string }> = [
  { side: 'top', label: '上边框' },
  { side: 'all', label: '全部边框' },
  { side: 'left', label: '左边框' },
  { side: 'right', label: '右边框' },
  { side: 'bottom', label: '下边框' },
]

const targetSides = computed<readonly BorderSide[]>(() =>
  activeSide.value === 'all' ? BORDER_SIDES : [activeSide.value],
)

const currentBorderSide = computed(() => {
  const side = activeSide.value === 'all' ? 'top' : activeSide.value
  return borderModel.value.sides[side]
})

const borderAllEqual = (pick: (side: BorderSide) => string): boolean => {
  const first = borderModel.value.sides.top && pick('top')
  return BORDER_SIDES.every((side) => pick(side) === first)
}
const borderWidthUniform = computed(() => borderAllEqual((side) => borderModel.value.sides[side].width))
const borderStyleUniform = computed(() => borderAllEqual((side) => borderModel.value.sides[side].style))
const borderWidthUniformValue = computed(() => borderModel.value.sides.top.width)
const borderStyleUniformValue = computed(() => borderModel.value.sides.top.style)

const WIDTH_LOCAL_NAME = '__themeBoxBorderWidth'
const STYLE_LOCAL_NAME = '__themeBoxBorderStyle'
const COLOR_SWATCH_LOCAL_NAME = '__themeBoxBorderColorSwatch'
const RADIUS_ALL_LOCAL_NAME = '__themeRadiusAll'
const RADIUS_CORNER_LOCAL_PREFIX = '__themeRadiusCorner_'
const PM_MARGIN_ALL_LOCAL_NAME = '__themePmMarginAll'
const PM_PADDING_ALL_LOCAL_NAME = '__themePmPaddingAll'
const PM_CUSTOM_LOCAL_NAME = '__themePmCustomSide'

const customRadius = ref(false)
const radiusValues = ref<Record<RadiusKey, string>>({
  'top-left-border-radius': '0px',
  'top-right-border-radius': '0px',
  'bottom-right-border-radius': '0px',
  'bottom-left-border-radius': '0px',
})
const radiusAllUniformValue = computed(() => radiusValues.value['top-left-border-radius'])
const radiusAllUniform = computed(() => RADIUS_KEYS.every((key) => radiusValues.value[key] === radiusAllUniformValue.value))
const radiusAllPlaceholder = computed(() => (radiusAllUniform.value || !hasLocalModel.value ? '圆角' : '分别配置'))

const showMarginTab = computed(() => props.schema.hideMargin !== true)
const showPaddingTab = computed(() => props.schema.hidePadding !== true)
const pmModel = ref<SpacingModel>({})
const pmMode = ref<'all' | 'custom'>('all')
const pmCustomOpen = ref(false)
const pmCustomKey = ref<SpacingKey>('marginTop')
const pmCustomPos = ref<{ left: number; top: number }>({ left: 0, top: 0 })
const pmCustomTriggerEl = ref<HTMLElement | null>(null)

function spacingGroupValue(keys: SpacingKey[]): { uniform: boolean; value: string } {
  const first = pmModel.value[keys[0]] || ''
  const uniform = keys.every((key) => (pmModel.value[key] || '') === first)
  return { uniform, value: uniform && first ? first : '' }
}
const MARGIN_SIDE_KEYS: SpacingKey[] = ['marginTop', 'marginRight', 'marginBottom', 'marginLeft']
const PADDING_SIDE_KEYS: SpacingKey[] = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft']
const marginSpaceInfo = computed(() => spacingGroupValue(MARGIN_SIDE_KEYS))
const paddingSpaceInfo = computed(() => spacingGroupValue(PADDING_SIDE_KEYS))
const marginUniformValue = computed(() => (marginSpaceInfo.value.uniform ? marginSpaceInfo.value.value : ''))
const paddingUniformValue = computed(() => (paddingSpaceInfo.value.uniform ? paddingSpaceInfo.value.value : ''))

const borderWidthSelectSchema = computed(() =>
  themeInlineSelectSchema(
    WIDTH_LOCAL_NAME,
    withCurrentOption(BORDER_WIDTH_OPTIONS, hasLocalModel.value ? borderWidthUniformValue.value : ''),
    '边框粗细',
    { searchable: true, creatable: true, disabled: locked.value },
  ),
)
const borderStyleSelectSchema = computed(() =>
  themeInlineSelectSchema(STYLE_LOCAL_NAME, BORDER_STYLE_SELECT_OPTIONS, '边框样式', { disabled: locked.value }),
)
const borderColorSwatchSchema = computed(() =>
  themeSwatchColorSchema(COLOR_SWATCH_LOCAL_NAME),
)
const radiusAllSelectSchema = computed(() =>
  themeInlineSelectSchema(
    RADIUS_ALL_LOCAL_NAME,
    withCurrentOption(RADIUS_OPTIONS, radiusAllUniform.value ? radiusAllUniformValue.value : ''),
    radiusAllPlaceholder.value,
    { searchable: true, creatable: true, disabled: locked.value || customRadius.value },
  ),
)
function radiusCornerSelectSchema(key: RadiusKey): SchemaObject {
  return themeInlineSelectSchema(
    `${RADIUS_CORNER_LOCAL_PREFIX}${key}`,
    withCurrentOption(RADIUS_OPTIONS, radiusValues.value[key] || ''),
    '',
    { searchable: true, creatable: true, disabled: locked.value },
  )
}

const marginOptions = computed(() => THEME_SIZE_OPTIONS)
const paddingOptions = computed(() => THEME_SIZE_OPTIONS.filter((opt) => opt.value !== 'auto'))
const marginAllSelectSchema = computed(() =>
  themeInlineSelectSchema(
    PM_MARGIN_ALL_LOCAL_NAME,
    withCurrentOption(marginOptions.value, marginUniformValue.value),
    marginSpaceInfo.value.uniform ? '外边距' : '分别配置',
    { searchable: true, creatable: true, disabled: locked.value },
  ),
)
const paddingAllSelectSchema = computed(() =>
  themeInlineSelectSchema(
    PM_PADDING_ALL_LOCAL_NAME,
    withCurrentOption(paddingOptions.value, paddingUniformValue.value),
    paddingSpaceInfo.value.uniform ? '内边距' : '分别配置',
    { searchable: true, creatable: true, disabled: locked.value },
  ),
)
const pmCustomSelectSchema = computed(() => {
  const opts = pmCustomKey.value.startsWith('padding') ? paddingOptions.value : marginOptions.value
  return themeInlineSelectSchema(
    PM_CUSTOM_LOCAL_NAME,
    withCurrentOption(opts, pmCustomModel.value[pmCustomKey.value] || ''),
    '',
    { searchable: true, creatable: true, disabled: locked.value },
  )
})
const pmCustomModel = computed(() => pmModel.value)

function pmIsCustomInitial(model: SpacingModel): boolean {
  const m = spacingGroupValue(MARGIN_SIDE_KEYS)
  const p = spacingGroupValue(PADDING_SIDE_KEYS)
  return !m.uniform || !p.uniform || model.marginTop === 'custom' || model.paddingTop === 'custom'
}

function loadDraft() {
  const raw = readThemeFieldValue(data.value, fieldName.value)
  hasLocalModel.value = raw !== undefined
  borderModel.value = readBorderModel(raw)
  radiusValues.value = readRadiusModel(raw)
  const pm = readSpacingModel(raw)
  pmModel.value = pm
  pmMode.value = pmIsCustomInitial(pm) ? 'custom' : 'all'
  customRadius.value = !RADIUS_KEYS.every((key) => radiusValues.value[key] === radiusAllUniformValue.value) && hasLocalModel.value
}

function updateBorderSides(fn: (item: BorderModel['sides']['top']) => BorderModel['sides']['top']) {
  const sides = { ...borderModel.value.sides }
  for (const side of targetSides.value) {
    sides[side] = fn({ ...sides[side] })
  }
  borderModel.value = { sides }
  commitBoxModel(buildBorderField(borderModel.value, BORDER_SIDES))
}

function onBorderWidthSelect(value: unknown) {
  const raw = String(value ?? '').trim()
  if (!raw) return
  const width = raw === 'none' ? '0px' : pxValue(raw)
  if (!width) return
  updateBorderSides((item) => ({ ...item, width }))
}

function onBorderStyleChange(value: unknown) {
  const style = String(value || 'solid')
  updateBorderSides((item) => ({ ...item, style }))
}

function onBorderColorInput(raw: string) {
  if (!raw) return
  updateBorderSides((item) => ({ ...item, color: raw }))
}

function selectBorderSide(side: 'all' | BorderSide) {
  activeSide.value = side
}

function onRadiusAllValue(raw: unknown) {
  const text = String(raw ?? '').trim()
  if (text === 'custom') {
    customRadius.value = true
    return
  }
  if (!text) {
    commitBoxModel(undefined)
    return
  }
  const px = pxValue(text) || '0px'
  const next = { ...radiusValues.value }
  for (const key of RADIUS_KEYS) next[key] = px
  radiusValues.value = next
  customRadius.value = false
  commitBoxModel(buildRadiusField(next))
}

function onRadiusCornerValue(key: RadiusKey, raw: unknown) {
  const text = String(raw ?? '').trim()
  const next = { ...radiusValues.value, [key]: text ? pxValue(text) || text : '' }
  radiusValues.value = next
  commitBoxModel(buildRadiusField(next))
}

function onSpaceAllValue(kind: 'margin' | 'padding', raw: unknown) {
  const text = String(raw ?? '').trim()
  if (!text) return
  const target = kind === 'padding' ? 'padding-all' : 'margin-all'
  const next = setSpacingValue(pmModel.value, target, text)
  pmModel.value = next
  commitBoxModel(buildSpacingField(next))
}

const pmPositions: Array<{ key: SpacingKey; label: string; cls: string }> = [
  { key: 'marginTop', label: '上外边距', cls: 'margin-top' },
  { key: 'marginRight', label: '右外边距', cls: 'margin-right' },
  { key: 'marginBottom', label: '下外边距', cls: 'margin-bottom' },
  { key: 'marginLeft', label: '左外边距', cls: 'margin-left' },
  { key: 'paddingTop', label: '上内边距', cls: 'padding-top' },
  { key: 'paddingRight', label: '右内边距', cls: 'padding-right' },
  { key: 'paddingBottom', label: '下内边距', cls: 'padding-bottom' },
  { key: 'paddingLeft', label: '左内边距', cls: 'padding-left' },
]
const visiblePmPositions = computed(() =>
  pmPositions.filter((item) =>
    item.key.startsWith('margin') ? showMarginTab.value : showPaddingTab.value,
  ),
)

function openPmCustomSide(event: MouseEvent, key: SpacingKey) {
  if (locked.value) return
  const el = event.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  const width = 200
  const left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 8))
  const top = rect.bottom + 196 > window.innerHeight ? Math.max(8, rect.top - 196) : rect.bottom + 6
  pmCustomKey.value = key
  pmCustomTriggerEl.value = el
  pmCustomPos.value = { left, top }
  pmCustomOpen.value = true
}

function closePmCustom() {
  pmCustomOpen.value = false
}

function onDocumentPointerDown(event: Event) {
  const target = event.target as HTMLElement | null
  if (!target) return
  if (target.closest('.vamis-theme-pm-popover') || target.closest('.vamis-theme-pm-diagram')) return
  if (target.closest('.vamis-select-dropdown, [role="listbox"]')) return
  closePmCustom()
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closePmCustom()
}

const localValues = computed<Record<string, unknown>>(() => {
  const out: Record<string, unknown> = {
    [WIDTH_LOCAL_NAME]: hasLocalModel.value && borderWidthUniform.value ? borderWidthUniformValue.value : '',
    [STYLE_LOCAL_NAME]: hasLocalModel.value && borderStyleUniform.value ? borderStyleUniformValue.value : '',
    [COLOR_SWATCH_LOCAL_NAME]: hasLocalModel.value ? currentBorderSide.value.color : '',
    [RADIUS_ALL_LOCAL_NAME]: customRadius.value || !hasLocalModel.value
      ? ''
      : radiusAllUniform.value && radiusAllUniformValue.value
        ? radiusAllUniformValue.value
        : '',
    [PM_MARGIN_ALL_LOCAL_NAME]: hasLocalModel.value ? marginUniformValue.value : '',
    [PM_PADDING_ALL_LOCAL_NAME]: hasLocalModel.value ? paddingUniformValue.value : '',
    [PM_CUSTOM_LOCAL_NAME]: pmCustomModel.value[pmCustomKey.value] || '',
  }
  for (const key of RADIUS_KEYS) {
    out[`${RADIUS_CORNER_LOCAL_PREFIX}${key}`] = radiusValues.value[key] || ''
  }
  return out
})

watch(pmCustomOpen, (open) => {
  if (typeof document === 'undefined') return
  if (open) {
    document.addEventListener('mousedown', onDocumentPointerDown)
    document.addEventListener('keydown', onDocumentKeydown)
  } else {
    document.removeEventListener('mousedown', onDocumentPointerDown)
    document.removeEventListener('keydown', onDocumentKeydown)
  }
})

onBeforeUnmount(() => {
  if (typeof document === 'undefined') return
  document.removeEventListener('mousedown', onDocumentPointerDown)
  document.removeEventListener('keydown', onDocumentKeydown)
})

provideData(computed(() => ({ ...data.value, ...localValues.value })))

provideValueHost({
  setValue(name, value) {
    switch (name) {
      case WIDTH_LOCAL_NAME:
        onBorderWidthSelect(value)
        return
      case STYLE_LOCAL_NAME:
        onBorderStyleChange(value)
        return
      case COLOR_SWATCH_LOCAL_NAME:
        onBorderColorInput(String(value ?? ''))
        return
      case RADIUS_ALL_LOCAL_NAME:
        onRadiusAllValue(value)
        return
      case PM_MARGIN_ALL_LOCAL_NAME:
        onSpaceAllValue('margin', value)
        return
      case PM_PADDING_ALL_LOCAL_NAME:
        onSpaceAllValue('padding', value)
        return
      case PM_CUSTOM_LOCAL_NAME: {
        const text = String(value ?? '').trim()
        if (!text) return
        const next = setSpacingValue(pmModel.value, pmCustomKey.value, text)
        pmModel.value = next
        commitBoxModel(buildSpacingField(next))
        closePmCustom()
        return
      }
      default:
        if (name.startsWith(RADIUS_CORNER_LOCAL_PREFIX)) {
          const key = name.slice(RADIUS_CORNER_LOCAL_PREFIX.length) as RadiusKey
          if (RADIUS_KEYS.includes(key)) onRadiusCornerValue(key, value)
          return
        }
        host?.setValue(name, value)
    }
  },
})

watch(
  () => [fieldName.value, incomingJson()] as const,
  ([, json]) => {
    if (json === lastCommittedJson) return
    lastCommittedJson = json
    loadDraft()
  },
)

loadDraft()
</script>

<template>
  <div
    class="vamis-form-item vamis-form-item--normal vamis-theme-box-field"
    :class="`vamis-theme-box--${boxKind}`"
    :data-name="fieldName"
    :data-panel-control="`theme-${boxKind}-control`"
  >
    <div class="vamis-form-item__label">
      <span class="vamis-form-item__label-inner">{{ rowLabel }}</span>
    </div>
    <div class="vamis-form-item__value vamis-theme-box-value">
      <div v-if="boxKind === 'border'" class="vamis-theme-border-control">
        <div class="vamis-theme-border-main">
          <div class="vamis-border-map" role="group" aria-label="边框方向">
            <Button
              v-for="item in sideLabels"
              :key="item.side"
              type="button"
              variant="ghost"
              size="xs"
              class="vamis-border-pos"
              :class="[`vamis-border-pos--${item.side}`, { 'is-active': activeSide === item.side }]"
              :aria-pressed="activeSide === item.side"
              :aria-label="item.label"
              :title="item.label"
              :data-side="item.side"
              :disabled="locked"
              @click="selectBorderSide(item.side)"
            ></Button>
          </div>
          <div class="vamis-theme-border-settings">
            <div class="vamis-theme-child-control vamis-border-width-select" data-field="border-width">
              <SchemaRenderer :schema="borderWidthSelectSchema" :disabled="locked" />
            </div>
            <div class="vamis-border-bottom-row">
              <div class="vamis-theme-child-control vamis-border-style-select" data-field="border-style">
                <SchemaRenderer :schema="borderStyleSelectSchema" :disabled="locked" />
              </div>
              <div class="vamis-theme-swatch-host vamis-border-color-swatch" data-field="border-color-swatch">
                <SchemaRenderer :schema="borderColorSwatchSchema" :disabled="locked" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="boxKind === 'radius'" class="vamis-theme-radius-control">
        <div class="vamis-theme-radius-inner">
          <div class="vamis-box-mode-toggle" role="group" aria-label="圆角模式">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              class="vamis-box-mode-btn"
              :class="{ 'is-active': !customRadius }"
              data-mode="all"
              aria-label="统一圆角"
              title="统一圆角"
              :aria-pressed="!customRadius"
              :disabled="locked"
              @click="customRadius = false"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><rect x="1" y="1" width="12" height="12" rx="2" stroke="currentColor" stroke-width="2"/></svg>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              class="vamis-box-mode-btn vamis-box-mode-btn--custom"
              :class="{ 'is-active': customRadius }"
              data-mode="custom"
              aria-label="分别配置圆角"
              title="分别配置圆角"
              :aria-pressed="customRadius"
              :disabled="locked"
              @click="customRadius = true"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M2 5V2h3M9 2h3v3M12 9v3H9M5 12H2V9" stroke="currentColor" stroke-width="2" stroke-linecap="square"/></svg>
            </Button>
          </div>
          <div class="vamis-theme-child-control vamis-radius-all-select" data-field="radius-all">
            <SchemaRenderer :schema="radiusAllSelectSchema" :disabled="locked" />
          </div>
        </div>
        <div v-if="customRadius" class="vamis-radius-corners">
          <div v-for="(key, idx) in RADIUS_KEYS" :key="key" class="vamis-radius-corner-col" :data-field="key">
            <div class="vamis-theme-child-control">
              <SchemaRenderer :schema="radiusCornerSelectSchema(key)" :disabled="locked" />
            </div>
            <div class="vamis-radius-corner-marker" :class="['tl', 'tr', 'bl', 'br'][idx]"></div>
          </div>
        </div>
      </div>

      <div v-else class="vamis-theme-padding-control">
        <div class="vamis-theme-pm-inner">
          <div class="vamis-box-mode-toggle" role="group" aria-label="边距模式">
            <Button
              type="button"
              variant="ghost"
              size="xs"
              class="vamis-box-mode-btn"
              :class="{ 'is-active': pmMode === 'all' }"
              data-mode="all"
              aria-label="统一边距"
              title="统一边距"
              :aria-pressed="pmMode === 'all'"
              :disabled="locked"
              @click="pmMode = 'all'"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><rect x="1" y="1" width="12" height="12" rx="2" stroke="currentColor" stroke-width="2"/></svg>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              class="vamis-box-mode-btn vamis-box-mode-btn--custom"
              :class="{ 'is-active': pmMode === 'custom' }"
              data-mode="custom"
              data-action="toggle-pm-custom"
              aria-label="分别配置边距"
              title="分别配置边距"
              :aria-pressed="pmMode === 'custom'"
              :disabled="locked"
              @click="pmMode = pmMode === 'custom' ? 'all' : 'custom'"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M1 5V1h4M9 1h4v4M13 9v4H9M5 13H1V9" stroke="currentColor" stroke-width="2"/><circle cx="7" cy="7" r="1.2" fill="currentColor"/></svg>
            </Button>
          </div>
          <div v-if="pmMode === 'all'" class="vamis-pm-columns">
            <div v-if="showMarginTab" class="vamis-pm-col" data-pm-col="margin" data-space-kind="margin">
              <div class="vamis-theme-child-control" data-field="space-all">
                <SchemaRenderer :schema="marginAllSelectSchema" :disabled="locked" />
              </div>
              <div class="vamis-pm-col-label">外边距</div>
            </div>
            <div v-if="showPaddingTab" class="vamis-pm-col" data-pm-col="padding" data-space-kind="padding">
              <div class="vamis-theme-child-control" data-field="space-all">
                <SchemaRenderer :schema="paddingAllSelectSchema" :disabled="locked" />
              </div>
              <div class="vamis-pm-col-label">内边距</div>
            </div>
          </div>
        </div>
        <div
          v-if="pmMode === 'custom'"
          class="vamis-theme-pm-diagram"
          :class="{ 'is-margin-only': showMarginTab && !showPaddingTab, 'is-padding-only': showPaddingTab && !showMarginTab }"
        >
          <div class="vamis-theme-pm-diagram-ring"></div>
          <div class="vamis-theme-pm-diagram-tag vamis-theme-pm-diagram-tag--outer">外边距</div>
          <div class="vamis-theme-pm-diagram-tag vamis-theme-pm-diagram-tag--inner">内边距</div>
          <Button
            v-for="pos in visiblePmPositions"
            :key="pos.key"
            type="button"
            variant="ghost"
            size="xs"
            class="vamis-theme-pm-pos-btn"
            :class="`vamis-theme-pm-pos-btn--${pos.cls}`"
            :data-pm-pos="pos.key"
            :aria-label="pos.label"
            :title="pos.label"
            :disabled="locked"
            @click="openPmCustomSide($event, pos.key)"
          >{{ pmModel[pos.key] || '-' }}</Button>
        </div>

        <Teleport to="body">
          <div
            v-if="pmCustomOpen"
            class="vamis-theme-pm-popover"
            role="dialog"
            aria-label="边距方向设置"
            :style="{ left: `${pmCustomPos.left}px`, top: `${pmCustomPos.top}px` }"
          >
            <div class="vamis-theme-child-control" data-field="pm-custom-select">
              <SchemaRenderer :schema="pmCustomSelectSchema" :disabled="locked" />
            </div>
          </div>
        </Teleport>
      </div>
    </div>
  </div>
</template>
