import { afterEach, describe, expect, it } from 'vitest'
import {
  extendLocale,
  getDefaultLocale,
  localeFormatter,
  makeTranslator,
  normalizeLocale,
  registerLocale,
  registerLocalePack,
  removeLocaleData,
  setDefaultLocale,
} from '../src/locale'
import { dayjs, dayjsLocaleData, hasDayjsLocaleData, resolveDayjsLocale, syncDayjsLocale } from '../src/utils/dayjs'
import {
  calendarDefaultScheduleAction,
  calendarMonthCells,
  calendarMonthLabel,
  calendarMonthShort,
  calendarPickerMonthOptions,
  calendarPickerYearOptions,
  calendarWeekStart,
  calendarWeekdays,
} from '../src/utils/calendar'
import {
  displayInputDateValue,
  formatInputDate,
  inputDatePickerColumns,
  inputDatePickerTitle,
  resolveInputDateShortcuts,
} from '../src/utils/input-date'
import { imageToolbarActions } from '../src/utils/image'
import { filterTpl } from '../src/formula'
import '../src/filters-extra'
import { validateValue } from '../src/validate'
import { applySchemaLocale, replaceSchemaText, translateSchemaText } from '../src/utils/schema-locale'

describe('locale registry', () => {
  it('normalizes Amis locale aliases and formats translation variables', () => {
    expect(normalizeLocale('en')).toBe('en-US')
    expect(normalizeLocale('zh')).toBe('zh-CN')
    expect(normalizeLocale('de_DE')).toBe('de-DE')
    expect(localeFormatter('Hello {{user.name}}', { user: { name: 'Ada' } })).toBe('Hello Ada')
    expect(localeFormatter('\\{{literal}}')).toBe('{{literal}}')
  })

  it('registers extensions and falls back to the default locale, then the key', () => {
    registerLocale('ja-JP', { 'Form.submit': '送信', 'Custom.greet': 'こんにちは {{name}}' })
    const translate = makeTranslator('ja-JP')
    expect(translate('Form.submit')).toBe('送信')
    expect(translate('Custom.greet', { name: 'Ada' })).toBe('こんにちは Ada')
    expect(translate('Form.title')).toBe('表单')
    expect(translate('missing.key')).toBe('missing.key')

    extendLocale('ja-JP', { 'Form.submit': '更新' }, false)
    expect(translate('Form.submit')).toBe('送信')
    removeLocaleData('ja-JP', 'Custom.greet')
    expect(translate('Custom.greet')).toBe('Custom.greet')
  })

  it('uses a configured default locale as the fallback', () => {
    const previous = getDefaultLocale()
    setDefaultLocale('en')
    expect(makeTranslator('ja-JP')('Form.title')).toBe('Form')
    setDefaultLocale(previous)
  })
})

describe('registerLocalePack', () => {
  it('deduplicates by pack identity and normalized locale while preserving host presets and later overrides', () => {
    const keys = ['LocalePack.test.preset', 'LocalePack.test.greet', 'LocalePack.test.extra']
    try {
      extendLocale('en-US', { 'LocalePack.test.preset': 'Host preset EN' })
      const pack = {
        zh_CN: { 'LocalePack.test.preset': '内置中文预设' },
        en: {
          'LocalePack.test.preset': 'Pack preset EN',
          'LocalePack.test.greet': 'Hello {{name}}',
        },
      }
      registerLocalePack(pack)
      expect(makeTranslator('zh-CN')('LocalePack.test.preset')).toBe('内置中文预设')
      expect(makeTranslator('en-US')('LocalePack.test.preset')).toBe('Host preset EN')
      expect(makeTranslator('en-US')('LocalePack.test.greet', { name: 'Ada' })).toBe('Hello Ada')

      extendLocale('en-US', { 'LocalePack.test.greet': 'Host later {{name}}' })
      removeLocaleData('en-US', 'LocalePack.test.extra')
      registerLocalePack(pack)
      expect(makeTranslator('en-US')('LocalePack.test.greet', { name: 'Bo' })).toBe('Host later Bo')

      const otherPack = { 'en-US': { 'LocalePack.test.extra': 'Extra from other pack' } }
      registerLocalePack(otherPack)
      expect(makeTranslator('en-US')('LocalePack.test.extra')).toBe('Extra from other pack')
    } finally {
      removeLocaleData('zh-CN', keys)
      removeLocaleData('en-US', keys)
    }
  })
})

