<script setup lang="ts">
import { VamisIcon } from '@maxid-open/vamis-ui'
import { computed, ref } from 'vue'
import {
  SchemaRenderer,
  asArray,
  filterTpl,
  panelActions,
  panelAffixFooter,
  panelBody,
  panelCollapsible,
  panelFooter,
  panelFooterPresent,
  panelHeader,
  panelShowHeading,
  panelThemeClass,
  panelTitle,
  resolveClassName,
  useCustomStyle,
  themeStateWeights,
  useData,
  useEnv,
  type CustomStyleClassName,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { provideForm, provideFormLayout, useForm, useFormLayout } from '../formContext'

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const parentForm = useForm()
const parentLayout = useFormLayout()
const env = useEnv()
const collapsible = computed(() => panelCollapsible(props.schema))
const mobileUI = computed(() => {
  const explicit = props.schema.mobileUI
  if (explicit === true) return true
  if (explicit === false) return false
  return env.mobileUI === true
})
// Amis Panel 构造函数：mobileUI && collapsible 初始收起。
const collapsed = ref(mobileUI.value && collapsible.value)

const subFormMode = computed(() => {
  const mode = props.schema.subFormMode
  return mode ? String(mode) : parentForm?.mode ?? parentLayout?.mode
})
const subFormHorizontal = computed(() => {
  const horizontal = props.schema.subFormHorizontal
  if (horizontal && typeof horizontal === 'object' && !Array.isArray(horizontal)) return horizontal
  return parentForm?.horizontal ?? parentLayout?.horizontal
})

// 没有祖先 Form 时也把局部排版传给 Panel 子项（Amis 的 formMode / formHorizontal 子 props）。
provideFormLayout({
  get mode() {
    return subFormMode.value
  },
  get horizontal() {
    return subFormHorizontal.value
  },
})
if (parentForm) {
  provideForm({
    ...parentForm,
    get mode() {
      return subFormMode.value
    },
    get horizontal() {
      return subFormHorizontal.value
    },
  })
}

const header = computed(() => panelHeader(props.schema))
const headerNodes = computed(() => asArray(header.value))
const title = computed(() => panelTitle(props.schema))
const titleIsSchema = computed(() => title.value != null && typeof title.value === 'object')
const titleText = computed(() => {
  const raw = title.value
  if (typeof raw === 'string' || typeof raw === 'number') return filterTpl(String(raw), data.value)
  return ''
})
const showHeading = computed(() => panelShowHeading(props.schema))
const body = computed(() => panelBody(props.schema))
const footer = computed(() => panelFooter(props.schema))
const footerPresent = computed(() => panelFooterPresent(props.schema))
const actions = computed(() => panelActions(props.schema))
const affixFooter = computed(() => panelAffixFooter(props.schema))
const showFooterWrap = computed(() => actions.value.length > 0 || footerPresent.value)
const headingClass = computed(() => resolveClassName(props.schema.headerClassName, data.value))
const headingControlClass = computed(() =>
  resolveClassName(props.schema.headerControlClassName, data.value),
)
const titleControlClass = computed(() =>
  resolveClassName(props.schema.headerTitleControlClassName, data.value),
)
const bodyClass = computed(() => resolveClassName(props.schema.bodyClassName, data.value))
const bodyControlClass = computed(() =>
  resolveClassName(props.schema.bodyControlClassName, data.value),
)
const footerClass = computed(() => resolveClassName(props.schema.footerClassName, data.value))
const actionsClass = computed(() => resolveClassName(props.schema.actionsClassName, data.value))
const actionsControlClass = computed(() =>
  resolveClassName(props.schema.actionsControlClassName, data.value),
)
const footerWrapClass = computed(() => resolveClassName(props.schema.footerWrapClassName, data.value))
const themeClass = computed(() => panelThemeClass(props.schema, data.value))
// Amis `headerClassName || 'Panel-heading'` 等：作者给了区域类就替换默认皮肤类。
const defaultHeadingClass = computed(() => (headingClass.value ? '' : 'vamis-panel-heading'))
const defaultBodyClass = computed(() => (bodyClass.value ? '' : 'vamis-panel-body'))
const defaultFooterClass = computed(() => (footerClass.value ? '' : 'vamis-panel-footer'))
const defaultActionsClass = computed(() => (actionsClass.value ? '' : 'vamis-panel-footer'))

// 对齐 Amis Panel：themeCss 的 classNames 映射与权重（Amis 用 `.cxd-Panel-heading`，
// 本仓不搬 cxd 前缀，用默认皮肤类得到同样的特异性与替换语义）。
const PANEL_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'baseControlClassName', weights: themeStateWeights({ defaultImportant: false }) },
  { key: 'bodyControlClassName', weights: themeStateWeights({ defaultImportant: false }) },
  {
    key: 'headerControlClassName',
    weights: themeStateWeights({ suf: '.vamis-panel-heading', defaultImportant: false }),
  },
  { key: 'titleControlClassName', weights: themeStateWeights({ defaultImportant: false }) },
  { key: 'footerControlClassName', weights: themeStateWeights({ defaultImportant: false }) },
]
const { themeClass: customThemeClass, wrapperClass } = useCustomStyle(
  () => props.schema,
  { classNames: PANEL_CUSTOM_STYLE_CLASSES },
)

