import { computed, defineComponent, h, ref, type PropType } from 'vue'
import { useData, type SchemaObject } from '@maxid-open/vamis-core'
import {
  defineVamisBlock,
  resolveBlockProps,
  useBlockActions,
  useBlockEvents,
} from '@maxid-open/vamis/blocks'

const DEFAULT_NODES = ['提交申请', '主管审批', '安全复核', '归档']

const WorkflowCanvasComponent = defineComponent({
  name: 'DemoWorkflowCanvas',
  props: {
    schema: { type: Object as PropType<SchemaObject>, required: true },
  },
  setup(props) {
    const data = useData()
    const { emitEvent } = useBlockEvents()
    const resolved = computed(() => resolveBlockProps(props.schema, data.value))
    const nodeNames = ref<string[]>([...DEFAULT_NODES])
    const selectedIndex = ref<number>(0)

    useBlockActions(() => props.schema, {
      addNode: (args) => {
        const title = typeof args.title === 'string' && args.title.trim() ? args.title.trim() : `节点 ${nodeNames.value.length + 1}`
        nodeNames.value.push(title)
        selectedIndex.value = nodeNames.value.length - 1
        void emitEvent('structureChanged', { count: nodeNames.value.length, action: 'add' })
        return true
      },
      updateNode: (args) => {
        const idx = typeof args.index === 'number' ? args.index : selectedIndex.value
        const title = typeof args.title === 'string' ? args.title : ''
        if (idx >= 0 && idx < nodeNames.value.length && title.trim()) {
          nodeNames.value.splice(idx, 1, title.trim())
          void emitEvent('structureChanged', { count: nodeNames.value.length, action: 'update' })
        }
        return true
      },
      removeNode: () => {
        if (nodeNames.value.length > 1 && selectedIndex.value >= 0) {
          nodeNames.value.splice(selectedIndex.value, 1)
          selectedIndex.value = Math.max(0, selectedIndex.value - 1)
          void emitEvent('structureChanged', { count: nodeNames.value.length, action: 'remove' })
        }
        return true
      },
    })

    function onSelect(index: number, title: string): void {
      selectedIndex.value = index
      void emitEvent('nodeSelected', { index, title })
    }

    return () => {
      const isVertical = resolved.value.direction === 'vertical'
      const accent = typeof resolved.value.accentColor === 'string' && resolved.value.accentColor ? resolved.value.accentColor : '#2468f2'
      const tags = Array.isArray(resolved.value.tags) ? resolved.value.tags.map(String) : []

      const nodeChildren = nodeNames.value.map((title, idx) => {
        const active = idx === selectedIndex.value
        const nodeBox = h(
          'button',
          {
            type: 'button',
            'data-wf-node-index': String(idx),
            style: {
              padding: '10px 14px',
              borderRadius: '8px',
              border: `${active ? '2px' : '1px'} solid ${active ? accent : '#cbd5e1'}`,
              background: active ? `${accent}18` : 'var(--card, #ffffff)',
              color: 'var(--foreground, #151b26)',
              cursor: 'pointer',
              minWidth: '108px',
              textAlign: 'center' as const,
              fontSize: '13px',
            },
            onClick: (e: MouseEvent) => {
              e.stopPropagation()
              onSelect(idx, title)
            },
          },
          title,
        )
        if (idx === nodeNames.value.length - 1) return [nodeBox]
        return [
          nodeBox,
          h('span', { style: { color: accent, fontSize: '16px', padding: isVertical ? '4px 0' : '0 6px' } }, isVertical ? '↓' : '→'),
        ]
      }).flat()

      return h(
        'div',
        {
          class: 'vamis-block-workflow-canvas',
          style: {
            padding: '16px',
            border: '1px solid var(--border, #d4d6d9)',
            borderRadius: '8px',
            background: 'var(--card, #ffffff)',
          },
        },
        [
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' } }, [
            h('strong', { style: { fontSize: '14px' } }, String(resolved.value.title || '工作流画布')),
            h('div', { style: { display: 'flex', gap: '6px' } }, tags.map((tag) => h('span', {
              style: { fontSize: '11px', padding: '2px 8px', borderRadius: '10px', background: 'rgba(36,104,242,0.1)', color: '#2468f2' },
            }, tag))),
          ]),
          h('div', {
            style: {
              display: 'flex',
              flexDirection: isVertical ? 'column' : 'row',
              alignItems: isVertical ? 'flex-start' : 'center',
              flexWrap: 'wrap',
              gap: '4px',
            },
          }, nodeChildren),
          h('p', { style: { margin: '12px 0 0', fontSize: '12px', color: '#5c5f66' } }, '点击节点触发 nodeSelected 事件；外部按钮可通过 Block 动作 addNode / updateNode / removeNode 操作节点。'),
        ],
      )
    }
  },
})

export const workflowCanvasBlock = defineVamisBlock({
  type: 'demo-workflow-canvas',
  component: WorkflowCanvasComponent,
  contract: {
    protocol: 1,
    name: '工作流画布',
    description: '示例自定义 Block：流程节点编排画布（演示 props、事件、专有动作与普通数据域联动）',
    formItem: false,
    propsSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        title: { type: 'string', title: '画布标题', default: '设备接入审批流' },
        direction: { type: 'string', title: '节点方向', enum: ['horizontal', 'vertical'], default: 'horizontal' },
        accentColor: { type: 'string', title: '强调色', default: '#2468f2' },
        tags: { type: 'array', title: '流程标签', items: { type: 'string' }, default: ['通用示例'] },
      },
    },
    events: {
      nodeSelected: { label: '选中节点', description: '点击流程节点时触发，event.data 含 index 与 title' },
      structureChanged: { label: '结构变化', description: '节点增删或重命名后触发' },
    },
    actions: {
      addNode: { label: '新增节点', argsSchema: { type: 'object', properties: { title: { type: 'string' } } } },
      updateNode: { label: '更新节点名称', argsSchema: { type: 'object', properties: { title: { type: 'string' }, index: { type: 'number' } } } },
      removeNode: { label: '删除当前节点' },
    },
  },
})

export function createWorkflowCanvasSnippet(overrides: Partial<SchemaObject> = {}): SchemaObject {
  return {
    type: 'demo-workflow-canvas',
    name: 'workflowCanvas',
    props: {
      title: '设备接入审批流',
      direction: 'horizontal',
      accentColor: '#2468f2',
      tags: ['通用示例', '低码拼装'],
    },
    ...overrides,
  }
}