describe('schema locale and text replacement', () => {
  it('applies nested locale overrides without mutating the source schema', () => {
    const source = {
      type: 'form',
      title: '表单',
      'en-US': { type: 'panel', title: 'Account' },
      body: [{
        type: 'select',
        label: '姓名',
        'en-US': { label: 'Username' },
        options: [{ label: '选项', value: 'a', 'en-US': { label: 'Option' } }],
      }],
    }
    const localized = applySchemaLocale(source, 'en-US')
    expect(localized).toEqual({
      type: 'panel',
      title: 'Account',
      body: [{
        type: 'select',
        label: 'Username',
        options: [{ label: 'Option', value: 'a' }],
      }],
    })
    expect(source.title).toBe('表单')
    expect(source['en-US']).toEqual({ type: 'panel', title: 'Account' })
  })

  it('translates display keys and leaves unmatched literals and data containers unchanged', () => {
    registerLocalePack({
      'zh-CN': { 'Order.fields.amount': '金额' },
      'en-US': { 'Order.fields.amount': 'Amount' },
    })
    const source = {
      type: 'crud',
      name: 'Order.fields.amount',
      columns: [{ name: 'amount', label: 'Order.fields.amount' }],
      filter: { body: [{ type: 'input-text', name: 'orderNo', label: '订单号' }] },
      data: { title: 'Order.fields.amount', label: 'Order.fields.amount' },
    }
    expect(translateSchemaText(source, makeTranslator('zh-CN'))).toEqual({
      type: 'crud',
      name: 'Order.fields.amount',
      columns: [{ name: 'amount', label: '金额' }],
      filter: { body: [{ type: 'input-text', name: 'orderNo', label: '订单号' }] },
      data: { title: 'Order.fields.amount', label: 'Order.fields.amount' },
    })
    expect(translateSchemaText(source, makeTranslator('en-US')).columns[0].label).toBe('Amount')
    expect(source.columns[0].label).toBe('Order.fields.amount')
  })

  it('does not translate business display literals that collide with short locale keys', () => {
    const source = {
      type: 'combo',
      label: 'delete',
      resetValue: [{ text: 'reset' }],
      scaffold: { text: 'reset' },
      deleteBtn: { type: 'button', label: 'delete' },
      addBtn: { type: 'button', label: 'Combo.add' },
    }
    expect(translateSchemaText(source, makeTranslator('zh-CN'))).toEqual({
      type: 'combo',
      label: 'delete',
      resetValue: [{ text: 'reset' }],
      scaffold: { text: 'reset' },
      deleteBtn: { type: 'button', label: 'delete' },
      addBtn: { type: 'button', label: '新增' },
    })
  })

  it('replaces text recursively while protecting functional schema keys', () => {
    const source = {
      type: 'VAMIS_HOST',
      name: 'VAMIS_HOST',
      reload: 'VAMIS_HOST',
      tpl: 'VAMIS_HOST/docs',
      label: 'custom VAMIS_HOST',
      body: [{ tpl: 'VAMIS_HOST' }],
    }
    const output = replaceSchemaText(source, { VAMIS_HOST: 'https://vamis.example' }, ['label'])
    expect(output).toEqual({
      type: 'VAMIS_HOST',
      name: 'VAMIS_HOST',
      reload: 'VAMIS_HOST',
      tpl: 'https://vamis.example/docs',
      label: 'custom VAMIS_HOST',
      body: [{ tpl: 'https://vamis.example' }],
    })
    expect(source.tpl).toBe('VAMIS_HOST/docs')
  })

  it('supports callback ignores and longest replacement keys first', () => {
    const output = replaceSchemaText(
      { tpl: 'HOST + HOST', url: 'HOST' },
      { HOST: 'short', 'HOST + HOST': 'long' },
      (key) => key === 'url',
    )
    expect(output).toEqual({ tpl: 'long', url: 'HOST' })
  })
})

describe('localized validation messages', () => {
  it('translates built-in and custom locale-key messages', () => {
    const translate = makeTranslator('en-US')
    expect(validateValue({ type: 'input-text', required: true }, '', {}, translate)).toBe('This is required')
    expect(validateValue(
      { type: 'input-text', validations: { isNumeric: true }, validationErrors: { isNumeric: 'validate.isNumeric' } },
      'abc',
      {},
      translate,
    )).toBe('Please enter a number')
    expect(validateValue({ type: 'input-text', validations: { minLength: 2 } }, 'a', {}, translate)).toBe(
      'Please enter more, at least 2 characters.',
    )
  })
})