function toggle() {
  if (!collapsible.value) return
  collapsed.value = !collapsed.value
}
</script>

<template>
  <div
    data-vamis-panel
    :class="[themeClass, customThemeClass('baseControlClassName'), wrapperClass]"
  >
    <div
      v-if="showHeading"
      data-vamis-panel-heading
      :class="[
        headingClass,
        headingControlClass,
        defaultHeadingClass,
        customThemeClass('headerControlClassName'),
        collapsible && header == null ? 'is-collapsible' : '',
      ]"
    >
      <template v-if="header != null">
        <SchemaRenderer v-for="(node, i) in headerNodes" :key="i" :schema="node" />
      </template>
      <template v-else>
        <h3
          data-vamis-panel-title
          :class="[titleControlClass, customThemeClass('titleControlClassName')]"
        >
          <SchemaRenderer v-if="titleIsSchema" :schema="title as SchemaObject" />
          <template v-else>{{ titleText }}</template>
        </h3>
        <span
          v-if="collapsible"
          data-vamis-panel-arrow-wrap
          role="button"
          tabindex="0"
          :aria-expanded="collapsed ? 'false' : 'true'"
          :aria-label="env.translate('Panel.collapse')"
          @click="toggle"
          @keydown.enter.prevent="toggle"
          @keydown.space.prevent="toggle"
        >
          <VamisIcon
            name="down-arrow-bold"
            data-vamis-panel-arrow
            :data-collapsed="collapsed ? 'true' : undefined"
          />
        </span>
      </template>
    </div>
    <div
      v-if="!collapsed"
      data-vamis-panel-body
      :class="[bodyClass, bodyControlClass, defaultBodyClass, customThemeClass('bodyControlClassName')]"
    >
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" />
    </div>
    <div
      v-if="showFooterWrap && !collapsed"
      data-vamis-panel-footer-wrap
      :data-affix="affixFooter ? 'true' : undefined"
      :class="[footerWrapClass, customThemeClass('footerControlClassName')]"
    >
      <div
        v-if="actions.length"
        data-vamis-panel-actions
        :class="[actionsClass, actionsControlClass, defaultActionsClass]"
      >
        <SchemaRenderer v-for="(node, i) in actions" :key="i" :schema="node" />
      </div>
      <div
        v-if="footerPresent"
        data-vamis-panel-footer
        :class="[footerClass, actionsControlClass, defaultFooterClass]"
      >
        <SchemaRenderer v-for="(node, i) in footer" :key="i" :schema="node" />
      </div>
    </div>
  </div>
</template>
