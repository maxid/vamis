import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  applyOptionsAutoFill,
  dumpJoined,
  dumpOptionsValue,
  calcSelectOverlayWidth,
  countVisibleTagsByWidth,
  filterOptionTree,
  filterOptions,
  firstEnabledOption,
  omitSelectedOptions,
  runSelectFilterOption,
  selectOverlayPlacement,
  selectPopupHeight,
  splitOverflowTags,
  flattenOptions,
  flattenOptionMenuRows,
  flattenVisibleOptions,
  getSelectedOptions,
  hydrateSelectedOptions,
  isAllSelected,
  isOptionsEmpty,
  isOptionsVariableSource,
  matchOptionValue,
  normalizeOptions,
  optionValuesEqual,
  optionsAutoFillContext,
  optionNeedsDefer,
  optionsControlConfig,
  optionsDeferField,
  optionsItemHeight,
  optionsVirtualThreshold,
  optionsAddDialogSchema,
  optionsCreateBtnLabel,
  optionsEditDialogSchema,
  optionsEditDialogTitle,
  optionsEventPayload,
  optionsHasCustomControls,
  optionsOptionFromDialog,
  optionsFromPayload,
  insertOptionInTree,
  removeOptionFromTree,
  resolveDeferredOption,
  updateOptionInTree,
  optionsValueConfig,
  parseJoined,
  parseOptionsValue,
  resolveOptionsSource,
  toggleAllOptions,
  toggleOption,
} from '../src/utils/options'

const here = dirname(fileURLToPath(import.meta.url))

describe('normalizeOptions', () => {
  it('accepts standard objects, primitives, comma strings and maps', () => {
    expect(normalizeOptions(['A', 'B']).map((item) => item.value)).toEqual(['A', 'B'])
    expect(normalizeOptions('A,B,C').map((item) => item.label)).toEqual(['A', 'B', 'C'])
    expect(normalizeOptions({ a: 'A', b: 'B' })).toEqual([
      expect.objectContaining({ label: 'A', value: 'a' }),
      expect.objectContaining({ label: 'B', value: 'b' }),
    ])
    expect(normalizeOptions([{ label: 'A', value: 'a', extra: 1 }])[0]).toMatchObject({
      label: 'A',
      value: 'a',
      extra: 1,
    })
  })

  it('maps labelField / valueField and keeps disabled / children', () => {
    const list = normalizeOptions(
      [{ text: 'A', val: 'a', disabled: true, children: [{ text: 'A1', val: 'a1' }] }],
      'text',
      'val',
    )
    expect(list[0].label).toBe('A')
    expect(list[0].value).toBe('a')
    expect(list[0].disabled).toBe(true)
    expect(normalizeOptions([{ label: 'A', value: 'a' }])[0].disabled).toBeUndefined()
    expect(list[0].children?.[0]).toMatchObject({ label: 'A1', value: 'a1' })
  })

  it('keeps an omitted object value undefined like Amis normalizeOptions', () => {
    const list = normalizeOptions([
      { label: 'Parent', children: [{ label: 'Child' }] },
      { label: 'Leaf', id: 'legacy-id' },
    ])
    expect(list[0]?.value).toBeUndefined()
    expect(list[0]?.children?.[0]?.value).toBeUndefined()
    expect(list[1]?.value).toBeUndefined()
    expect(
      normalizeOptions(
        [{ label: 'Mapped', value: 'legacy-value', mapped: 'mapped-value' }],
        'label',
        'mapped',
      )[0]?.value,
    ).toBe('mapped-value')
    expect(
      normalizeOptions(
        [{ label: 'No mapped value', value: 'legacy-value' }],
        'label',
        'mapped',
      )[0]?.value,
    ).toBeUndefined()
  })

  it('does not invent a label when labelField is missing', () => {
    const list = normalizeOptions([{ text: 'A', value: 'a' }])
    expect(list[0].label).toBe('')
    expect(list[0].__labelMissing).toBe(true)
    expect(list[0].value).toBe('a')
    expect(normalizeOptions([{ text: 'A', value: 'a' }], 'text')[0].label).toBe('A')
  })

  it('keeps an explicit empty label distinct from a missing label', () => {
    const list = normalizeOptions([
      { label: '', value: 'empty' },
      { label: null, value: 'null' },
    ])
    expect(list[0].__labelMissing).toBeUndefined()
    expect(list[1].__labelMissing).toBe(true)
  })
})

