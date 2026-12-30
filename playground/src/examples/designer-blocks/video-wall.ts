import { computed, defineComponent, h, ref, type PropType } from 'vue'
import { SchemaRenderer, useData, type SchemaObject } from '@maxid-open/vamis-core'
import {
  defineVamisBlock,
  resolveBlockProps,
  useBlockActions,
  useBlockEvents,
} from '@maxid-open/vamis/blocks'

const VideoWallComponent = defineComponent({
  name: 'DemoVideoWall',
  props: {
    schema: { type: Object as PropType<SchemaObject>, required: true },
  },
  setup(props) {
    const data = useData()
    const resolved = computed(() => resolveBlockProps(props.schema, data.value))
    const { emitEvent } = useBlockEvents()
    const activeChannel = ref<number>(-1)

    useBlockActions(() => props.schema, {
      setColumns: (args) => {
        const c = Number(args.columns)
        if (Number.isFinite(c)) {
          overrideCols.value = Math.min(4, Math.max(1, Math.round(c)))
        }
        return true
      },
      highlightChannel: (args) => {
        const ch = Number(args.channel)
        if (Number.isInteger(ch) && ch >= 0) activeChannel.value = ch
        return true
      },
    })

    const overrideCols = ref<number | null>(null)

    return () => {
      const cols = overrideCols.value ?? (Math.min(4, Math.max(1, Number(resolved.value.columns) || 2)))
      const total = cols * cols
      const cells = Array.from({ length: total }, (_, i) =>
        h(
          'button',
          {
            type: 'button',
            'data-video-channel': String(i),
            style: {
              position: 'relative' as const,
              minHeight: '76px',
              borderRadius: '6px',
              border: i === activeChannel.value ? '2px solid #22c55e' : '1px solid #334155',
              background: i === activeChannel.value ? 'rgba(34,197,94,0.18)' : '#0f172a',
              color: '#e2e8f0',
              cursor: 'pointer',
              fontSize: '12px',
              padding: '8px',
            },
            onClick: (e: MouseEvent) => {
              e.stopPropagation()
              activeChannel.value = i
              void emitEvent('cameraClick', { channel: i })
            },
          },
          [
            h('div', { style: { opacity: 0.85 } }, `画面 ${i + 1}`),
            resolved.value.showTimestamp !== false
              ? h('div', { style: { position: 'absolute', bottom: '6px', left: '8px', fontSize: '10px', opacity: 0.6 } }, 'LIVE · 12:00:00')
              : null,
          ],
        ),
      )

      const overlaySchema = props.schema.overlay
      const overlayNodes = (overlaySchema == null
        ? []
        : Array.isArray(overlaySchema)
          ? overlaySchema
          : [overlaySchema]
      ).filter((node): node is SchemaObject => Boolean(node) && typeof node === 'object')

      return h(
        'div',
        {
          class: 'vamis-block-video-wall',
          style: { padding: '12px', borderRadius: '8px', background: '#111827', color: '#e2e8f0' },
        },
        [
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' } }, [
            h('strong', { style: { fontSize: '13px' } }, String(resolved.value.title || '视频监控矩阵')),
            // Block 开放插槽：直接把原 Schema 上的插槽子树逐个交给 SchemaRenderer 渲染，结构零转换
            h(
              'div',
              { 'data-video-overlay-slot': '', style: { position: 'relative', minWidth: '40px', display: 'flex', gap: '4px' } },
              overlayNodes.map((node, index) =>
                h(SchemaRenderer, { key: String(node.$$id || node.id || index), schema: node }),
              ),
            ),
          ]),
          h('div', {
            style: {
              display: 'grid',
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              gap: '6px',
            },
          }, cells),
        ],
      )
    }
  },
})

export const videoWallBlock = defineVamisBlock({
  type: 'demo-video-wall',
  component: VideoWallComponent,
  contract: {
    protocol: 1,
    name: '视频矩阵',
    description: '示例自定义 Block：多路画面宫格（含开放 overlay 插槽，可直接拼入原生按钮或文本积木）',
    formItem: false,
    propsSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        title: { type: 'string', title: '矩阵标题', default: '园区安防监控' },
        columns: { type: 'integer', title: '宫格列数', minimum: 1, maximum: 4, default: 2 },
        showTimestamp: { type: 'boolean', title: '显示时间水印', default: true },
      },
    },
    slots: {
      overlay: {
        label: '标题栏浮层',
        description: '拖入按钮 / 文本等积木，渲染在矩阵右上角',
        multiple: true,
        acceptTypes: ['button', 'tpl', 'panel'],
      },
    },
    events: {
      cameraClick: { label: '点击画面', description: '点击任意宫格触发，event.data.channel 为序号' },
    },
    actions: {
      setColumns: { label: '切换宫格列数', argsSchema: { type: 'object', properties: { columns: { type: 'number' } } } },
      highlightChannel: { label: '高亮指定画面', argsSchema: { type: 'object', properties: { channel: { type: 'number' } } } },
    },
  },
})
