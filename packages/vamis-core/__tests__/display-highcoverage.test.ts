import { describe, expect, it } from 'vitest'
import { AMIS_REGISTERED_ICON_KEYS, iconRegisteredKey } from '../src/utils/icon'
import { calendarFormatValue } from '../src/utils/calendar'
import { imageBoxSize, imagesSortItemStyle, imagesSortTypeLimit } from '../src/utils/image'
import {
  jsonAddChild,
  jsonGetAt,
  jsonPathString,
  jsonRemoveAt,
  jsonSearchPaths,
  jsonSetAt,
  jsonVirtualWindow,
} from '../src/utils/json-tree'
import { progressCircleGeometry } from '../src/utils/progress'

describe('Amis registerIcon table', () => {
  it('maps every Amis 6.13.0 registerIcon name to the bundled SVG key', () => {
    expect(Object.keys(AMIS_REGISTERED_ICON_KEYS).length).toBe(107)
    expect(iconRegisteredKey('plus')).toBe('plus')
    expect(iconRegisteredKey('add')).toBe('plus')
    expect(iconRegisteredKey('prev')).toBe('left-arrow')
    expect(iconRegisteredKey('next')).toBe('right-arrow')
    expect(iconRegisteredKey('full-screen')).toBe('fullscreen')
    expect(iconRegisteredKey('success')).toBe('success')
    expect(iconRegisteredKey('fail')).toBe('fail')
    expect(iconRegisteredKey('schedule')).toBe('schedule')
    expect(iconRegisteredKey('not-registered')).toBeUndefined()
  })
})

describe('progressCircleGeometry (rc-progress@3.4.2 Circle)', () => {
  it('circle defaults: size 80, r 46, -90deg, round cap offset', () => {
    const g = progressCircleGeometry({ value: 20, mode: 'circle' })
    expect(g.size).toBe(80)
    expect(g.strokeWidth).toBe(8)
    expect(g.radius).toBe(46)
    expect(g.gapDegree).toBe(0)
    expect(g.transform).toBe('rotate(-90deg)')
    expect(g.dasharray).toBe(`${Math.PI * 2 * 46}px ${Math.PI * 2 * 46}`)
    // (100-20)/100 * perimeter + 8/2
    expect(g.pathDashoffset).toBeCloseTo(0.8 * Math.PI * 2 * 46 + 4, 5)
    expect(g.opacity).toBe(1)
  })

  it('dashboard defaults to bottom 75deg; gapPosition moves the arc', () => {
    const bottom = progressCircleGeometry({ value: 50, mode: 'dashboard' })
    expect(bottom.gapDegree).toBe(75)
    expect(bottom.gapPosition).toBe('bottom')
    expect(bottom.transform).toBe('rotate(127.5deg)')
    expect(bottom.dasharray).toContain(`${Math.PI * 2 * 46 * (285 / 360)}px`)
    expect(progressCircleGeometry({ value: 50, mode: 'dashboard', gapPosition: 'top' }).transform).toBe(
      'rotate(307.5deg)',
    )
    expect(progressCircleGeometry({ value: 50, mode: 'dashboard', gapPosition: 'left' }).transform).toBe(
      'rotate(217.5deg)',
    )
    expect(progressCircleGeometry({ value: 50, mode: 'dashboard', gapPosition: 'right' }).transform).toBe(
      'rotate(37.5deg)',
    )
  })

  it('honors strokeWidth/radius and percent 0/100 opacity/cap rules', () => {
    const thin = progressCircleGeometry({ value: 60, mode: 'dashboard', strokeWidth: 4 })
    expect(thin.size).toBe(40)
    expect(thin.radius).toBe(48)
    expect(thin.pathDashoffset).toBeCloseTo((40 / 100) * (Math.PI * 2 * 48 * (285 / 360)) + 2, 5)
    expect(progressCircleGeometry({ value: 0, mode: 'circle' }).opacity).toBe(0)
    const full = progressCircleGeometry({ value: 100, mode: 'circle' })
    expect(full.pathDashoffset).toBe(0)
    expect(full.opacity).toBe(1)
  })
})

