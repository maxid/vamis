#!/usr/bin/env node
/**
 * 固定口径的演示组装胶水有效代码行数统计脚本（共性规划 §9.5 线 B 指标 2 / D-B1 / D-B2 专用）。
 *
 * 口径定义（各批次不得更改）：
 * 1. 统计单位为单个顶层函数声明块（支持 `export function foo(...) {...}` 或 `export const foo = (...) => {...}`），
 *    用括号配对截取该声明从起始关键字到闭合大括号的完整源码（字符串/模板/注释内的大括号不计入配对）。
 * 2. 有效代码行 = 去除块注释与单行注释（字符串字面量内的 `//` 如 URL 不视为注释）后，trim 非空的行数。
 * 3. 只统计目标函数自身声明块（内部嵌套函数与字面量算在内），不递归计入外部共享 helper 定义；
 *    若需对比「含私有 helper 的完整模块」，用整文件口径 `--whole-file` 另行报告并注明口径。
 *
 * 用法：
 *   node scripts/pro-benchmark-loc.mjs --target playground/src/examples/pro/benchmark-list-pages.ts#buildCrudGeneralPage [--target ...]
 *   node scripts/pro-benchmark-loc.mjs --pair crud-general=<file>#<fn> --pair crud-declarative=<file>#<fn>   # 多对时按声明顺序两两配对（native 在前，declarative 在后）
 *   可加 --json 只输出 JSON，或 --out <path> 把 JSON 同时写入文件。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function stripCommentsPreserveLines(src) {
  let out = ''
  let i = 0
  let state = 'code'
  let quote = ''
  while (i < src.length) {
    const ch = src[i]
    const next = src[i + 1]
    if (state === 'code') {
      if (ch === '/' && next === '/') {
        state = 'line-comment'
        i += 2
        continue
      }
      if (ch === '/' && next === '*') {
        state = 'block-comment'
        i += 2
        continue
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        state = 'string'
        quote = ch
        out += ch
        i++
        continue
      }
      out += ch
      i++
      continue
    }
    if (state === 'line-comment') {
      if (ch === '\n') {
        state = 'code'
        out += '\n'
      }
      i++
      continue
    }
    if (state === 'block-comment') {
      if (ch === '*' && next === '/') {
        state = 'code'
        i += 2
      } else {
        if (ch === '\n') out += '\n'
        i++
      }
      continue
    }
    if (state === 'string') {
      if (ch === '\\') {
        out += ch + (next ?? '')
        i += 2
        continue
      }
      if (ch === quote) {
        state = 'code'
        out += ch
      } else {
        out += ch
      }
      i++
    }
  }
  return out
}

function extractFunctionBlock(text, fnName) {
  const re = new RegExp(`(?:export\\s+)?(?:async\\s+)?function\\s+${fnName}\\b|(?:export\\s+)?const\\s+${fnName}\\s*=(?!=)`, 'm')
  const m = re.exec(text)
  if (!m) throw new Error(`function not found: ${fnName}`)
  const start = m.index
  // Find first '{' that opens the function body (skip parameter default object literals by tracking parens).
  let i = start
  let paren = 0
  let seenParen = false
  for (; i < text.length; i++) {
    const ch = text[i]
    if (ch === '(') {
      paren++
      seenParen = true
    } else if (ch === ')') {
      paren--
    } else if (ch === '{' && paren === 0) {
      if (seenParen) {
        const before = text.slice(start, i)
        const isArrow = /=>\s*$/.test(before) || /function\s+\w+/.test(before)
        if (isArrow || before.includes('function')) break
      }
    }
  }
  const cleaned = stripCommentsPreserveLines(text.slice(i))
  let depth = 0
  let end = -1
  for (let j = 0; j < cleaned.length; j++) {
    if (cleaned[j] === '{') depth++
    else if (cleaned[j] === '}') {
      depth--
      if (depth === 0) {
        end = i + j + 1
        break
      }
    }
  }
  if (end < 0) throw new Error(`unbalanced braces in ${fnName}`)
  return text.slice(start, end)
}

function measureTarget(spec) {
  const hashIdx = spec.lastIndexOf('#')
  if (hashIdx <= 0) throw new Error(`--target expects <file>#<fnName>, got: ${spec}`)
  const file = spec.slice(0, hashIdx)
  const fn = spec.slice(hashIdx + 1)
  const abs = path.resolve(repo, file)
  const text = fs.readFileSync(abs, 'utf8')
  const block = extractFunctionBlock(text, fn)
  const cleaned = stripCommentsPreserveLines(block)
  const physicalLines = block.split('\n').length
  const effectiveLines = cleaned.split('\n').filter((line) => line.trim().length > 0).length
  return { file, fn, physicalLines, effectiveLines }
}

const argv = process.argv.slice(2)
const targets = []
const pairs = []
let jsonOnly = false
let outPath = ''

for (let i = 0; i < argv.length; i++) {
  const a = argv[i]
  if (a === '--target') targets.push(argv[++i])
  else if (a === '--pair') pairs.push(argv[++i])
  else if (a === '--json') jsonOnly = true
  else if (a === '--out') outPath = argv[++i]
}

if (targets.length === 0 && pairs.length === 0) {
  console.error('Usage: node scripts/pro-benchmark-loc.mjs --target <file>#<fn> [--target ...]')
  process.exit(1)
}

const items = [...targets.map((t) => ({ label: t.split('#')[1], ...measureTarget(t) }))]
const pairResults = []
if (pairs.length > 0) {
  if (pairs.length % 2 !== 0) throw new Error('--pair expects pairs (native then declarative)')
  for (let i = 0; i < pairs.length; i += 2) {
    const nativeItem = { label: pairs[i].split('=')[0], ...measureTarget(pairs[i].slice(pairs[i].indexOf('=') + 1)) }
    const declSpec = pairs[i + 1]
    const declLabel = declSpec.slice(0, declSpec.indexOf('='))
    const declItem = { label: declLabel, ...measureTarget(declSpec.slice(declSpec.indexOf('=') + 1)) }
    const reduction = nativeItem.effectiveLines > 0
      ? Number((((nativeItem.effectiveLines - declItem.effectiveLines) / nativeItem.effectiveLines) * 100).toFixed(2))
      : 0
    pairResults.push({ scenario: nativeItem.label, native: nativeItem, declarative: declItem, reductionPercent: reduction })
  }
}

const totalEffectiveLines = items.reduce((acc, it) => acc + it.effectiveLines, 0)
const report = {
  method: 'function-block non-empty non-comment lines (quote-aware comment stripper)',
  totalEffectiveLines,
  items,
  pairs: pairResults,
}

const textOut = JSON.stringify(report, null, 2)
if (outPath) fs.writeFileSync(path.resolve(repo, outPath), textOut + '\n')
if (jsonOnly) {
  process.stdout.write(textOut + '\n')
} else {
  for (const it of items) console.log(`${it.fn} (${it.file}): effective=${it.effectiveLines}, physical=${it.physicalLines}`)
  for (const p of pairResults) {
    console.log(`pair ${p.scenario}: native=${p.native.effectiveLines} -> declarative=${p.declarative.effectiveLines}, reduction=${p.reductionPercent}%`)
  }
  if (items.length) console.log(`total effective lines: ${totalEffectiveLines}`)
}
