<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Label, cn } from '@maxid-open/vamis-ui'
import {
  SchemaRenderer,
  autoFillConfig,
  filterTpl,
  formHorizontalItemClass,
  formHorizontalLabelClass,
  formHorizontalOf,
  formHorizontalValueClass,
  formItemDescriptionHtml,
  formItemDescriptionNode,
  formItemHideLabel,
  formItemRequired,
  formItemStatic,
  formItemStaticSchema,
  formItemStaticSelectorNode,
  formLabelAlignOf,
  formLabelWidthCss,
  isControlSize,
  overlayContainerFrom,
  overlayIsMobile,
  resolveClassName,
  statusStaticOf,
  compileSchemaValidate,
  runSchemaValidate,
  themeStateWeights,
  useCustomStyle,
  useData,
  useEnv,
  useScoped,
  type AutoFillMode,
  type CustomStyleClassName,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm, useFormLayout } from '../formContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { FORM_ITEM_LOCALES } from './FormItem.locale'
import { autoFillSuggestionValues } from '../formAutoFill'
import AutoFillSuggestion from './form/AutoFillSuggestion.vue'

const props = defineProps<{
  schema: SchemaObject
  /** 容器型包装（如 Group label）：只复用 FormItem 布局，不把表单 static 套成纯文本。 */
  container?: boolean
  /** 控件自带静态展示文本（如 input-city 把编码译成省市区街道）。 */
  staticDisplay?: string
}>()

const form = useForm()
const formLayout = useFormLayout()
const field = useFieldValue()
const data = useData()
const env = useEnv()
registerComponentRuntimeLocales(FORM_ITEM_LOCALES)
const scoped = useScoped()
const schemaValidateKey = Symbol('schema-validate')
const rootEl = ref<HTMLElement | null>(null)
const autoFill = computed(() => autoFillConfig(props.schema))
const showSuggestion = computed(() => autoFill.value?.showSuggestion === true)
const suggestionOpen = ref(false)
const suppressFocusOpen = ref(false)
const suggestionMode = computed<AutoFillMode>(() => autoFill.value?.mode || 'popOver')
const suggestionContainer = computed(() =>
  overlayContainerFrom(
    { popOverContainerSelector: autoFill.value?.popOverContainerSelector },
    env,
  ),
)
const suggestionPosition = computed(
  () => autoFill.value?.placement || autoFill.value?.position,
)
let suggestionTimer: ReturnType<typeof setTimeout> | undefined

function openSuggestion(trigger: 'change' | 'focus' | 'blur') {
  const cfg = autoFill.value
  if (!cfg || !cfg.showSuggestion || cfg.trigger !== trigger) return
  if (suggestionOpen.value || isStatic.value || props.schema.disabled === true) return
  suggestionOpen.value = true
}

function onItemFocusIn() {
  if (showSuggestion.value && autoFill.value?.trigger === 'focus') {
    if (suppressFocusOpen.value) return
    openSuggestion('focus')
  }
}

function onItemPointerDown() {
  suppressFocusOpen.value = false
}

function onItemFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  if (!next || !rootEl.value?.contains(next)) suppressFocusOpen.value = false
  if (!showSuggestion.value || autoFill.value?.trigger !== 'blur') return
  if (next && rootEl.value?.contains(next)) return
  openSuggestion('blur')
}

watch(
  () => (props.schema.name ? field.getValue(String(props.schema.name)) : undefined),
  (value, prev) => {
    if (!showSuggestion.value || autoFill.value?.trigger !== 'change') return
    if (Object.is(value, prev)) return
    if (suggestionTimer) clearTimeout(suggestionTimer)
    suggestionTimer = setTimeout(() => {
      suggestionTimer = undefined
      openSuggestion('change')
    }, 250)
  },
)

function onSuggestionConfirm(selection: unknown) {
  suggestionOpen.value = false
  suppressFocusOpen.value = true
  const filled = autoFillSuggestionValues(props.schema, itemData.value, selection)
  if (!Object.keys(filled).length) return
  if (form?.setValues) {
    form.setValues(filled, 'input')
    return
  }
  for (const [key, next] of Object.entries(filled)) {
    if (!key || key.startsWith('__')) continue
    field.setValue(key, next, 'action')
  }
}

function onSuggestionCancel() {
  suggestionOpen.value = false
  suppressFocusOpen.value = true
}

async function runItemSchemaValidate() {
  const name = String(props.schema.name || '')
  if (!name || !form) return true
  const fn = compileSchemaValidate(props.schema.validate, env.trusted === true)
  if (!fn) return true
  const message = await runSchemaValidate(fn, form.store.data, form.getValue(name), name)
  if (!message) return true
  form.setError(name, message)
  return message
}