describe('value join / extract', () => {
  const options = normalizeOptions([
    { label: 'A', value: 'a' },
    { label: 'B', value: 'b' },
    { label: 'C', value: 'c' },
  ])

  it('joins multiple values with delimiter by default', () => {
    const selected = getSelectedOptions('a,c', options, { multiple: true })
    expect(selected.map((item) => item.label)).toEqual(['A', 'C'])
    expect(dumpOptionsValue(selected, { multiple: true })).toBe('a,c')
    expect(dumpOptionsValue(selected, { multiple: true, delimiter: '|' })).toBe('a|c')
    expect(parseJoined('a|c', true, true, '|')).toEqual(['a', 'c'])
  })

  it('returns the option object when joinValues is false', () => {
    const selected = getSelectedOptions({ label: 'B', value: 'b' }, options, { joinValues: false })
    expect(dumpOptionsValue(selected, { joinValues: false })).toMatchObject({ label: 'B', value: 'b' })
    expect(dumpOptionsValue(selected, { multiple: true, joinValues: false })).toEqual([
      expect.objectContaining({ value: 'b' }),
    ])
  })

  it('extracts values when joinValues is false and extractValue is true', () => {
    const selected = getSelectedOptions(['a', 'b'], options, {
      multiple: true,
      joinValues: false,
      extractValue: true,
    })
    expect(dumpOptionsValue(selected, { multiple: true, joinValues: false, extractValue: true })).toEqual(['a', 'b'])
    expect(dumpOptionsValue(selected, { joinValues: false, extractValue: true })).toBe('a')
  })

  it('keeps dumpJoined / parseJoined for existing callers', () => {
    expect(parseJoined('a,b', true)).toEqual(['a', 'b'])
    expect(parseJoined('a,b', true, false)).toEqual(['a', 'b'])
    expect(dumpJoined(['a', 'b'], true)).toBe('a,b')
    expect(dumpJoined(['a'], false)).toBe('a')
    expect(parseOptionsValue('', { multiple: true })).toEqual([])
    expect(isOptionsEmpty('')).toBe(true)
    expect(isOptionsEmpty([])).toBe(true)
    expect(isOptionsEmpty('a')).toBe(false)
  })

  it('splits multiple string values even when joinValues is false', () => {
    expect(
      getSelectedOptions('a,b', options, {
        multiple: true,
        joinValues: false,
      }).map((item) => item.label),
    ).toEqual(['A', 'B'])
  })

  it('marks selected values that do not match loaded options', () => {
    expect(getSelectedOptions('missing', options)).toEqual([
      { label: 'missing', value: 'missing', __unmatched: true },
    ])
    expect(
      getSelectedOptions({ label: 'Legacy', value: 'legacy' }, options),
    ).toEqual([
      {
        label: 'Legacy',
        value: 'legacy',
        __unmatched: true,
      },
    ])
  })
})

