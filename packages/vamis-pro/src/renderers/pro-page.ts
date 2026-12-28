import { computed, defineComponent, h, type PropType } from 'vue'
import { SchemaRenderer, useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import { compileProPageNode } from './compile'
import { localizeProCompiledSchema } from './localize'

/** `type: 'pro-page'`：页面布局模板 Schema type，内部编译为普通 Page/Form/CRUD Schema 并交给 SchemaRenderer。 */
export const ProPageRenderer = defineComponent({
  name: 'VamisProPage',
  inheritAttrs: false,
  props: {
    schema: { type: Object as PropType<SchemaObject>, required: true },
  },
  setup(props) {
    const env = useEnv()
    const compiled = computed(() => localizeProCompiledSchema(compileProPageNode(props.schema), env))
    return () => h(SchemaRenderer, { schema: compiled.value })
  },
})