if (form?.registerPendingValidator && props.schema.validate) {
  form.registerPendingValidator(schemaValidateKey, runItemSchemaValidate)
}
onBeforeUnmount(() => {
  if (suggestionTimer) clearTimeout(suggestionTimer)
  suggestionTimer = undefined
  form?.unregisterPendingValidator?.(schemaValidateKey)
})

function attachFormItemValidate() {
  const key = String(props.schema.id || props.schema.name || '')
  if (!key || !form?.validateItem) return
  const component = scoped?.getComponentById(key)
  if (!component) return
  component.schema = props.schema
  component.validateFormItem = async () => {
    const name = String(props.schema.name || '')
    if (!name || !form.validateItem) return { error: '', value: undefined }
    const result = form.validateItem(name)
    if (result.error) return result
    if (typeof component.validateControl !== 'function') return result
    try {
      const own = await component.validateControl()
      if (own === false) return { error: translateComponentRuntime(env, 'FormItem.runtime.validateFailed'), value: result.value }
      if (typeof own === 'string' && own) return { error: own, value: result.value }
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : translateComponentRuntime(env, 'FormItem.runtime.validateFailed'),
        value: result.value,
      }
    }
    return result
  }
}

attachFormItemValidate()
onMounted(() => {
  void nextTick(attachFormItemValidate)
})
const itemData = computed(() => form?.store.data ?? data.value)
const error = computed(() =>
  props.schema.name ? form?.store.errors[String(props.schema.name)] : '',
)
const required = computed(() => formItemRequired(props.schema, itemData.value))
const layout = computed(() => props.schema.mode || formLayout?.mode || form?.mode || 'normal')
const inline = computed(() => layout.value === 'inline')
/** Amis `Item.tsx`：`inline` 仅给 Form-control 加 `.is-inline`，不是表单项排版模式（排版用 `mode`）。 */
const inlineControl = computed(() => props.schema.inline === true && !overlayIsMobile(props.schema, env))
const horizontal = computed(() => layout.value === 'horizontal')
const row = computed(() => layout.value === 'row')
const hideLabel = computed(() => formItemHideLabel(props.schema))
const showLabel = computed(() => !hideLabel.value && props.schema.label != null && props.schema.label !== '')
const labelText = computed(() =>
  showLabel.value ? filterTpl(String(props.schema.label ?? ''), itemData.value) : '',
)
const labelEllipsis = computed(
  () => (props.schema.labelOverflow || form?.labelOverflow) === 'ellipsis',
)
const labelPlainTitle = computed(() => labelText.value.replace(/<[^>]*>/g, ''))
const descriptionHtml = computed(() => formItemDescriptionHtml(props.schema, itemData.value))
const descriptionNode = computed(() => formItemDescriptionNode(props.schema))
const itemLayoutClass = computed(() => {
  if (inline.value) return 'vamis-form-item--inline'
  if (row.value) return 'vamis-form-item--row'
  if (horizontal.value) {
    const h = formHorizontalOf(props.schema, formLayout?.horizontal ?? form?.horizontal)
    return cn(
      'vamis-form-item--horizontal',
      hideLabel.value && 'vamis-form-item--no-label',
      formHorizontalItemClass(h),
    )
  }
  return 'vamis-form-item--normal'
})
const sizeName = computed(() =>
  props.schema.type === 'picker'
    ? ''
    : isControlSize(props.schema.size)
      ? props.schema.size
      : '',
)
const horizontalConfig = computed(() =>
  horizontal.value
    ? formHorizontalOf(props.schema, formLayout?.horizontal ?? form?.horizontal)
    : null,
)
const labelAlign = computed(() => formLabelAlignOf(props.schema, form?.labelAlign))
const labelWidthStyle = computed(() => formLabelWidthCss(props.schema, form?.labelWidth))
const labelWidthVarStyle = computed(() => {
  const width = labelWidthStyle.value?.width
  return width ? { '--form-item-label-width': width } : undefined
})
const isStatic = computed(() =>
  !props.container
  && formItemStatic(
    props.schema,
    itemData.value,
    form?.isStatic?.() === true,
    statusStaticOf(props.schema, itemData.value),
  ),
)
/**
 * 常规/水平字段参与底部文字预算：每个表单项只占一份 1 行文字空间，不与全量底距叠成两行。
 * - 非末项：底距本身作预算，空态不占位；有 description/error 时由 CSS 从 margin-bottom 吸收文字行高。
 * - 末项 / 末行（margin-bottom 为 0）：在项内预留 1 行槽位把文字高度计入项高，报错原地填入不外推底部。
 * 紧凑嵌入壳由 CSS 让空槽位 display:none 不占位。
 */