describe('locale resources for shared overlays and date pickers', () => {
  it('provides zh-CN and en-US copy with interpolation and missing-key fallback', () => {
    const zh = makeTranslator('zh-CN')
    const en = makeTranslator('en-US')
    expect(zh('Date.today')).toBe('今天')
    expect(en('Date.today')).toBe('Today')
    expect(en('Date.titleDate')).toBe('select month, year and day')
    expect(en('Date.hourslater', { hours: 2 })).toBe('2 hour(s) later')
    expect(zh('Date.unitYear', { year: 2026 })).toBe('2026年')
    expect(en('Date.unitYear', { year: 2026 })).toBe('2026')
    expect(en('DateRange.7daysago')).toBe('7 days ago')
    expect(en('DateRange.dayslater', { days: 3 })).toBe('Within 3 day(s)')
    expect(zh('DateRange.lastYear')).toBe('去年')
    expect(zh('Calendar.startPick')).toBe('开始时间')
    expect(en('Calendar.startPick')).toBe('Select start time')
    expect(en('Dialog.close')).toBe('Close')
    expect(en('Dialog.title')).toBe('Title')
    expect(zh('Alert.close')).toBe('关闭提示')
    expect(en('Alert.close')).toBe('Close alert')
    expect(en('Calendar.decadeRange', { from: 2020, to: 2029 })).toBe('2020 - 2029')

    registerLocale('xx-Test', { 'Date.today': 'Heute' })
    const custom = makeTranslator('xx-Test')
    expect(custom('Date.today')).toBe('Heute')
    expect(custom('Date.tomorrow')).toBe('明天')
    expect(custom('missing.key')).toBe('missing.key')
  })

  it('localizes date shortcuts and mobile picker titles/units by locale', () => {
    const now = new Date('2020-06-11T16:06:58+08:00')
    const zh = resolveInputDateShortcuts(
      ['now', 'today', 'yesterday', 'thisweek', 'endofthismonth', '2daysago', '3weekslater', '2quartersago'],
      {},
      now,
    )
    expect(zh.map((item) => item.label)).toEqual([
      '现在', '今天', '昨天', '本周一', '本月最后一天', '2天前', '3周后', '2季度前',
    ])
    const en = makeTranslator('en-US')
    const enShortcuts = resolveInputDateShortcuts(
      ['today', 'yesterday', '2daysago', '3weekslater', '1quartersago'],
      {},
      now,
      en,
    )
    expect(enShortcuts.map((item) => item.label)).toEqual([
      'Today', 'Yesterday', '2 day(s) ago', '3 week(s) later', '1 quarter(s) ago',
    ])
    expect(resolveInputDateShortcuts([{ label: 'Custom', date: now }], {}, now, en)[0].label).toBe('Custom')

    const date = dayjs('2020-06-11T16:06:58')
    const schema = { type: 'input-date', minDate: '1591862818' }
    expect(inputDatePickerTitle(['year', 'month', 'date'], en)).toBe('select month, year and day')
    expect(inputDatePickerTitle(['year', 'month', 'date', 'hours', 'minutes'], en)).toBe('select time')
    const zhPack = inputDatePickerColumns(date, schema, {}, now)
    expect(zhPack.title).toBe('选择年月日')
    expect(zhPack.columns[0][0]).toEqual({ value: 2020, text: '2020年' })
    expect(zhPack.columns[1][0]).toEqual({ value: 5, text: '06月' })
    expect(zhPack.columns[2][0]).toEqual({ value: 11, text: '11日' })
    const enPack = inputDatePickerColumns(date, schema, {}, now, en)
    expect(enPack.title).toBe('select month, year and day')
    expect(enPack.columns[0][0]).toEqual({ value: 2020, text: '2020' })
    expect(enPack.columns[1][0]).toEqual({ value: 5, text: '06' })
    expect(enPack.columns[2][0]).toEqual({ value: 11, text: '11' })
    const zhMonths = inputDatePickerColumns(date, { type: 'input-date', viewMode: 'months' }, {}, now)
    expect(zhMonths.title).toBe('选择年月')
    expect(zhMonths.columns[0][0].text).toBe('1920年')
    expect(zhMonths.columns[1][0].text).toBe('01月')
    const enMonths = inputDatePickerColumns(date, { type: 'input-date', viewMode: 'months' }, {}, now, en)
    expect(enMonths.title).toBe('Select month and year')
    expect(enMonths.columns[1][0].text).toBe('01')
  })

  it('localizes image toolbar actions and default calendar schedule dialog', () => {
    const en = makeTranslator('en-US')
    expect(imageToolbarActions({}, en).map((item) => item.label)).toEqual([
      'Rotate left', 'Rotate right', 'Zoom in', 'Zoom out', 'Original size',
    ])
    expect(imageToolbarActions({ toolbarActions: [{ key: 'zoomIn', label: 'Custom zoom' }] }, en)[0].label).toBe('Custom zoom')
    const enSchedule = calendarDefaultScheduleAction(en).dialog as {
      title: string
      body: { columns: Array<{ label: string }> }
    }
    expect(enSchedule.title).toBe('Schedule')
    expect(enSchedule.body.columns.map((column) => column.label)).toEqual(['Time', 'Content'])
    const zhSchedule = calendarDefaultScheduleAction().dialog as { title: string }
    expect(zhSchedule.title).toBe('日程')
  })
})

