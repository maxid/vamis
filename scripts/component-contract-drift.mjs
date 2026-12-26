/**
 * 已迁移组件契约漂移纯评估器。
 * 输入由 component-contract-plan.mjs 的真实 Vite SSR 查询 / buildPanelBody / EditorManager / resolveEditorEvents 采集，
 * 也可由测试传入夹具快照；本模块不扫描旧未迁移组件、不修改源码、不注册 locale。
 */

const NON_FIELD_TYPES = new Set([
  'collapse', 'collapse-group', 'tabs', 'tab', 'event-editor',
  'contract-property', 'contract-style', 'steps', 'step', 'wizard',
  'form', 'group', 'panel', 'fieldset', 'page', 'container', 'wrapper',
  'grid', 'row', 'col', 'service', 'dialog', 'drawer', 'actions',
])

function isRecord(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isTabKind(tab, id, zhTitle) {
  if (!isRecord(tab)) return false
  return tab.__editorId ? tab.__editorId === id : tab.title === zhTitle
}

function isFieldNode(node) {
  if (!isRecord(node) || typeof node.name !== 'string' || !node.name) return false
  if (node.panelCustomControl === true) return false
  return !NON_FIELD_TYPES.has(String(node.type || ''))
}

export function collectAllPanelNodes(nodes, out = []) {
  if (!Array.isArray(nodes)) return out
  for (const node of nodes) {
    if (!isRecord(node)) continue
    out.push(node)
    collectAllPanelNodes(node.body, out)
    if (Array.isArray(node.tabs)) {
      for (const tab of node.tabs) {
        if (isRecord(tab)) collectAllPanelNodes(tab.body, out)
      }
    }
  }
  return out
}

export function collectPropertyFieldNames(nodes, out = []) {
  if (!Array.isArray(nodes)) return out
  for (const node of nodes) {
    if (!isRecord(node)) continue
    if (node.type === 'tabs' && Array.isArray(node.tabs)) {
      for (const tab of node.tabs) {
        if (!isRecord(tab)) continue
        if (isTabKind(tab, 'appearance', '外观') || isTabKind(tab, 'events', '事件')) continue
        collectPropertyFieldNames(tab.body, out)
      }
      continue
    }
    if (isFieldNode(node)) out.push(node.name)
    collectPropertyFieldNames(node.body, out)
  }
  return out
}

function duplicatesOf(values) {
  const seen = new Set()
  const dup = new Set()
  for (const v of values) {
    if (seen.has(v)) dup.add(v)
    seen.add(v)
  }
  return [...dup]
}

function sameStringSet(a, b) {
  if (a.length !== b.length) return false
  const setB = new Set(b)
  return a.every((item) => setB.has(item))
}

function formatDiags(list) {
  return list.map((d) => `${d.path || ''}: ${d.reason || ''}`).join('; ')
}

export function evaluateContractDrift(input) {
  const errors = []
  const pending = []
  const canonicals = Array.isArray(input?.canonicals) ? input.canonicals : []
  const stats = { canonicalCount: canonicals.length, panelTypeCount: 0, propertyCount: 0, styleCount: 0, eventCount: 0 }
  const seenCanonicalLower = new Set()

  for (const entry of canonicals) {
    const canonicalType = String(entry?.canonicalType || entry?.contract?.type || '')
    const canonicalLower = canonicalType.toLowerCase()
    if (seenCanonicalLower.has(canonicalLower)) {
      errors.push(`[contract.index] canonical contract type "${canonicalType}" 在输入索引中重复`)
    }
    seenCanonicalLower.add(canonicalLower)

    const lookup = entry.contractLookup
    if (!lookup || lookup.status !== 'found') {
      errors.push(
        `[contract.lookup] canonical "${canonicalType}" getComponentContract 未返回 found（status=${lookup?.status || 'missing'}）：${formatDiags(lookup?.diagnostics || [])}`,
      )
      continue
    }
    const contract = entry.contract || lookup.contract
    if (contract.protocol !== 1) {
      errors.push(`[contract.protocol] canonical "${canonicalType}" protocol=${String(contract.protocol)}，期望 1`)
    }
    if (String(contract.type || '').toLowerCase() !== canonicalLower || String(lookup.canonicalType || '').toLowerCase() !== canonicalLower) {
      errors.push(`[contract.canonical] 契约 type=${String(contract.type)} / lookup.canonicalType=${String(lookup.canonicalType)} 与规范键 "${canonicalType}" 不一致`)
    }

    if (entry.localeStatus !== 'found') {
      errors.push(`[contract.locale.lookup] canonical "${canonicalType}" getComponentContractLocales 返回 ${entry.localeStatus}`)
    }
    const localeDiags = Array.isArray(entry.localeDiagnostics) ? entry.localeDiagnostics : []
    for (const diag of localeDiags) {
      errors.push(`[contract.locale] ${canonicalType} ${diag.path}: ${diag.reason}`)
    }

    const indexTypes = Array.isArray(entry.indexTypes) ? entry.indexTypes : []
    if (!indexTypes.some((t) => String(t).toLowerCase() === canonicalLower)) {
      errors.push(`[contract.index] canonical "${canonicalType}" 的 indexTypes 未包含规范 type 本身`)
    }
    for (const requested of indexTypes) {
      const itemLookup = entry.lookupsByType?.[requested]
      if (!itemLookup || itemLookup.status !== 'found') {
        errors.push(
          `[contract.index] type/alias "${requested}" 应命中 canonical "${canonicalType}"，实际 status=${itemLookup?.status || 'missing'}：${formatDiags(itemLookup?.diagnostics || [])}`,
        )
      } else if (String(itemLookup.canonicalType || '').toLowerCase() !== canonicalLower) {
        errors.push(`[contract.index] type/alias "${requested}" canonicalType=${itemLookup.canonicalType}，期望 ${canonicalType}`)
      }
    }

    const properties = Array.isArray(contract.properties) ? contract.properties : []
    const styles = Array.isArray(contract.styles) ? contract.styles : []
    const events = Array.isArray(contract.events) ? contract.events : []
    const actions = Array.isArray(contract.actions) ? contract.actions : []
    stats.propertyCount += properties.length
    stats.styleCount += styles.length
    stats.eventCount += events.length

    const propDup = duplicatesOf(properties.map((p) => p?.name))
    if (propDup.length) errors.push(`[contract.duplicate] canonical "${canonicalType}" contract.properties 属性名重复：${propDup.map((v) => `"${v}"`).join(', ')}`)
    const styleDup = duplicatesOf(styles.map((s) => s?.className))
    if (styleDup.length) errors.push(`[contract.duplicate] canonical "${canonicalType}" contract.styles className 重复：${styleDup.map((v) => `"${v}"`).join(', ')}`)
    const eventDup = duplicatesOf(events.map((e) => e?.eventName))
    if (eventDup.length) errors.push(`[contract.duplicate] canonical "${canonicalType}" contract.events eventName 重复：${eventDup.map((v) => `"${v}"`).join(', ')}`)
    const actionDup = duplicatesOf(actions.map((a) => a?.actionType))
    if (actionDup.length) errors.push(`[contract.duplicate] canonical "${canonicalType}" contract.actions actionType 重复：${actionDup.map((v) => `"${v}"`).join(', ')}`)

    for (const style of styles) {
      const selectors = Array.isArray(style?.selectors) ? style.selectors : []
      const selDup = duplicatesOf(selectors.map((s) => s?.selector))
      if (selDup.length) errors.push(`[contract.duplicate] 样式区域 "${style.className}" selector 重复：${selDup.join(', ')}`)
      const fieldKeyDup = duplicatesOf(selectors.map((s) => (s?.isRoot ? 'root' : s?.selector)))
      if (fieldKeyDup.length) {
        errors.push(`[contract.duplicate] 样式区域 "${style.className}" selector 生成的 wrapperCustomStyle key 冲突：${fieldKeyDup.join(', ')}`)
      }

      const rs = entry.runtimeStyles || { canDetermine: false, keys: [] }
      if (!rs.canDetermine || rs.unresolved) {
        pending.push(`[待核] ${canonicalType} 样式区域 "${style.className}"（className）运行时挂载无法静态判定：host/共享壳或动态 classNames，未按未挂载误报`)
      } else {
        const runtimeKeys = Array.isArray(rs.keys) ? rs.keys : []
        if (!runtimeKeys.includes(style.className)) {
          errors.push(
            `[style.runtime.mount] canonical "${canonicalType}" contract-style className="${style.className}" 在运行时扫描不到真实挂载：useCustomStyle classNames 键为 [${runtimeKeys.join(', ')}]（文件：${(rs.files || []).join(', ')}）`,
          )
        }
      }
    }

    const contractEventNames = events.map((e) => e.eventName)
    for (const evItem of Array.isArray(entry.events) ? entry.events : []) {
      const type = String(evItem?.type || '')
      const expectedNames = Array.isArray(entry.expectedEventsByType?.[type])
        ? entry.expectedEventsByType[type].map(String)
        : contractEventNames
      if (evItem.source !== 'contract') {
        errors.push(`[event.source] type="${type}" 已迁事件 resolveEditorEvents 来源必须为 contract，当前为 "${String(evItem.source)}"（不得回退 legacy/generic 提供新增能力）`)
      }
      const resolvedNames = Array.isArray(evItem.eventNames) ? evItem.eventNames : []
      const resolvedDup = duplicatesOf(resolvedNames)
      if (resolvedDup.length) errors.push(`[event.duplicate] type="${type}" resolveEditorEvents 事件名重复：${resolvedDup.join(', ')}`)
      if (!sameStringSet(resolvedNames, expectedNames)) {
        errors.push(`[event.contract.mismatch] type="${type}" resolveEditorEvents 事件 [${resolvedNames.join(', ')}] 与场景契约事件 [${expectedNames.join(', ')}] 不一致`)
      }
      const optionNames = Array.isArray(evItem.eventOptionNames) ? evItem.eventOptionNames : []
      const optionDup = duplicatesOf(optionNames)
      if (optionDup.length) errors.push(`[event.duplicate] type="${type}" eventsForType 事件菜单项名称重复：${optionDup.join(', ')}`)
      if (!sameStringSet(optionNames, expectedNames)) {
        errors.push(`[event.options] type="${type}" eventsForType 菜单项 [${optionNames.join(', ')}] 与场景契约事件 [${expectedNames.join(', ')}] 不一致（legacy/generic 新增能力混入或漏项）`)
      }
      if (Array.isArray(evItem.managerEvents)) {
        if (!sameStringSet(evItem.managerEvents, expectedNames)) {
          errors.push(`[event.manager] type="${type}" Manager.getPluginEvents 事件 [${evItem.managerEvents.join(', ')}] 与场景契约事件 [${expectedNames.join(', ')}] 不一致`)
        }
      }
    }

    const contractStyleClassNames = styles.map((s) => s.className)
    for (const panel of Array.isArray(entry.panels) ? entry.panels : []) {
      stats.panelTypeCount += 1
      const type = String(panel?.type || '')
      if (panel.buildError) errors.push(`[panel.build] ${type} buildPanelBody 抛错：${panel.buildError}`)
      for (const diag of panel.propertyDiagnostics || []) {
        errors.push(`[panel.property.ref] ${type} ${diag.path}: ${diag.reason}`)
      }
      for (const diag of panel.styleDiagnostics || []) {
        errors.push(`[panel.style.ref] ${type} ${diag.path}: ${diag.reason}`)
      }
      if (panel.managerError) errors.push(`[manager.build] ${type} EditorManager 构建抛错：${panel.managerError}`)
      for (const diag of panel.managerPropertyDiagnostics || []) {
        errors.push(`[manager.property.diagnostics] ${type} ${diag.path}: ${diag.reason}`)
      }
      for (const diag of panel.managerStyleDiagnostics || []) {
        errors.push(`[manager.style.diagnostics] ${type} ${diag.path}: ${diag.reason}`)
      }
      for (const diag of panel.managerEventDiagnostics || []) {
        errors.push(`[manager.event.diagnostics] ${type} ${diag.path}: ${diag.reason}`)
      }

      const consumed = Array.isArray(panel.styleConsumed) ? panel.styleConsumed : []
      const consumedDup = duplicatesOf(consumed)
      if (consumedDup.length) errors.push(`[panel.style.duplicate] ${type} 样式组合消费 className 重复：${consumedDup.join(', ')}`)
      for (const cn of contractStyleClassNames) {
        if (!consumed.includes(cn)) {
          errors.push(`[panel.style.consume] ${type} 契约样式区域 "${cn}" 未被面板样式组合生成/消费`)
        }
      }

      const autoProps = properties.filter((p) => p?.edit === 'auto')
      const allContractPropNames = properties.map((p) => p?.name).filter(Boolean)
      const rawNames = Array.isArray(panel.rawPropertyFieldNames) ? panel.rawPropertyFieldNames : collectPropertyFieldNames(panel.rawBody)
      for (const name of allContractPropNames) {
        const rawCount = rawNames.filter((n) => n === name).length
        if (rawCount > 1) {
          errors.push(`[panel.property.duplicate] ${type}: contract property "${name}" appears ${rawCount} times in raw handwritten property fields`)
        }
      }

      for (const [label, body] of [['buildPanelBody', panel.buildBody], ['Manager', panel.managerBody]]) {
        if (!Array.isArray(body)) {
          if (!panel.buildError) errors.push(`[panel.build] ${type} ${label} 面板 body 不是数组`)
          continue
        }
        const fieldNames = collectPropertyFieldNames(body)
        for (const prop of autoProps) {
          const count = fieldNames.filter((n) => n === prop.name).length
          if (count > 1) {
            errors.push(`[panel.property.duplicate] ${type}: contract auto property "${prop.name}" appears ${count} times in ${label} panel`)
          }
        }

        const nodes = collectAllPanelNodes(body)
        for (const leftover of nodes.filter((n) => n.type === 'contract-style')) {
          errors.push(`[panel.style.unresolved-ref] ${type} ${label} 面板残留未解析 contract-style 引用 className="${String(leftover.className || '')}"`)
        }
        for (const style of styles) {
          const cn = style.className
          const baseGroups = nodes.filter((n) => n.__editorId === `contract-style:base:${cn}`).length
          const baseFields = nodes.filter((n) => n.type === 'theme-base-fields' && n.classname === cn).length
          if (baseGroups > 1 || baseFields > 1) {
            errors.push(`[panel.style.duplicate] ${type} ${label} 样式区域 "${cn}" 重复生成基础组/字段（baseGroup=${baseGroups}, theme-base-fields=${baseFields}）`)
          }
          if (baseGroups !== baseFields) {
            errors.push(`[panel.style.group] ${type} ${label} 样式区域 "${cn}" 基础组与 theme-base-fields 数量不一致（${baseGroups} vs ${baseFields}）`)
          }
          const selectors = Array.isArray(style.selectors) ? style.selectors : []
          const cssGroups = nodes.filter((n) => n.__editorId === `contract-style:css:${cn}`).length
          if (cssGroups !== (selectors.length > 0 ? 1 : 0)) {
            errors.push(`[panel.style.group] ${type} ${label} 样式区域 "${cn}" 自定义样式组数量异常：期望 ${selectors.length > 0 ? 1 : 0}，实际 ${cssGroups}`)
          }
          for (const sel of selectors) {
            const key = sel.isRoot ? 'root' : sel.selector
            const fieldName = `wrapperCustomStyle[${key}]`
            const fields = nodes.filter((n) => n.name === fieldName)
            if (fields.length !== 1 || fields[0]?.selector !== key) {
              errors.push(`[panel.style.selector] ${type} ${label} 样式区域 "${cn}" selector 字段 "${fieldName}" 期望恰好 1 个且 selector=${key}，实际数量 ${fields.length}`)
            }
          }
        }
      }

      for (const [label, keys] of [
        ['legacyFieldsForPanel', panel.legacyFieldKeys],
        ['typeProps', panel.typePropKeys],
        ['fieldsForType', panel.fieldsForTypeKeys],
      ]) {
        if (!Array.isArray(keys)) continue
        const dup = duplicatesOf(keys)
        if (dup.length) errors.push(`[panel.legacy.duplicate] ${type} ${label} legacy 字段键重复：${dup.join(', ')}`)
      }
    }
  }

  return { errors, pending, stats }
}

const SHARED_SHELL_STYLE_SOURCES = {
  formitem: ['FormItem.vue'],
  control: ['FormItem.vue'],
}

export function canonicalStyleScanFiles(canonicalType, registryFiles = []) {
  const out = []
  for (const file of Array.isArray(registryFiles) ? registryFiles : []) {
    if (typeof file === 'string' && file && !out.includes(file)) out.push(file)
  }
  const extras = SHARED_SHELL_STYLE_SOURCES[String(canonicalType || '').toLowerCase()] || []
  for (const file of extras) {
    if (!out.includes(file)) out.push(file)
  }
  return out
}
