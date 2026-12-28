export interface DateDisplayNonPropertyFieldMeta {
  owner: string
  reason: string
}

export function createDateDisplayNonPropertyFields(type: string): Record<string, DateDisplayNonPropertyFieldMeta> {
  return {
    type: {
      owner: `SchemaRenderer / RENDERER_DEFS ${type}（rest/StaticValue.vue 共享展示族）`,
      reason: `节点 type 保持 ${type}，同时决定展示默认格式、fromNow 标签和时区场景；${type} 独立 canonical，不改写 type。`,
    },
    id: {
      owner: 'SchemaRenderer 外层 .vamis-node nodeId',
      reason: '通用节点标识，StaticValue.vue 的日期分支自身不读取 id。',
    },
    className: {
      owner: 'StaticValue.vue 内层 span.vamis-date-field 与 SchemaRenderer 外层 nodeClass 同时消费 schema.className',
      reason: 'className 由外观通用槽位编辑；日期分支 rootClass 也消费，不建重复属性。',
    },
    style: {
      owner: 'StaticValue.vue rootStyle 与 SchemaRenderer 外层 nodeStyle 同时消费 schema.style',
      reason: '通用内联样式由外观通用槽位编辑，未调用 useCustomStyle。',
    },
    themeCss: {
      owner: '无运行时挂载：StaticValue.vue 日期分支未调用 useCustomStyle / CustomStyle',
      reason: '日期展示 styles 显式 []，不伪造 themeCss 区域；Amis 的 baseControlClassName 在 Vamis 未挂载。',
    },
    wrapperCustomStyle: {
      owner: '无运行时挂载：StaticValue.vue 未注入 wrapperCustomStyle',
      reason: '不声明 selectors，原值透传保真。',
    },
    onEvent: {
      owner: '事件页 EventEditor + 当前 canonical 的 3 个宿主鼠标事件',
      reason: '日期展示分支无 runOnEvent/dispatch 专有点位，click/mouseenter/mouseleave 由外层 .vamis-node 派发。',
    },
    visible: {
      owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
      reason: '公共状态组提供可见开关。',
    },
    visibleOn: {
      owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
      reason: '公共状态组提供条件显示表达式。',
    },
    tpl: {
      owner: 'StaticValue.vue 仅 multiline-text 分支读取 schema.tpl',
      reason: '日期分支只做 displayDate，不读取 tpl，不把其他 StaticValue 分支字段混入日期契约。',
    },
    kilobitSeparator: {
      owner: 'StaticValue.vue 仅 numberDisplay 分支读取 schema.kilobitSeparator',
      reason: '日期展示不消费数字格式字段，不虚报属性。',
    },
    precision: {
      owner: 'StaticValue.vue 仅 number 分支读取',
      reason: '日期展示不消费数字精度。',
    },
    prefix: {
      owner: 'StaticValue.vue 仅 number 分支读取',
      reason: '日期展示不消费数字前缀。',
    },
    suffix: {
      owner: 'StaticValue.vue 仅 number 分支读取',
      reason: '日期展示不消费数字后缀。',
    },
    affix: {
      owner: 'StaticValue.vue 仅 number 分支读取',
      reason: '日期展示不消费数字附加文案。',
    },
    percent: {
      owner: 'StaticValue.vue 仅 number 分支读取',
      reason: '日期展示不消费百分比格式。',
    },
    unitOptions: {
      owner: 'StaticValue.vue 仅 number 分支读取',
      reason: '日期展示不消费数字单位。',
    },
    defaultColor: {
      owner: 'StaticValue.vue 仅 color 分支读取',
      reason: '日期展示不消费颜色默认值。',
    },
    showValue: {
      owner: 'StaticValue.vue 仅 color 分支读取',
      reason: '日期展示不消费色值文本开关。',
    },
    dateFormat: {
      owner: '运行时未消费 schema.dateFormat',
      reason: '日期展示读取 format / displayFormat / valueFormat，dateFormat 不是真实字段。',
    },
    showSeconds: {
      owner: '运行时未消费 schema.showSeconds',
      reason: '日期展示秒级精度由 displayFormat/format/time 决定，不虚报开关。',
    },
    timezone: {
      owner: '运行时未消费 schema.timezone',
      reason: '日期展示只读取 displayTimeZone，timezone 不生效。',
    },
    native: {
      owner: '运行时未消费 schema.native',
      reason: '展示分支固定 span 文本，不接原生日期控件。',
    },
    strictMode: {
      owner: '运行时未消费 schema.strictMode',
      reason: '日期解析统一走 core normalizeDate/displayDate，不读 strictMode。',
    },
  }
}
