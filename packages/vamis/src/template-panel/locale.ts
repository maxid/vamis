import { registerLocalePack } from '@maxid-open/vamis-core'

export const TEMPLATE_PANEL_LOCALES = {
  'zh-CN': {
    'TemplatePanel.title': '模板参数',
    'TemplatePanel.apply': '应用参数',
    'TemplatePanel.resetDraft': '重置参数草稿',
    'TemplatePanel.preview': '实时预览',
    'TemplatePanel.modifiedNotice': '当前页面已被手工修改，默认保留人工版本；确认覆盖请点「从模板重置」。',
    'TemplatePanel.forceReset': '从模板重置',
    'TemplatePanel.invalidTemplate': '模板无效，请检查参数与槽位定义',
  },
  'en-US': {
    'TemplatePanel.title': 'Template parameters',
    'TemplatePanel.apply': 'Apply parameters',
    'TemplatePanel.resetDraft': 'Reset parameter draft',
    'TemplatePanel.preview': 'Live preview',
    'TemplatePanel.modifiedNotice': 'The page has been modified manually. Human edits are kept by default; choose Reset from template to overwrite.',
    'TemplatePanel.forceReset': 'Reset from template',
    'TemplatePanel.invalidTemplate': 'Template is invalid; check parameter and slot definitions',
  },
}

let registered = false
export function registerTemplatePanelLocales(): void {
  if (registered) return
  registerLocalePack(TEMPLATE_PANEL_LOCALES)
  registered = true
}