describe('toggle / checkAll / selectFirst', () => {
  const options = normalizeOptions([
    { label: 'A', value: 'a' },
    { label: 'B', value: 'b', disabled: true },
    { label: 'C', value: 'c' },
  ])

  it('toggles multiple and clears single when clearable', () => {
    const once = toggleOption(options[0], [], { multiple: true })
    const twice = toggleOption(options[0], once, { multiple: true })
    expect(once.map((item) => item.value)).toEqual(['a'])
    expect(twice).toEqual([])
    expect(toggleOption(options[0], [options[0]], { clearable: true })).toEqual([])
    expect(toggleOption(options[2], [options[0]], {})[0].value).toBe('c')
  })

  it('does not select options without a usable value', () => {
    const missing = { label: 'Missing', value: undefined }
    expect(toggleOption(missing, [], {})).toEqual([])
    expect(toggleOption(missing, [options[0]], { multiple: true })).toEqual([options[0]])
    expect(toggleOption({ label: 'Empty', value: '' }, [], {})[0].value).toBe('')
    expect(toggleOption({ label: 'Null', value: null }, [], {})[0].value).toBeNull()
  })

  it('selects enabled options for checkAll and skips disabled', () => {
    const all = toggleAllOptions([], options)
    expect(all.map((item) => item.value)).toEqual(['a', 'c'])
    expect(isAllSelected(all, options)).toBe(true)
    expect(toggleAllOptions(all, options)).toEqual([])
    expect(firstEnabledOption(options)?.value).toBe('a')
  })

  it('filters by label or value', () => {
    expect(filterOptions(options, 'C').map((item) => item.value)).toEqual(['c'])
    expect(filterOptions(options, 'a').map((item) => item.value)).toEqual(['a'])
  })

  it('keeps group children when filtering the tree', () => {
    const tree = [
      { label: '法师', children: [{ label: '诸葛亮', value: 'zhugeliang' }] },
      { label: '战士', children: [{ label: '曹操', value: 'caocao' }, { label: '钟无艳', value: 'zhongwuyan' }] },
    ]
    const hit = filterOptionTree(tree, '曹')
    expect(hit).toHaveLength(1)
    expect(hit[0].label).toBe('战士')
    expect(hit[0].children?.map((item) => item.value)).toEqual(['caocao'])
    const byGroup = filterOptionTree(tree, '法')
    expect(byGroup).toHaveLength(1)
    expect(byGroup[0].label).toBe('法师')
    expect(byGroup[0].children).toHaveLength(1)
    expect(Array.isArray(byGroup[0].children)).toBe(true)
  })

  it('runs filterOption only when trusted', () => {
    const body = 'return options.filter((item) => String(item.weapon || "").includes(inputValue));'
    const list = [{ label: 'A', value: 'a', weapon: '扇' }]
    expect(runSelectFilterOption(list, '扇', body, false)).toBeNull()
    expect(runSelectFilterOption(list, '扇', body, true)?.map((item) => item.value)).toEqual(['a'])
    expect(runSelectFilterOption(list, '刀', body, true)).toEqual([])
  })

  it('hides selected leaves and splits overflow tags', () => {
    const tree = [
      { label: '法师', children: [{ label: '诸葛亮', value: 'a' }, { label: '曹操', value: 'b' }] },
    ]
    const hidden = omitSelectedOptions(tree, [{ label: '诸葛亮', value: 'a' }])
    expect(hidden[0].children?.map((item) => item.value)).toEqual(['b'])
    expect(splitOverflowTags(['a', 'b', 'c'], 2)).toEqual({ visible: ['a', 'b'], rest: ['c'] })
    expect(splitOverflowTags(['a', 'b'], 100).rest).toEqual([])
    expect(splitOverflowTags(['a'], Number.NaN).visible).toEqual(['a'])
    expect(splitOverflowTags(['a'], Number('undefined')).rest).toEqual([])
    expect(countVisibleTagsByWidth({
      containerWidth: 120,
      itemWidths: [50, 50, 50],
      moreWidth: 30,
    })).toBe(1)
    expect(countVisibleTagsByWidth({
      containerWidth: 400,
      itemWidths: [50, 50, 50],
      moreWidth: 30,
    })).toBe(3)
    expect(countVisibleTagsByWidth({
      containerWidth: 400,
      itemWidths: [50, 50, 50, 50],
      moreWidth: 30,
      maxVisibleCount: 2,
    })).toBe(2)
  })

  it('hydrates incomplete selected items without replacing complete labels', () => {
    const complete = {
      id: 1,
      engine: 'Original label',
      browser: 'Internet Explorer 4.0',
    }
    const pool = [
      { id: 2, engine: 'Fresh page label 2' },
      { id: 1, engine: 'Fresh page label 1' },
    ]
    const hydrated = hydrateSelectedOptions(
      [complete, { id: 2 }],
      pool,
      { labelField: 'engine', valueField: 'id' },
    )

    expect(hydrated[0]).toBe(complete)
    expect(hydrated[1]).toBe(pool[0])
  })

  it('flattens group headers and children into one menu row sequence', () => {
    const rows = flattenOptionMenuRows([
      { label: '独立项', value: 'solo' },
      {
        label: '分组 A',
        children: [
          { label: 'A-1', value: 'a1' },
          { label: 'A-2', value: 'a2' },
        ],
      },
    ])

    expect(rows.map((row) => row.kind)).toEqual([
      'option',
      'group',
      'option',
      'option',
    ])
    expect(rows.map((row) => row.kind === 'group' ? row.label : row.option.label)).toEqual([
      '独立项',
      '分组 A',
      'A-1',
      'A-2',
    ])
    expect(rows.map((row) => row.index)).toEqual([0, 1, 2, 3])
  })

  it('maps overlay width and align like Amis PopOverContainer', () => {
    expect(calcSelectOverlayWidth({ width: 300 }, 200)).toBe(300)
    expect(calcSelectOverlayWidth({ width: '80%' }, 200)).toBe(160)
    expect(calcSelectOverlayWidth({ width: '-100px' }, 240)).toBe('calc(240px - 100px)')
    expect(selectOverlayPlacement({ align: 'right' })).toBe('right-bottom-right-top')
    expect(selectOverlayPlacement({ align: 'center' })).toBe('center-bottom-center-top')
    expect(selectOverlayPlacement({})).toBe('auto')
    expect(selectPopupHeight(undefined)).toBe(320)
    expect(selectPopupHeight({})).toBe(320)
    expect(selectPopupHeight({ height: 400 })).toBe(400)
    expect(selectPopupHeight({ height: '280px' })).toBe(280)
    expect(selectPopupHeight({}, 400)).toBe(400)
    expect(selectPopupHeight({ height: 280 }, 400)).toBe(280)
  })
})

