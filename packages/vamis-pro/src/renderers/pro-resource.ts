import { computed, defineComponent, h, type PropType } from 'vue'
import { SchemaRenderer, useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import { compileProResourceNode } from './compile'
import { localizeProCompiledSchema } from './localize'

/** `type: 'pro-resource'`：资源管理模板 Schema type（支持 mode: resource 配置与 pattern + binding 两种声明）。 */
export const ProResourceRenderer = defineComponent({
  name: 'VamisProResource',
  inheritAttrs: false,
  props: {
    schema: { type: Object as PropType<SchemaObject>, required: true },
  },
  setup(props) {
    const env = useEnv()
    const compiled = computed(() => localizeProCompiledSchema(compileProResourceNode(props.schema), env))
    return () => h(SchemaRenderer, { schema: compiled.value })
  },
})
