import { computed, defineComponent, h, ref, watch, type PropType } from 'vue'
import { useData, type SchemaObject } from '@maxid-open/vamis-core'
import {
  defineVamisBlock,
  resolveBlockProps,
  useBlockActions,
  useBlockEvents,
  useBlockValue,
} from '@maxid-open/vamis/blocks'

const REGIONS = ['华东', '华南', '华北', '西南', '华中', '西北']

const GisMapComponent = defineComponent({
  name: 'DemoGisMap',
  props: {
    schema: { type: Object as PropType<SchemaObject>, required: true },
  },
  setup(props) {
    const data = useData()
    const resolved = computed(() => resolveBlockProps(props.schema, data.value))
    const valueApi = useBlockValue(() => props.schema)
    const localRegion = ref<string>(typeof resolved.value.activeRegion === 'string' ? resolved.value.activeRegion : '华东')
    const { emitEvent } = useBlockEvents()

    const currentRegion = computed(() => (props.schema.name ? String(valueApi.value ?? '') : localRegion.value))
    watch(
      () => resolved.value.activeRegion,
      (v) => {
        if (typeof v === 'string' && !props.schema.name) localRegion.value = v
      },
    )

    function selectRegion(region: string): void {
      localRegion.value = region
      if (props.schema.name) valueApi.setValue(region)
      void emitEvent('regionClick', { region })
    }

    useBlockActions(() => props.schema, {
      focusRegion: (args) => {
        if (typeof args.region === 'string' && args.region) selectRegion(args.region)
        return true
      },
      clearRegion: () => {
        localRegion.value = ''
        if (props.schema.name) valueApi.setValue('')
        return true
      },
    })

    return () => {
      const cols = Math.min(4, Math.max(1, Number(resolved.value.columns) || 2))
      return h(
        'div',
        {
          class: 'vamis-block-gis-map',
          style: {
            padding: '14px',
            borderRadius: '8px',
            border: '1px solid var(--border, #d4d6d9)',
            background: 'var(--card, #ffffff)',
          },
        },
        [
          h('div', { style: { display: 'flex', justifyContent: 'space-between', marginBottom: '10px' } }, [
            h('strong', { style: { fontSize: '13px' } }, String(resolved.value.title || '区域分布')),
            h('span', { style: { fontSize: '12px', color: '#2468f2' } }, currentRegion.value ? `当前：${currentRegion.value}` : '未选择区域'),
          ]),
          h('div', {
            style: {
              display: 'grid',
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gap: '8px',
            },
          }, REGIONS.map((region, i) => {
            const active = region === currentRegion.value
            return h(
              'button',
              {
                type: 'button',
                'data-map-region': region,
                style: {
                  padding: '18px 8px',
                  borderRadius: '6px',
                  border: active ? '2px solid #2468f2' : '1px solid #cbd5e1',
                  background: active ? 'rgba(36,104,242,0.16)' : `rgba(36,104,242,${0.05 + i * 0.02})`,
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  fontWeight: active ? '600' : '400',
                  color: 'var(--foreground, #151b26)',
                },
                onClick: (e: MouseEvent) => {
                  e.stopPropagation()
                  selectRegion(region)
                },
              },
              region,
            )
          })),
        ],
      )
    }
  },
})

export const gisMapBlock = defineVamisBlock({
  type: 'demo-gis-map',
  component: GisMapComponent,
  contract: {
    protocol: 1,
    name: '区域地图',
    description: '示例自定义 Block：可点击区域网格（支持 name 绑定数据域、regionClick 事件与 focusRegion 动作）',
    formItem: false,
    propsSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        title: { type: 'string', title: '地图标题', default: '全国区域分布' },
        activeRegion: { type: 'string', title: '默认高亮区域', default: '华东' },
        columns: { type: 'integer', title: '网格列数', minimum: 1, maximum: 4, default: 2 },
      },
    },
    events: {
      regionClick: { label: '点击区域', description: '点击地图区域时触发，event.data.region 为区域名' },
    },
    actions: {
      focusRegion: { label: '高亮指定区域', argsSchema: { type: 'object', properties: { region: { type: 'string' } } } },
      clearRegion: { label: '清除区域高亮' },
    },
  },
})
