import type { UiTemplate } from '@maxid-open/vamis-core'

export type DetailBasicTemplateParams = {
  detailTitle: string
  sectionTitle: string
  nameLabel: string
  statusLabel: string
  ownerLabel: string
  backLabel: string
  detailUrl?: string
}

export const PRO_DETAIL_TEMPLATE: UiTemplate = {
  apiVersion: 'vamis.template/v1',
  kind: 'UiTemplate',
  metadata: {
    name: 'vamis-pro.preset.detail-basic',
    version: '1.0.0',
    title: '基础详情页',
    category: 'detail',
  },
  spec: {
    params: {
      type: 'object',
      required: ['detailTitle'],
      properties: {
        detailTitle: {
          type: 'string',
          title: '详情页标题',
          default: '详情信息',
          minLength: 1,
        },
        sectionTitle: {
          type: 'string',
          title: '属性分组标题',
          default: '基础信息',
          minLength: 1,
        },
        nameLabel: {
          type: 'string',
          title: '名称字段标签',
          default: '名称',
          minLength: 1,
        },
        statusLabel: {
          type: 'string',
          title: '状态字段标签',
          default: '状态',
          minLength: 1,
        },
        ownerLabel: {
          type: 'string',
          title: '负责人字段标签',
          default: '负责人',
          minLength: 1,
        },
        backLabel: {
          type: 'string',
          title: '返回按钮文案',
          default: '返回',
          minLength: 1,
        },
        detailUrl: {
          type: 'string',
          title: '详情数据源地址（选填）',
          description: '填写后绑定为 page.initApi；不填则直接使用宿主传入数据渲染',
          minLength: 1,
        },
      },
    },
    bindings: [
      { from: 'detailTitle', to: '/title', transform: 'text' },
      { from: 'sectionTitle', to: '/body/0/title', transform: 'text' },
      { from: 'nameLabel', to: '/body/0/items/0/label', transform: 'literal' },
      { from: 'statusLabel', to: '/body/0/items/1/label', transform: 'literal' },
      { from: 'ownerLabel', to: '/body/0/items/2/label', transform: 'literal' },
      { from: 'backLabel', to: '/body/1/label', transform: 'text' },
      { from: 'detailUrl', to: '/initApi', transform: 'urlApi' },
    ],
    schema: {
      type: 'page',
      title: '详情信息',
      body: [
        {
          type: 'property',
          column: 2,
          mode: 'table',
          title: '基础信息',
          items: [
            { label: '名称', content: '${name}' },
            { label: '状态', content: '${status}' },
            { label: '负责人', content: '${owner}' },
          ],
        },
        { type: 'button', actionType: 'goBack', label: '返回' },
      ],
    },
    requirements: {
      renderers: ['button', 'page', 'property'],
    },
  },
}
