import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(resolve(here, rel), 'utf8')

describe('input-date-range', () => {
  const vue = read('../../vamis/src/renderers/form/DateRange.vue')

  it('supports value formats, shortcuts, embed, extraName and actions', () => {
    for (const token of [
      'valueFormat',
      'displayFormat',
      'delimiter',
      'extraName',
      'shortcuts',
      'presetRange',
      'embed',
      'clearValue',
      'resetValue',
      "type === 'setValue'",
      'commitFromRaw',
      'range-start-iso',
      'minDuration',
      'applyDateRangePart',
      "env.translate('Calendar.startPick')",
      "env.translate('Calendar.endPick')",
      "env.translate('cancel')",
      "env.translate('confirm')",
    ]) {
      expect(vue).toContain(token)
    }
    const css = read('../../vamis-ui/src/styles.css')
    expect(css).toContain('.vamis-date-range__input')
    expect(css).toContain('.vamis-date-range__calendars')
    expect(css).toContain('--cal-between-bg')
    expect(css).toContain('.vamis-date-range__rangers')
    // 对齐 Amis `.DateRangePicker-rangers`：左对齐 inline-block + margin-right 32。
    expect(css).toContain('padding-block: 0;\n  padding-inline: 10px 0;')
    expect(css).toContain('margin-block: 0;\n  margin-inline: 0 32px;')
  })

  it('opens year/month views, keeps two months apart, and does not fork arrow hiding', () => {
    expect(vue).toContain("startView = 'years'")
    expect(vue).toContain("endView = 'years'")
    expect(vue).toContain("startView = 'months'")
    // Amis DateRangePicker 不隐藏内侧箭头；共享面板仍保留 hidePrevNav/hideNextNav 供 Calendar 自身使用。
    expect(vue).not.toContain('hide-next-nav')
    expect(vue).not.toContain('hide-prev-nav')
    expect(vue).toContain('clampApart')
    expect(vue).toContain('pickStartYear')
    expect(vue).toContain('pickEndMonth')
    const panel = read('../../vamis/src/renderers/calendar/DateCalendarPanel.vue')
    expect(panel).toContain('hidePrevNav')
    expect(panel).toContain('hideNextNav')
    expect(panel).toContain('const inMonth = cell.current')
    expect(vue).toContain('useAnimation')
    expect(vue).toContain('overlayContainerFrom')
    expect(vue).toContain('CalendarMobilePanel')
    expect(vue).toContain('confirmMobileRange')
  })

  it('reuses DateCalendarPanel twice instead of a second calendar stack', () => {
    const panels = vue.split('<DateCalendarPanel').length - 1
    expect(panels).toBeGreaterThanOrEqual(4)
    expect(vue).toContain('range-start-iso')
    expect(vue).toContain('vamis-date-range__actions')
    const panel = read('../../vamis/src/renderers/calendar/DateCalendarPanel.vue')
    expect(panel).toContain('rangeStartIso')
    expect(panel).toContain('is-range-start')
    expect(panel).toContain('is-range-end')
  })

  it('doc covers the Amis input-date-range chapters', () => {
    const doc = read('../../../website/src/components/form/input-date-range.md')
    for (const heading of [
      '## 基本用法',
      '## 默认值',
      '## 快捷键',
      '## 内嵌模式',
      '## 存成两个字段',
      '## 数据处理函数',
      '## 属性表',
      '## 事件表',
      '## 动作表',
      '### clear',
      '### reset',
      '### setValue',
      '## 和 Amis 文档的差异',
    ]) {
      expect(doc).toContain(heading)
    }
    expect(doc).toContain('extraName')
    expect(doc).toContain('shortcuts')
    expect(doc).toContain('embed')
    expect(doc).toContain('本周一到周日')
    expect(doc).toContain('{n}quartersago')
    expect(doc).toContain('1个月前')
    expect(doc).toContain('transform')
    expect(doc).toContain('clear_text')
  })
})