describe('source helpers', () => {
  it('detects data-scope variables versus api urls', () => {
    expect(isOptionsVariableSource('${items}')).toBe(true)
    expect(isOptionsVariableSource('$items')).toBe(true)
    expect(isOptionsVariableSource('/api/mock2/form/getOptions')).toBe(false)
    expect(isOptionsVariableSource('https://example.com/opt')).toBe(false)
    expect(resolveOptionsSource('${items}', { items: [{ label: 'A', value: 'a' }] })).toEqual([
      { label: 'A', value: 'a' },
    ])
  })

  it('reads options / items / value from payload', () => {
    expect(optionsFromPayload([{ label: 'A', value: 'a' }]).list).toHaveLength(1)
    expect(optionsFromPayload({ options: [{ label: 'A', value: 'a' }], value: 'a' })).toEqual({
      list: [{ label: 'A', value: 'a' }],
      value: 'a',
    })
    expect(optionsFromPayload({ items: [{ label: 'B', value: 'b' }] }).list).toEqual([{ label: 'B', value: 'b' }])
  })
})

describe('autoFill from selected options', () => {
  const options = normalizeOptions([
    { label: 'Option A', value: 'a' },
    { label: 'Option B', value: 'b' },
  ])

  it('maps single selection fields and respects fillIfNotSet', () => {
    const selected = getSelectedOptions('a', options, {})
    const filled = applyOptionsAutoFill(
      { 'option.instantValidate': '${label}' },
      selected,
      false,
      {},
      'fillIfNotSet',
    )
    expect(filled['option.instantValidate']).toBe('Option A')
    const skipped = applyOptionsAutoFill(
      { 'option.instantValidate': '${label}' },
      selected,
      false,
      { option: { instantValidate: 'kept' } },
      'fillIfNotSet',
    )
    expect(skipped['option.instantValidate']).toBeUndefined()
  })

  it('exposes items for multiple autoFill', () => {
    const ctx = optionsAutoFillContext(
      { type: 'select', multiple: true, options },
      'a,b',
      {},
      options,
    )
    expect(Array.isArray(ctx?.items)).toBe(true)
    expect((ctx?.items as { label: string }[]).map((item) => item.label)).toEqual(['Option A', 'Option B'])
  })
})

