import type { UiTemplate } from '@maxid-open/vamis-core'

export type PreferencesFormTemplateParams = {
  formTitle: string
  displayNameLabel: string
  darkModeLabel: string
  themeLabel: string
  defaultDisplayName: string
  defaultDarkMode: boolean
  defaultTheme: 'light' | 'dark' | 'system'
  submitLabel: string
  saveUrl?: string
}

export const PRO_PREFERENCES_FORM_TEMPLATE: UiTemplate = {
  apiVersion: 'vamis.template/v1',
  kind: 'UiTemplate',
  metadata: {
    name: 'vamis-pro.preset.preferences-form',
    version: '1.0.0',
    title: '偏好设置表单页',
    category: 'form',
  },
  spec: {
    params: {
      type: 'object',
      required: ['formTitle'],
      properties: {
        formTitle: {
          type: 'string',
          title: '设置页标题',
          default: '偏好设置',
          minLength: 1,
        },
        displayNameLabel: {
          type: 'string',
          title: '显示名称标签',
          default: '显示名称',
          minLength: 1,
        },
        darkModeLabel: {
          type: 'string',
          title: '深色模式标签',
          default: '深色模式',
          minLength: 1,
        },
        themeLabel: {
          type: 'string',
          title: '主题风格标签',
          default: '主题风格',
          minLength: 1,
        },
        defaultDisplayName: {
          type: 'string',
          title: '默认显示名称',
          default: '',
        },
        defaultDarkMode: {
          type: 'boolean',
          title: '默认开启深色模式',
          default: false,
        },
        defaultTheme: {
          type: 'string',
          title: '默认主题',
          enum: ['light', 'dark', 'system'],
          default: 'light',
        },
        submitLabel: {
          type: 'string',
          title: '提交按钮文案',
          default: '保存偏好',
          minLength: 1,
        },
        saveUrl: {
          type: 'string',
          title: '保存接口地址（选填）',
          description: '填写后绑定为 form.api；不填则仅本地提交',
          minLength: 1,
        },
      },
    },
    bindings: [
      { from: 'formTitle', to: '/title', transform: 'text' },
      { from: 'displayNameLabel', to: '/body/0/body/0/label', transform: 'text' },
      { from: 'darkModeLabel', to: '/body/0/body/1/label', transform: 'text' },
      { from: 'themeLabel', to: '/body/0/body/2/label', transform: 'text' },
      { from: 'defaultDisplayName', to: '/body/0/data/displayName', transform: 'text' },
      { from: 'defaultDarkMode', to: '/body/0/data/darkMode', transform: 'literal' },
      { from: 'defaultTheme', to: '/body/0/data/theme', transform: 'literal' },
      { from: 'submitLabel', to: '/body/0/actions/0/label', transform: 'text' },
      { from: 'saveUrl', to: '/body/0/api', transform: 'urlApi' },
    ],
    schema: {
      type: 'page',
      title: '偏好设置',
      body: [
        {
          type: 'form',
          mode: 'normal',
          wrapWithPanel: false,
          data: { displayName: '', darkMode: false, theme: 'light' },
          body: [
            { type: 'input-text', name: 'displayName', label: '显示名称', placeholder: '请输入显示名称' },
            { type: 'switch', name: 'darkMode', label: '深色模式' },
            {
              type: 'select',
              name: 'theme',
              label: '主题风格',
              options: [
                { label: '浅色', value: 'light' },
                { label: '深色', value: 'dark' },
                { label: '跟随系统', value: 'system' },
              ],
            },
          ],
          actions: [{ type: 'submit', label: '保存偏好', primary: true, level: 'primary' }],
        },
      ],
    },
    requirements: {
      renderers: ['form', 'input-text', 'page', 'select', 'switch'],
    },
  },
}
