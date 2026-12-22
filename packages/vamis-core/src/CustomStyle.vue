<script setup lang="ts">
import {
  useCustomStyleEffect,
  type CustomStyleClassName,
  type CustomStyleObject,
} from './custom-style'
import type { PlainObject } from './types'

const props = defineProps<{
  themeCss?: CustomStyleObject | null
  wrapperCustomStyle?: CustomStyleObject | null
  classNames?: CustomStyleClassName[]
  id?: string | number | null
  data?: PlainObject
  defaultData?: any
}>()

useCustomStyleEffect(() => ({
  id: props.id,
  themeCss: props.themeCss,
  wrapperCustomStyle: props.wrapperCustomStyle,
  classNames: props.classNames,
  // Amis `CustomStyle` 只消费调用方传入的 data（如 Grid 列对象展开、Tabs tab 数据），
  // 不隐式回落外层数据域。
  data: props.data,
  defaultData: props.defaultData,
}))
</script>

<template></template>