describe('schema helpers', () => {
  it('reads value config and create label', () => {
    expect(optionsValueConfig({ type: 'checkboxes' }).multiple).toBe(true)
    expect(optionsValueConfig({ type: 'multi-select', delimiter: '|', joinValues: false, extractValue: true })).toMatchObject({
      multiple: true,
      delimiter: '|',
      joinValues: false,
      extractValue: true,
    })
    expect(optionsCreateBtnLabel({ optionLabel: '员工' })).toBe('新增员工')
    expect(optionsCreateBtnLabel({ createBtnLabel: '添加' })).toBe('添加')
    expect(optionsEditDialogTitle({ optionLabel: '员工' })).toBe('编辑员工')
    expect(optionsHasCustomControls({})).toBe(false)
    expect(optionsHasCustomControls({ addControls: [] })).toBe(false)
    expect(optionsHasCustomControls({ addControls: [{ type: 'input-text', name: 'label' }] })).toBe(true)
    expect(optionsHasCustomControls({ editControls: [{ type: 'input-text', name: 'label' }] })).toBe(true)
    expect(optionsAddDialogSchema({}).title).toBe('新增选项')
    expect(optionsAddDialogSchema({ createBtnLabel: '添加节点' }).title).toBe('添加节点')
    expect(optionsAddDialogSchema({ addDialog: { title: '自定义新增' } }).title).toBe('自定义新增')
    expect((optionsAddDialogSchema({}).body as { body: { name?: string; required?: boolean }[] }).body[0]).toMatchObject({
      type: 'input-text',
      name: 'label',
      required: true,
    })
    expect(
      (optionsAddDialogSchema({
        addControls: [{ type: 'input-text', name: 'label' }, { type: 'input-text', name: 'value' }],
      }).body as { body: { name?: string }[] }).body.map((item) => item.name),
    ).toEqual(['label', 'value'])
    expect(optionsEditDialogSchema({ optionLabel: '节点' }).title).toBe('编辑节点')
    expect(optionsOptionFromDialog({ label: 'Folder' }, {})).toMatchObject({ label: 'Folder', value: 'Folder' })
    expect(optionsOptionFromDialog({ label: 'A', value: 1, idx: [0], parent: { label: 'P' } }, {})).toMatchObject({
      label: 'A',
      value: 1,
    })
    expect(optionsOptionFromDialog({ label: 'A', value: 1, idx: [0], parent: { label: 'P' } }, {}).idx).toBeUndefined()
    expect(optionsControlConfig({ editable: true, removable: true })).toMatchObject({
      editable: true,
      removable: true,
      checkAllBySearch: true,
    })
    expect(optionsControlConfig({ checkAllBySearch: false }).checkAllBySearch).toBe(false)
    expect(optionsControlConfig({ editApi: '/api/edit' }).editable).toBe(true)
    expect(optionsControlConfig({ deleteApi: '/api/del' }).removable).toBe(true)
    expect(optionsControlConfig({ editable: false, editApi: '/api/edit' }).editable).toBe(false)
    expect(optionsControlConfig({}).virtualThreshold).toBe(100)
    expect(optionsControlConfig({}).itemHeight).toBe(32)
    expect(optionsControlConfig({ virtualThreshold: 5, itemHeight: 48 })).toMatchObject({
      virtualThreshold: 5,
      itemHeight: 48,
    })
    expect(optionsVirtualThreshold({ virtualThreshold: 0 })).toBe(0)
    expect(optionsVirtualThreshold({ virtualThreshold: -1 })).toBe(100)
    expect(optionsVirtualThreshold({ virtualThreshold: 'x' })).toBe(100)
    expect(optionsItemHeight({ itemHeight: 0 })).toBe(32)
    expect(optionsItemHeight({ itemHeight: -8 })).toBe(32)
    expect(optionsItemHeight({ itemHeight: 44 })).toBe(44)
    expect(matchOptionValue('a', { label: 'A', value: 'a' })).toBe(true)
    expect(optionValuesEqual('1', 1)).toBe(true)
    expect(flattenOptions([{ label: 'P', value: 'p', children: [{ label: 'C', value: 'c' }] }]).map((item) => item.label)).toEqual([
      'P / C',
    ])
  })
})

describe('optionsEventPayload', () => {
  it('builds the public option event payload', () => {
    const payload = optionsEventPayload({
      data: {
        role: 'admin',
        __super: { hidden: true },
        __prev: { role: 'guest' },
        __changeReason: { type: 'api' },
      },
      name: 'owner',
      value: 'a',
      options: [{ label: 'A', value: 'a' }],
      item: { label: 'A', value: 'a' },
    })
    expect(payload).toEqual({
      role: 'admin',
      value: 'a',
      options: [{ label: 'A', value: 'a' }],
      items: [{ label: 'A', value: 'a' }],
      owner: 'a',
      item: { label: 'A', value: 'a' },
    })
    expect(payload).not.toHaveProperty('__prev')
    expect(payload).not.toHaveProperty('__changeReason')
  })
})

describe('option mutation dialog schemas', () => {
  it('does not run add/edit APIs before confirm events', () => {
    expect(optionsAddDialogSchema({ addApi: '/api/add' }).body).not.toHaveProperty('api')
    expect(optionsEditDialogSchema({ editApi: '/api/edit' }).body).not.toHaveProperty('api')
  })
})