const budgetFeedback = computed(
  () =>
    !props.container
    && (layout.value === 'normal' || layout.value === 'horizontal')
    && !isStatic.value
    && props.schema.type !== 'button-toolbar'
    && props.schema.type !== 'control',
)
const hasDescriptionContent = computed(() => !!(descriptionNode.value || descriptionHtml.value))
const hasFeedbackContent = computed(() => !!error.value || hasDescriptionContent.value)
const showFeedbackBox = computed(() => hasFeedbackContent.value || budgetFeedback.value)
const { themeClass: formItemThemeClass, wrapperClass: formItemWrapperClass } = useCustomStyle(
  () => props.schema,
  { inject: false },
)
const FORM_ITEM_DESCRIPTION_STYLE_CLASSES: CustomStyleClassName[] = [
  {
    key: 'descriptionClassName',
    weights: themeStateWeights({
      defaultImportant: true,
      disabledParent: '.vamis-form-item.is-disabled',
    }),
  },
]
const descriptionStyleId = computed(() =>
  props.schema.id != null && props.schema.id !== '' ? `${props.schema.id}-item` : undefined,
)
const { themeClass: formItemDescThemeClass } = useCustomStyle(
  () => props.schema,
  {
    id: descriptionStyleId,
    classNames: FORM_ITEM_DESCRIPTION_STYLE_CLASSES,
    wrapperCustomStyle: () => undefined,
  },
)
const labelClass = computed(() => {
  const h = horizontalConfig.value
  const staticLabel = isStatic.value
    && props.schema.staticLabelClassName != null
    && props.schema.staticLabelClassName !== ''
  const labelAuthor = staticLabel
    ? resolveClassName(props.schema.staticLabelClassName, itemData.value)
    : resolveClassName(props.schema.labelClassName, itemData.value)
  return cn(
    isStatic.value && props.schema.staticClassName ? '' : resolveClassName(props.schema.className, itemData.value),
    labelAuthor,
    formItemThemeClass('labelClassName'),
    labelEllipsis.value && 'vamis-form-item__label--ellipsis',
    h ? formHorizontalLabelClass(h, labelAlign.value) : '',
  )
})
const valueClass = computed(() => {
  const h = horizontalConfig.value
  return h ? formHorizontalValueClass(h) : ''
})
const inputClass = computed(() => {
  if (
    isStatic.value
    && props.schema.staticInputClassName != null
    && props.schema.staticInputClassName !== ''
  ) {
    return resolveClassName(props.schema.staticInputClassName, itemData.value)
  }
  return resolveClassName(props.schema.inputClassName, itemData.value)
})
const descriptionClass = computed(() =>
  resolveClassName(props.schema.descriptionClassName, itemData.value),
)
/** Amis FormItem：isStatic 且有 staticClassName 时替换根节点 className。 */
const itemStaticClass = computed(() =>
  isStatic.value
  && props.schema.staticClassName != null
  && props.schema.staticClassName !== ''
    ? resolveClassName(props.schema.staticClassName, itemData.value)
    : '',
)
/** ListSelect 的 `@supportStatic` 自己画已选项，不要收成纯文本。 */
const ownsStatic = computed(() => props.schema.type === 'list-select')
const staticNodes = computed(() => (isStatic.value ? formItemStaticSchema(props.schema) : null))
const selectorStatic = computed(() => {
  if (!isStatic.value || staticNodes.value) return null
  const name = props.schema.name
  const raw = (name ? field.getValue(String(name)) : undefined) ?? props.schema.value
  return formItemStaticSelectorNode(props.schema, raw)
})
const staticText = computed(() => {
  if (props.staticDisplay !== undefined) return props.staticDisplay
  const name = props.schema.name
  const raw = name ? field.getValue(String(name)) : undefined
  if (raw == null || raw === '') return ''
  if (
    props.schema.type === 'location-picker' &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    typeof (raw as Record<string, unknown>).address === 'string'
  ) {
    return String((raw as Record<string, unknown>).address)
  }
  return String(raw)
})
const staticPlaceholder = computed(() =>
  props.schema.staticPlaceholder != null && props.schema.staticPlaceholder !== ''
    ? String(props.schema.staticPlaceholder)
    : '-',
)
const labelRemark = computed(() => {
  const raw = props.schema.labelRemark
  if (!raw) return null
  if (typeof raw === 'string') return { type: 'remark', content: raw } as SchemaObject
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as SchemaObject
    return rec.type ? rec : ({ type: 'remark', ...rec } as SchemaObject)
  }
  return null
})
const controlRemark = computed(() => {
  const raw = props.schema.remark
  if (!raw) return null
  if (typeof raw === 'string') return { type: 'remark', content: raw, placement: 'top' } as SchemaObject
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as SchemaObject
    return rec.type ? rec : ({ type: 'remark', placement: 'top', ...rec } as SchemaObject)
  }
  return null
})
/** Amis `Item.tsx`：horizontal 才 `label !== false` 留空列；normal / inline / row 是 `label &&`。 */
const paintLabel = computed(() => {
  if (hideLabel.value) return false
  if (horizontal.value) return true
  return showLabel.value || !!labelRemark.value
})
</script>

