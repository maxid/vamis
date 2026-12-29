import type { UiTemplate } from '@maxid-open/vamis-core'

export type CrudResourceTemplateParams = {
  crudName: string
  pageTitle: string
  listUrl: string
  createUrl: string
  createButtonLabel: string
  titleColumnLabel: string
  perPage: number
}

export const PRO_CRUD_RESOURCE_TEMPLATE: UiTemplate = {
  apiVersion: 'vamis.template/v1',
  kind: 'UiTemplate',
  metadata: {
    name: 'vamis-pro.preset.crud-resource',
    version: '1.0.0',
    title: '通用 CRUD 资源页',
    category: 'crud',
  },
  spec: {
    params: {
      type: 'object',
      required: ['listUrl', 'createUrl'],
      properties: {
        crudName: {
          type: 'string',
          title: '列表实例名称',
          description: 'CRUD 组件 name，新建成功后按该名称定点刷新列表',
          default: 'ResourceCrud',
          minLength: 1,
          pattern: '^[A-Za-z_][A-Za-z0-9_]*$',
        },
        pageTitle: {
          type: 'string',
          title: '页面标题',
          default: '资源管理',
          minLength: 1,
        },
        listUrl: {
          type: 'string',
          title: '列表接口地址',
          default: '/api/items',
          minLength: 1,
        },
        createUrl: {
          type: 'string',
          title: '新建接口地址',
          default: '/api/items/create',
          minLength: 1,
        },
        createButtonLabel: {
          type: 'string',
          title: '新建按钮文案',
          default: '新建',
          minLength: 1,
        },
        titleColumnLabel: {
          type: 'string',
          title: '标题列名称',
          default: '标题',
          minLength: 1,
        },
        perPage: {
          type: 'integer',
          title: '每页条数',
          default: 20,
          minimum: 1,
          maximum: 200,
        },
      },
    },
    bindings: [
      { from: 'crudName', to: '/body/0/name', transform: 'literal' },
      {
        from: 'crudName',
        to: '/body/0/headerToolbar/0/dialog/body/onEvent/submitSucc/actions/0/target',
        transform: 'literal',
      },
      { from: 'pageTitle', to: '/title', transform: 'text' },
      { from: 'listUrl', to: '/body/0/api', transform: 'urlApi' },
      { from: 'createUrl', to: '/body/0/headerToolbar/0/dialog/body/api/url', transform: 'literal' },
      { from: 'createButtonLabel', to: '/body/0/headerToolbar/0/label', transform: 'text' },
      { from: 'titleColumnLabel', to: '/body/0/columns/1/label', transform: 'text' },
      { from: 'perPage', to: '/body/0/perPage', transform: 'literal' },
    ],
    schema: {
      type: 'page',
      title: '资源管理',
      body: [
        {
          type: 'crud',
          name: 'ResourceCrud',
          api: { url: '/api/items', method: 'get' },
          perPage: 20,
          syncLocation: false,
          columns: [
            { type: 'tpl', label: '行编号', tpl: '${id}' },
            { name: 'title', label: '标题' },
            { name: 'status', label: '状态' },
          ],
          filter: {
            type: 'form',
            mode: 'inline',
            wrapWithPanel: true,
            body: [{ type: 'input-text', name: 'keyword', label: '关键词' }],
            actions: [{ type: 'submit', label: '查询' }],
          },
          headerToolbar: [
            {
              type: 'button',
              actionType: 'dialog',
              label: '新建',
              level: 'primary',
              primary: true,
              dialog: {
                title: '新建资源',
                body: {
                  type: 'form',
                  name: 'ResourceCreateForm',
                  mode: 'normal',
                  wrapWithPanel: false,
                  api: { url: '/api/items/create', method: 'post' },
                  onEvent: {
                    submitSucc: {
                      actions: [{ actionType: 'reload', target: 'ResourceCrud' }],
                    },
                  },
                  body: [
                    { type: 'input-text', name: 'title', label: '标题', required: true },
                    {
                      type: 'select',
                      name: 'status',
                      label: '状态',
                      options: [
                        { label: '启用', value: 'active' },
                        { label: '停用', value: 'disabled' },
                      ],
                    },
                  ],
                },
                actions: [
                  { type: 'button', actionType: 'cancel', label: '取消' },
                  { type: 'button', actionType: 'confirm', primary: true, level: 'primary', label: '确认' },
                ],
              },
            },
          ],
        },
      ],
    },
    requirements: {
      renderers: ['button', 'crud', 'form', 'input-text', 'page', 'select', 'tpl'],
    },
  },
}