describe('Json tree helpers', () => {
  const tree = {
    a: 1,
    b: { c: 'hello', d: [1, 2, { e: true }] },
    long: 'needle here',
  }

  it('get/set/remove/add use immutable paths like react-json-view updateSrc', () => {
    expect(jsonGetAt(tree, ['b', 'd', 2, 'e'])).toBe(true)
    const edited = jsonSetAt(tree, ['b', 'c'], 'changed')
    expect((edited as typeof tree).b.c).toBe('changed')
    expect(tree.b.c).toBe('hello')
    const removed = jsonRemoveAt(tree, ['b', 'd', 2])
    expect((removed as typeof tree).b.d).toHaveLength(2)
    expect((removed as typeof tree).b.d).toEqual([1, 2])
    const added = jsonAddChild(tree, ['b'], 'newKey')
    expect((added as typeof tree).b).toMatchObject({ newKey: null })
    const appended = jsonAddChild(tree, ['b', 'd'], null)
    expect((appended as typeof tree).b.d).toHaveLength(4)
    expect((appended as typeof tree).b.d[3]).toBeNull()
  })

  it('formats paths and finds matches with ancestor paths', () => {
    expect(jsonPathString([])).toBe('$')
    expect(jsonPathString(['b', 'd', 2, 'e'])).toBe('$.b.d[2].e')
    expect(jsonPathString(['a-b', '0'])).toBe('$["a-b"][0]')
    const result = jsonSearchPaths(tree, 'needle')
    expect(result.matches).toEqual([['long']])
    expect(result.ancestors.has('$')).toBe(true)
    const keyMatch = jsonSearchPaths(tree, 'C')
    expect(keyMatch.matches).toContainEqual(['b', 'c'])
    expect(keyMatch.ancestors.has('$.b')).toBe(true)
  })

  it('computed virtual window pads only hidden rows', () => {
    expect(jsonVirtualWindow(210, 0, 240, 24, 6)).toEqual({
      start: 0,
      end: 22,
      topPad: 0,
      bottomPad: (210 - 22) * 24,
    })
    const mid = jsonVirtualWindow(210, 2400, 240, 24, 6)
    expect(mid.start).toBe(94)
    expect(mid.end).toBe(116)
    expect(mid.topPad).toBe(94 * 24)
    expect(mid.bottomPad).toBe((210 - 116) * 24)
  })
})

describe('Images sortType layout (Amis generateTranslate)', () => {
  it('limits same layouts and keeps even-R-C grids complete', () => {
    expect(imagesSortTypeLimit('sm-ss-sss-m')).toBe(4)
    expect(imagesSortTypeLimit('sss-ss-ms-m')).toBe(5)
    expect(imagesSortTypeLimit('sms-ss-sms-m')).toBe(6)
    expect(imagesSortTypeLimit('mss-ss-ssm-ss')).toBe(8)
    expect(imagesSortTypeLimit('even-2-3')).toBe(Infinity)
    expect(imagesSortTypeLimit(undefined)).toBe(Infinity)
  })

  it('produces exact sizes/transforms for sm-ss-sss-m and even grids', () => {
    const first = imagesSortItemStyle('sm-ss-sss-m', 0, 200, 112.5)
    expect(first.position).toBe('absolute')
    expect(first.boxSizing).toBe('content-box')
    expect(first.height).toBe('112.5px')
    expect(parseFloat(first.width)).toBeCloseTo((200 - 10) / 3, 6)
    const second = imagesSortItemStyle('sm-ss-sss-m', 1, 200, 112.5)
    expect(parseFloat(second.width)).toBeCloseTo(((200 - 10) / 3) * 2 + 5, 6)
    expect(second.height).toBe('53.75px')
    expect(parseFloat((second.transform || '').slice('translate('.length))).toBeCloseTo((200 - 10) / 3 + 5, 6)
    expect(second.transform).toContain(',0px)')
    const even = imagesSortItemStyle('even-2-2', 3, 200, 100)
    expect(even.width).toBe('97.5px')
    expect(even.height).toBe('47.5px')
    expect(even.transform).toBe('translate(102.5px,52.5px)')
    expect(imageBoxSize(112.5)).toBe('112.5px')
    expect(imageBoxSize('112.5')).toBe('112.5px')
  })
})

describe('Calendar value formatting', () => {
  it('writes valueFormat || format || X like DateControl', () => {
    const date = new Date(2021, 11, 11, 5, 14, 0)
    expect(calendarFormatValue(date, {})).toBe(String(Math.floor(date.getTime() / 1000)))
    expect(calendarFormatValue(date, { format: 'YYYY-MM-DD' })).toBe('2021-12-11')
    expect(calendarFormatValue(date, { format: 'YYYY-MM-DD', valueFormat: 'YYYY/MM/DD' })).toBe(
      '2021/12/11',
    )
  })
})