describe('dayjs locale formatting', () => {
  afterEach(() => {
    syncDayjsLocale('zh-CN')
  })

  it('maps app locales to loaded dayjs locales with default and English fallbacks', () => {
    expect(resolveDayjsLocale('en-US')).toBe('en')
    expect(resolveDayjsLocale('zh-CN')).toBe('zh-cn')
    expect(resolveDayjsLocale('ja-JP')).toBe('ja')
    expect(resolveDayjsLocale('de_DE')).toBe('de')
    expect(resolveDayjsLocale('pt-BR')).toBe('pt-br')
    expect(resolveDayjsLocale('fr-CA')).toBe('fr')
    expect(resolveDayjsLocale('xx-YY')).toBe('zh-cn')
    expect(resolveDayjsLocale('xx-YY', 'en-US')).toBe('en')
    expect(hasDayjsLocaleData('ja-JP')).toBe(true)
    expect(hasDayjsLocaleData('xx-YY')).toBe(false)
    expect(syncDayjsLocale('en-US')).toBe('en')
    expect(dayjs.locale()).toBe('en')
    expect(syncDayjsLocale('xx-YY', 'en-US')).toBe('en')
    expect(syncDayjsLocale('zh-CN')).toBe('zh-cn')
    expect(dayjs.locale()).toBe('zh-cn')
  })

  it('switches MMMM/dddd, relative time, and date picker display formats with locale', () => {
    syncDayjsLocale('en-US')
    expect(dayjs('2026-06-11').format('MMMM dddd')).toBe('June Thursday')
    expect(filterTpl('${d|fromNow}', { d: new Date() })).toMatch(/ago$/)
    expect(formatInputDate(dayjs('2026-06-11'), 'MMMM dddd', false, 'en-US')).toBe('June Thursday')
    expect(formatInputDate(dayjs('2026-06-11'), 'MMMM dddd', false, 'zh-CN')).toBe('六月 星期四')
    expect(
      displayInputDateValue(
        '2026-06-11',
        { type: 'input-date', valueFormat: 'YYYY-MM-DD', displayFormat: 'MMMM D, YYYY' },
        {},
        undefined,
        'en-US',
      ),
    ).toBe('June 11, 2026')
    syncDayjsLocale('zh-CN')
    expect(dayjs('2026-06-11').format('MMMM dddd')).toBe('六月 星期四')
    expect(filterTpl('${d|fromNow}', { d: new Date() })).toContain('前')
  })

  it('builds localized calendar labels, week starts, month names and wheel options', () => {
    const cursor = new Date(2021, 11, 1)
    const en = makeTranslator('en-US')
    expect(dayjsLocaleData('en-US')).toMatchObject({
      name: 'en',
      weekStart: 0,
      weekdaysMin: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
    })
    expect(dayjsLocaleData('en-US').monthsShort[0]).toBe('Jan')
    expect(dayjsLocaleData('zh-CN')).toMatchObject({ name: 'zh-cn', weekStart: 1 })
    expect(calendarWeekStart('en-US')).toBe(0)
    expect(calendarWeekStart('zh-CN')).toBe(1)
    expect(calendarWeekStart('xx-YY')).toBe(1)
    expect(calendarWeekdays('en-US')).toEqual(['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'])
    expect(calendarWeekdays('zh-CN')).toEqual(['一', '二', '三', '四', '五', '六', '日'])
    expect(calendarMonthShort(5, 'en-US')).toBe('Jun')
    expect(calendarMonthShort(11, 'zh-CN')).toBe('12月')
    expect(calendarMonthLabel(cursor, en, 'en-US')).toBe('Dec')
    expect(calendarMonthLabel(cursor, makeTranslator(), 'zh-CN')).toBe('12月')
    expect(calendarPickerYearOptions(cursor, 100, true, en)[100]).toEqual({ value: 2021, text: '2021' })
    expect(calendarPickerYearOptions(cursor)[100]).toEqual({ value: 2021, text: '2021年' })
    expect(calendarPickerMonthOptions(en)[7]).toEqual({ value: 7, text: '08' })
    expect(calendarPickerMonthOptions()[7]).toEqual({ value: 7, text: '08月' })
    const sundayFirst = calendarMonthCells(cursor, [], new Date(2021, 11, 1), 0)
    const mondayFirst = calendarMonthCells(cursor, [], new Date(2021, 11, 1), 1)
    expect(sundayFirst[0].date.getDate()).toBe(28)
    expect(sundayFirst[0].date.getMonth()).toBe(10)
    expect(mondayFirst[0].date.getDate()).toBe(29)
    expect(mondayFirst[0].date.getMonth()).toBe(10)
  })
})
