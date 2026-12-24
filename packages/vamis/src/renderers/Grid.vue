<script setup lang="ts">
import { computed } from 'vue'
import {
  CustomStyle,
  SchemaRenderer,
  asArray,
  gridColumnBody,
  gridColumnClass,
  gridColumnHorizontal,
  gridColumnMode,
  gridColumnVAlign,
  gridGapToken,
  gridHAlign,
  gridVAlign,
  resolveClassName,
  resolveInlineStyle,
  setThemeClassName,
  useCustomStyle,
  useData,
  type CustomStyleClassName,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import ColumnFormScope from './ColumnFormScope.vue'

const props = defineProps<{
  schema: SchemaObject
}>()
const data = useData()
const columns = computed(() => asArray(props.schema.columns || props.schema.body))
const gap = computed(() => gridGapToken(props.schema))
const align = computed(() => gridHAlign(props.schema))
const valign = computed(() => gridVAlign(props.schema))

const GRID_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'baseControlClassName' },
]
const GRID_COLUMN_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'baseControlClassName' },
]
const { themeClass, wrapperClass } = useCustomStyle(() => props.schema, {
  classNames: GRID_CUSTOM_STYLE_CLASSES,
})

function colClass(col: unknown) {
  return resolveClassName((col as SchemaObject).columnClassName, data.value)
}

function colThemeClass(col: unknown) {
  const rec = (col || {}) as SchemaObject
  return setThemeClassName({
    name: 'baseControlClassName',
    id: rec.id as string | undefined,
    themeCss: rec.themeCss,
    data: rec.data as Record<string, any> | undefined,
  })
}

/** 对齐 Amis Grid.tsx：列上取 wrapperCustomStyle 类名时传入的是列 themeCss。 */
function colWrapperClass(col: unknown) {
  const rec = (col || {}) as SchemaObject
  return setThemeClassName({
    name: 'wrapperCustomStyle',
    id: rec.id as string | undefined,
    themeCss: rec.themeCss,
    data: rec.data as Record<string, any> | undefined,
  })
}

function colStyle(col: unknown) {
  return resolveInlineStyle((col as SchemaObject).style, data.value)
}

function asCol(col: unknown): SchemaObject {
  return (col || {}) as SchemaObject
}
</script>

<template>
  <div
    data-vamis-grid
    :data-gap="gap"
    :data-align="align"
    :data-valign="valign"
    :class="[themeClass('baseControlClassName'), wrapperClass]"
  >
    <div
      v-for="(col, i) in columns"
      :key="i"
      :data-col="gridColumnClass(col)"
      :data-col-valign="gridColumnVAlign(col)"
      :class="[colClass(col), colThemeClass(col), colWrapperClass(col)]"
      :style="colStyle(col)"
    >
      <ColumnFormScope
        :mode="gridColumnMode(col)"
        :horizontal="gridColumnHorizontal(col)"
      >
        <SchemaRenderer
          v-for="(node, j) in gridColumnBody(col)"
          :key="j"
          :schema="node"
        />
      </ColumnFormScope>
      <CustomStyle
        :id="asCol(col).id"
        :theme-css="asCol(col).themeCss"
        :wrapper-custom-style="asCol(col).wrapperCustomStyle"
        :class-names="GRID_COLUMN_CUSTOM_STYLE_CLASSES"
        :data="asCol(col).data"
      />
    </div>
  </div>
</template>