<template>
  <div
    ref="rootEl"
    class="vamis-form-item"
    :class="[itemLayoutClass, itemStaticClass, formItemWrapperClass, { 'is-error': !!error, 'is-disabled': props.schema.disabled === true, 'vamis-form-item--has-label-width': !!labelWidthStyle, 'vamis-form-item--text-budget': budgetFeedback, 'vamis-form-item--has-feedback': hasFeedbackContent }]"
    :style="labelWidthVarStyle"
    :data-name="schema.inputOnly ? undefined : schema.name"
    @focusin="onItemFocusIn"
    @focusout="onItemFocusOut"
    @pointerdown="onItemPointerDown"
  >
    <Label
      v-if="paintLabel"
      class="vamis-form-item__label"
      :class="labelClass"
      :style="labelWidthStyle"
    >
      <span class="vamis-form-item__label-inner">
        <span
          v-if="showLabel"
          class="vamis-form-item__label-text"
          :title="labelEllipsis ? labelPlainTitle : undefined"
          v-html="labelText"
        />
        <span v-if="required && (showLabel || labelRemark)" class="vamis-form-item__star">*</span>
        <SchemaRenderer v-if="labelRemark" :schema="labelRemark" :extra-data="itemData" />
      </span>
    </Label>
    <div
      class="vamis-form-item__value min-w-0"
      :class="[valueClass, controlRemark && 'flex flex-wrap items-center gap-x-1']"
    >
      <div
        v-if="isStatic && !ownsStatic"
        class="vamis-form-static"
        :class="[inputClass, controlRemark && 'flex-1 min-w-0']"
      >
        <template v-if="staticNodes">
          <SchemaRenderer
            v-for="(node, i) in staticNodes"
            :key="i"
            :schema="node"
            :extra-data="itemData"
          />
        </template>
        <SchemaRenderer
          v-else-if="selectorStatic"
          :schema="selectorStatic"
          :extra-data="itemData"
        />
        <span v-else-if="staticText">{{ staticText }}</span>
        <span v-else class="vamis-form-static__placeholder">{{ staticPlaceholder }}</span>
      </div>
      <div
        v-else
        class="min-w-0"
        :class="cn(
          controlRemark && 'flex-1',
          sizeName ? `vamis-control--${sizeName}` : 'vamis-control--fluid',
          inlineControl && 'is-inline',
          inputClass,
          error && 'is-error',
        )"
      >
        <slot />
      </div>
      <div v-if="controlRemark" class="vamis-form-item__control-remark shrink-0" data-form-item-remark="control">
        <SchemaRenderer :schema="controlRemark" :extra-data="itemData" />
      </div>
      <div
        v-if="showFeedbackBox"
        class="vamis-form-item__feedback"
        :class="error
          ? ['vamis-form__error', controlRemark && 'w-full']
          : hasDescriptionContent
            ? ['vamis-form-description', descriptionClass, formItemDescThemeClass('descriptionClassName'), controlRemark && 'w-full']
            : ['is-empty', controlRemark && 'w-full']"
      >
        <template v-if="error">{{ error }}</template>
        <SchemaRenderer v-else-if="descriptionNode" :schema="descriptionNode" :extra-data="itemData" />
        <div v-else-if="descriptionHtml" class="vamis-form-item__feedback-html" v-html="descriptionHtml" />
      </div>
    </div>
    <AutoFillSuggestion
      v-if="suggestionOpen"
      :schema="schema"
      :data="itemData"
      :mode="suggestionMode"
      :target="rootEl"
      :container="suggestionContainer"
      :position="suggestionPosition"
      :offset="autoFill?.offset"
      @confirm="onSuggestionConfirm"
      @cancel="onSuggestionCancel"
    />
  </div>
</template>
