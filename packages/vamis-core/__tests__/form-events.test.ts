import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')

describe('form lifecycle / submission', () => {
  const vue = read('../../vamis/src/renderers/Form.vue')

  it('dispatches the Amis form lifecycle events', () => {
    for (const event of [
      "emitFormEvent('inited'",
      "emitFormEvent('initApiFinished'",
      "emitFormEvent('change'",
      "'validateSucc'",
      "'validateError'",
      "emitFormEvent('submitSucc'",
      "emitFormEvent('submitFail'",
      "emitFormEvent('formItemValidateSucc'",
      "emitFormEvent('formItemValidateError'",
      "emitFormEvent('asyncApiFinished'",
    ]) {
      expect(vue).toContain(event)
    }
  })

  it('initApiFinished payload is the form store plus a hidden __trigger', () => {
    expect(vue).toContain("emitFormEvent('initApiFinished', {}, { __trigger: trigger })")
    expect(vue).not.toContain("emitFormEvent('initApiFinished', { ...last, __trigger: trigger })")
    expect(vue).toContain("last && (trigger === 'init' || ok)")
    expect(vue).toContain('hideEventFields')
  })

  it('submitSucc puts API data on event.data.result and toasts only after the event', () => {
    expect(vue).toContain('createVamisEvent')
    expect(vue).toContain('eventEvalData')
    expect(vue).toContain("emitFormEvent('submitSucc', { result: result.data })")
    expect(vue).not.toContain("emitFormEvent('submitSucc', { result: result.payload })")
    const succAt = vue.indexOf("emitFormEvent('submitSucc', { result: result.data })")
    const successAt = vue.indexOf('const success = successMessage(result.payload)')
    const notifyAt = vue.indexOf("env.notify('success', success)")
    expect(succAt).toBeGreaterThan(-1)
    expect(successAt).toBeGreaterThan(succAt)
    expect(notifyAt).toBeGreaterThan(succAt)
    expect(vue).toContain('if (!succ.prevented && success)')
  })

  it('exposes validateItem / clearErrors for form actions', () => {
    expect(vue).toContain('function validateItem(')
    expect(vue).toContain('function clearErrors(')
    expect(vue).toContain('function doAction(')
    const item = read('../../vamis/src/renderers/FormItem.vue')
    expect(item).toContain('validateFormItem')
    expect(item).toContain('attachFormItemValidate')
  })

  it('awaits schema validate / onValidate through validateAsync', () => {
    expect(vue).toContain('async function validateAsync(')
    expect(vue).toContain('compileFormOnValidate')
    expect(vue).toContain('runFormOnValidate')
    expect(vue).toContain('await validateAsync()')
    expect(vue).toContain('if (!(await validateAsync()))')
    const item = read('../../vamis/src/renderers/FormItem.vue')
    expect(item).toContain('compileSchemaValidate')
    expect(item).toContain('runSchemaValidate')
    expect(item).toContain('schema.validate')
    const run = read('../src/actions/run.ts')
    expect(run).toContain('validateAsync')
    const doc = read('../../../website/src/components/form/formitem.md')
    expect(doc).toContain('### 自定义校验函数')
    expect(doc).toContain('"validate":')
    const formDoc = read('../../../website/src/components/form/index.md')
    expect(formDoc).toContain('onValidate:')
  })

  it('polls initApi / asyncApi until finished', () => {
    expect(vue).toContain('scheduleInitInterval')
    expect(vue).toContain('silentPolling')
    expect(vue).toContain('stopAutoRefreshWhen')
    expect(vue).toContain('pollFinished')
    expect(vue).toContain('initAsyncApi')
    expect(vue).toContain('asyncApi')
    expect(vue).toContain('formFinishedField')
    expect(vue).toContain('checkRemote')
    expect(vue).toContain("formFinishedField(props.schema, 'submit')")
    const doc = read('../../../website/src/components/form/index.md')
    expect(doc).toContain('### 轮询初始化请求')
    expect(doc).toContain('### 轮询提交请求')
    expect(doc).toContain('### asyncApiFinished')
    expect(doc).toContain('/api/mock2/form/asyncCheck')
    expect(doc).toContain('/api/mock2/page/initData')
    const asyncFinished = doc.slice(doc.indexOf('### asyncApiFinished'), doc.indexOf('## 动作表'))
    expect(asyncFinished).toContain('mockResponse')
    expect(asyncFinished).toContain('finished: true')
    expect(asyncFinished).not.toContain('/api/mock2/form/asyncCheck')
    expect(doc).not.toContain('**未接** `asyncApi`')
    expect(doc).not.toContain('**未接** `interval`')
    const mock = read('../../../playground/src/mock/handler.ts')
    const pageInit = mock.slice(
      mock.indexOf("pathname === '/api/mock2/page/initData'"),
      mock.indexOf("pathname === '/api/mock2/page/initDataError'"),
    )
    expect(pageInit).toContain('pageInitDateTime')
    expect(pageInit).not.toContain('2017-10-13')
    expect(mock).toContain('禁止还原成静态日期')
  })

  it('affixes the footer like Amis Panel-fixedBottom', () => {
    expect(vue).toContain('panelAffixFooter')
    expect(vue).toContain(':data-affix="affixFooter ? \'true\' : undefined"')
    expect(vue).toContain("affixFooter.value ? 'overflow-visible' : 'overflow-hidden'")
    const css = read('../../vamis-ui/src/styles.css')
    expect(css).toContain('.vamis-form-footer-wrap[data-affix]')
    expect(css).toContain('--affix-offset-bottom:')
    const doc = read('../../../website/src/components/form/index.md')
    expect(doc).toContain('### 固定底部栏')
    expect(doc).toContain('affixFooter: true')
    expect(doc).toContain('文档预览井限高 360px')
    expect(doc).not.toContain('**未接**。固定底部栏')
    expect(doc).not.toContain('缺 `affixFooter`')
    const play = read('../../../playground/src/style.css')
    expect(play).toContain('.doc-play__preview:has(.vamis-form-footer-wrap[data-affix])')
    expect(play).toContain('max-height: 360px')
  })

  it('prompts before leaving a dirty form', () => {
    expect(vue).toContain('promptPageLeave')
    expect(vue).toContain('formIsModified')
    expect(vue).toContain('formPromptPageLeaveMessage')
    expect(vue).toContain('beforeunload')
    expect(vue).toContain('env.blockRouting')
    expect(vue).toContain('snapshotPristine')
    expect(vue).toContain("if (trigger === 'init') snapshotPristine()")
    expect(vue).toContain('markSaved()')
    expect(vue).toContain('cloneData(store.pristine || initialFormData)')
    const env = read('../src/env.ts')
    expect(env).toContain('overrides.blockRouting')
    expect(env).toContain('opts?.blank')
    const doc = read('../../../website/src/components/form/index.md')
    expect(doc).not.toContain('**未接**。未保存离开')
    expect(doc).not.toContain('缺 `promptPageLeave`')
    expect(doc).toContain('promptPageLeaveMessage')
  })

  it('flattens parent keys when inheritData is false', () => {
    expect(vue).toContain('inheritData !== false')
    expect(vue).toContain('syncInheritedParentData')
    const core = read('../src/utils/form-item.ts')
    expect(core).toContain('inheritData === false')
    expect(core).toContain('publicScopeData(parentData)')
    const doc = read('../../../website/src/components/form/index.md')
    expect(doc).not.toContain('**未接**。`false` 时共用上层数据域')
    expect(doc).not.toContain('缺 `inheritData`')
    expect(doc).toContain('inheritData: false')
  })

  it('honors closeDialogOnSubmit when a dialog form finishes', () => {
    expect(vue).toContain('formClosesDialogOnSubmit')
    expect(vue).toContain('formClosesDialogOnSubmit(props.schema, close)')
    expect(vue).toContain('formClosesDialogOnSubmit(props.schema)')
    const core = read('../src/utils/form-item.ts')
    expect(core).toContain('schema?.closeDialogOnSubmit !== false')
    const overlay = read('../src/overlay.ts')
    expect(overlay).toContain('closeOnSubmit')
    const run = read('../src/actions/run.ts')
    expect(run).toContain('closeOnSubmit')
    const doc = read('../../../website/src/components/form/index.md')
    expect(doc).not.toContain('**未接**。提交时是否关闭弹窗')
    expect(doc).not.toContain('缺 `closeDialogOnSubmit`')
    expect(doc).toContain('closeDialogOnSubmit: false')
  })

  it('supports persistence, enter guard, autofocus and submit aftermath', () => {
    expect(vue).toContain('readPersisted')
    expect(vue).toContain('persistDataKeys')
    expect(vue).toContain('clearPersistDataAfterSubmit')
    expect(vue).toContain('preventEnterSubmit')
    expect(vue).toContain('focusFirstField')
    expect(vue).toContain('resetAfterSubmit')
    expect(vue).toContain('trimDeep')
    expect(vue).toContain('redirect')
  })

  it('doc covers the main Amis form chapters', () => {
    const doc = read('../../../website/src/components/form/index.md')
    for (const heading of [
      '## 基本用法',
      '## 表单展示',
      '### 默认模式',
      '### 水平模式',
      '### 内联模式',
      '### 底部按钮栏',
      '### 去掉表单边框',
      '### 固定底部栏',
      '## 表单静态展示',
      '## 表单项数据初始化',
      '## 表单提交',
      '## 表单校验',
      '## 重置表单',
      '## 表单数据域调试',
      '## 禁用数据链',
      '## 提交后行为',
      '## 持久化保存表单项数据',
      '## 禁用回车提交',
      '## 属性表',
      '## 事件表',
      '## 动作表',
      '## 和 Amis 文档的差异',
    ]) {
      expect(doc).toContain(heading)
    }
    expect(doc).toContain('persistData')
    expect(doc).toContain('preventEnterSubmit')
    expect(doc).toContain('submitSucc')
    expect(doc).toContain('rules')
  })
})