describe('deferred option children', () => {
  it('loads a deferred node once and merges normalized children without dropping siblings', () => {
    const tree = normalizeOptions([
      { label: 'A', value: 'a', defer: true },
      { label: 'B', value: 'b', children: [{ label: 'B1', value: 'b1', defer: true }] },
      { label: 'C', value: 'c' },
    ])
    expect(optionsDeferField({})).toBe('defer')
    expect(optionsDeferField({ deferField: 'lazy' })).toBe('lazy')
    expect(optionNeedsDefer(tree[0])).toBe(true)
    expect(optionNeedsDefer({ label: 'A', value: 'a', defer: true, loaded: true })).toBe(false)

    const loaded = resolveDeferredOption(
      tree,
      tree[0],
      [
        { text: 'A1', id: 'a1' },
        { text: 'A2', id: 'a2', defer: true },
      ],
      { labelField: 'text', valueField: 'id' },
    )
    expect(loaded[0].loaded).toBe(true)
    expect(loaded[0].children?.map((item) => item.value)).toEqual(['a1', 'a2'])
    expect(loaded[0].children?.[1].defer).toBe(true)
    expect(loaded[2].value).toBe('c')

    const nested = resolveDeferredOption(tree, tree[1].children![0], [{ label: 'B1-1', value: 'b1-1' }])
    expect(nested[1].children?.[0].children?.[0].value).toBe('b1-1')
    expect(nested[1].children?.[0].loaded).toBe(true)
    expect(nested[0].children).toBeUndefined()
  })

  it('flattens only expanded descendants into one visible list', () => {
    const tree = normalizeOptions([
      { label: 'A', value: 'a', children: [{ label: 'A1', value: 'a1', children: [{ label: 'A1-1', value: 'a1-1' }] }] },
      { label: 'B', value: 'b' },
    ])
    const expanded = (item: typeof tree[number]) => item.value !== 'a1'
    expect(flattenVisibleOptions(tree, expanded).map((row) => [row.item.value, row.depth])).toEqual([
      ['a', 0],
      ['a1', 1],
      ['b', 0],
    ])
    expect(flattenVisibleOptions(tree, () => false).map((row) => row.item.value)).toEqual(['a', 'b'])
    expect(flattenVisibleOptions(tree, () => true).map((row) => row.depth)).toEqual([0, 1, 2, 0])
  })
})

describe('edit / delete tree', () => {
  it('updates and removes an option without dropping siblings', () => {
    const tree = normalizeOptions([
      { label: 'A', value: 'a' },
      { label: 'B', value: 'b', children: [{ label: 'B1', value: 'b1' }] },
      { label: 'C', value: 'c' },
    ])
    const edited = updateOptionInTree(tree, tree[0], { label: 'AA' })
    expect(edited[0]).toMatchObject({ label: 'AA', value: 'a' })
    expect(edited[1].children?.[0].value).toBe('b1')
    const nested = updateOptionInTree(tree, tree[1].children![0], { label: 'B1x' })
    expect(nested[1].children?.[0]).toMatchObject({ label: 'B1x', value: 'b1' })
    expect(removeOptionFromTree(tree, tree[2]).map((item) => item.value)).toEqual(['a', 'b'])
    expect(removeOptionFromTree(tree, tree[1].children![0])[1].children).toEqual([])
  })

  it('inserts at the root or as the first child', () => {
    const tree = normalizeOptions([
      { label: 'A', value: 'a' },
      { label: 'B', value: 'b', children: [{ label: 'B1', value: 'b1' }] },
    ])
    const rooted = insertOptionInTree(tree, null, { label: 'Z', value: 'z' })
    expect(rooted.map((item) => item.value)).toEqual(['z', 'a', 'b'])
    const nested = insertOptionInTree(tree, tree[1], { label: 'B0', value: 'b0' })
    expect(nested[1].children?.map((item) => item.value)).toEqual(['b0', 'b1'])
  })
})

describe('select uses the shared contract', () => {
  it('Select.vue and useOptionsControl consume core helpers', () => {
    const select = readFileSync(resolve(here, '../../vamis/src/renderers/form/Select.vue'), 'utf8')
    const hook = readFileSync(resolve(here, '../../vamis/src/optionsControl.ts'), 'utf8')
    expect(select).toContain('useOptionsControl')
    expect(select).toContain('VamisOverlay')
    expect(select).toContain('VamisPopUp')
    expect(select).toContain('overlayIsMobile')
    expect(select).toContain("'is-mobile': isMobile")
    expect(select).toContain('SELECT_PICKER_ITEM_HEIGHT')
    expect(select).toContain('selectPopupHeight')
    expect(select).toContain('CalendarWheel')
    expect(select).toContain('useMobileWheel')
    expect(select).toContain('useMobileTick')
    expect(select).toContain('vamis-select__mcheck')
    expect(select).toContain("'is-tick': useMobileTick")
    expect(select).toContain('v-if="useMobileWheel"')
    expect(select).toContain('#default="{ item, index, checked }"')
    expect(select).toContain('vamis-select__popover--sheet')
    expect(select).not.toContain('vamiss-select__popover--sheet')
    expect(select).toContain('vamis-select__search--sheet')
    expect(select).toContain('vamis-select__wheel-label')
    expect(select).toContain('POPUP_DEFAULT_HEIGHT')
    expect(select).toContain('confirmMobile')
    expect(select).toContain('countVisibleTagsByWidth')
    expect(select).toContain("'is-fold': foldTags")
    expect(select).toContain(':target="triggerEl"')
    expect(select).toContain('vamis-select__suffix')
    expect(select).toContain('showTagTip')
    expect(select).not.toContain('vamis-select__check--end')
    expect(select).toContain('@mouseenter="showTagTip($event, optionLabelText(item))"')
    expect(select).toContain('VamisTooltipLayer')
    expect(select).toContain('vamis-select-overflow__grid')
    expect(select).toContain('vamis-select__check')
    expect(select).toContain('ctl.config.value.editable')
    expect(select).toContain('ctl.config.value.removable')
    expect(select).toContain('VamisCaret')
    expect(select).toContain(':open="!isMobile && ctl.open.value"')
    expect(select).toContain('VamisClear')
    expect(select).toContain(':gap="4"')
    expect(select).not.toContain('Checkbox')
    expect(hook).toContain('loadOptionsFromSource')
    expect(hook).toContain('toggleAllOptions')
    expect(hook).toContain('dumpOptionsValue')
    expect(hook).toContain('isApiOutdated')
    expect(hook).toContain('editOption')
    expect(hook).toContain('deleteOption')
    expect(hook).toContain('persistOptionMutation')
  })

  it('select option styles use tokens and split hover from active', () => {
    const css = readFileSync(resolve(here, '../../vamis-ui/src/styles.css'), 'utf8')
    expect(css).toContain('--select-option-active-color: var(--primary)')
    expect(css).toContain('--select-option-hover-bg: color-mix(in oklch, var(--primary)')
    expect(css).not.toContain('--select-option-active-color: #2468f2')
    expect(css).not.toContain('--select-option-active-color: #1677ff')
    expect(css).toContain('--select-menu-bg')
    expect(css).toContain('--select-menu-bg: var(--card)')
    expect(css).toContain('--card: var(--colors-neutral-fill-11)')
    expect(css).toContain('--select-popover-gap: 4px')
    expect(css).toContain('.vamis-select__item.is-active')
    expect(css).toContain('.vamis-select__input.is-focused')
    expect(css).toContain('--select-search-height: 30px')
    expect(css).toContain('--select-check-size: 14px')
    expect(css).toContain('--select-invalid-color: var(--destructive)')
    expect(css).toContain('--select-group-color: var(--colors-neutral-text-5)')
    expect(css).toContain('--select-group-font-size: var(--fontSizeBase)')
    expect(css).toContain('--select-group-font-weight: var(--fontWeightNormal)')
    expect(css).toContain(
      '--select-group-line-height: calc(var(--fontSizeBase) * var(--lineHeightBase))',
    )
    expect(css).toContain('color: var(--select-group-color)')
    expect(css).toContain('font-size: var(--select-group-font-size)')
    expect(css).toContain('.vamis-select__check.is-checked:hover')
    expect(css).toContain('background: var(--checkbox-checked-hover)')
    expect(css).not.toContain('.vamis-select__item:hover .vamis-select__check:not(.is-checked)')
    expect(css).toContain('.vamis-select__search--box')
    expect(css).toContain('.vamis-select__chip-close')
    expect(css).toContain('.vamis-select__single.is-invalid')
    expect(css).toContain('.vamis-select__chip.is-invalid')
    expect(css).toContain('.vamis-tree__item-actions')
    expect(css).toContain('--select-pad-y: 4px')
    expect(css).toContain('padding-block: var(--select-pad-y);\n    padding-inline: var(--select-pad-x);')
    expect(css).toContain('.vamis-popup__cancel,\n  .vamis-popup__ok,\n  .vamis-date-sheet__cancel,\n  .vamis-date-sheet__ok')
    expect(css).toContain('font-size: var(--fontSizeBase)')
    expect(css).toContain('.vamis-select.is-mobile .vamis-caret--select svg')
    expect(css).toContain('transform: rotate(-90deg)')
    expect(css).toContain('--control-placeholder: var(--colors-neutral-text-6)')
    expect(css).toContain('color: var(--control-placeholder)')
    expect(css).toContain('.vamis-select__placeholder')
    expect(css).toContain('.vamis-select__suffix')
    expect(css).toContain(
      'background: var(--page-main-bg);\n    background-color: var(--page-main-bg);',
    )
    expect(css).not.toContain('min-height: calc(var(--control-h) - 2px)')
    // 清除钮色走色阶 text-7 / text-4，深色跟色阶翻转，不再单独覆盖
    expect(css).toContain('--select-clear-color: var(--colors-neutral-text-7)')
    expect(css).toContain('--select-clear-hover-color: var(--colors-neutral-text-4)')
    expect(css).toContain('color: var(--select-clear-color)')
    expect(css).not.toMatch(/\.vamis-select__clear:hover \{\s*color: var\(--foreground\)/)
    const clearStart = css.indexOf('.vamis-select__clear {')
    const clearBlock = css.slice(clearStart, css.indexOf('.vamis-select__clear svg {', clearStart))
    expect(clearBlock).toContain('transition: color var(--animation-duration)')
    expect(css).toContain('.vamis-select-overflow__grid')
    expect(css).toContain('.vamis-select-overflow .vamis-tooltip')
    expect(css).toContain('--tooltip-bg: var(--card)')
    expect(css).toContain('box-shadow: var(--control-focus-glow)')
    expect(css).not.toContain('box-shadow: 0 0 0 1px var(--primary)')
    expect(css).not.toMatch(/\.vamis-select__item:hover,\s*\.vamis-select__item\.is-active/)
    expect(css).not.toMatch(/\.vamis-select__popover \{[^}]*background: #fff/)
  })
})

describe('tree-select uses overlay chrome', () => {
  it('TreeSelect.vue Teleports through VamisOverlay and does not pin z-20', () => {
    const src = readFileSync(resolve(here, '../../vamis/src/renderers/form/TreeSelect.vue'), 'utf8')
    expect(src).toContain('VamisOverlay')
    expect(src).toContain('VamisPopUp')
    expect(src).toContain('overlayIsMobile')
    expect(src).toContain('useTreeField')
    expect(src).toContain('hideNodePathLabel')
    expect(src).toContain(':gap="4"')
    expect(src).not.toContain('absolute z-20')
    expect(src).not.toContain('树选择')
  })

  it('InputTree.vue keeps searchable chrome on tokens', () => {
    const src = readFileSync(resolve(here, '../../vamis/src/renderers/form/InputTree.vue'), 'utf8')
    const css = readFileSync(resolve(here, '../../vamis-ui/src/styles.css'), 'utf8')
    expect(src).toContain('useTreeField')
    expect(src).toContain('TreeSearchBox')
    expect(src).not.toContain('rounded-md')
    expect(src).toContain(':outline="tree.showOutline.value"')
    expect(css).toContain('.vamis-search-box')
    expect(css).toContain('var(--search-box-icon-color)')
  })

  it('tree CUD opens Dialog when addControls / editControls is set', () => {
    const src = readFileSync(resolve(here, '../../vamis/src/renderers/form/useTreeField.ts'), 'utf8')
    expect(src).toContain('optionsHasCustomControls')
    expect(src).toContain('optionsAddDialogSchema')
    expect(src).toContain('optionsEditDialogSchema')
    expect(src).toContain('openDialog')
    expect(src).toContain('addConfirm')
    expect(src).toContain('editConfirm')
  })
})
