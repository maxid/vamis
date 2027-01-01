// @vitest-environment node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { writeDistLicenses } from '../scripts/write-dist-licenses.mjs'

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vamis-dist-licenses-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('SDK dist license bundling', () => {
  it('writes full LICENSE, NOTICE, THIRD_PARTY_LICENSES and Font Awesome font license', () => {
    const dir = makeTempDir()
    const written = writeDistLicenses(dir)

    expect(written).toContain('LICENSE')
    expect(written).toContain('NOTICE')
    expect(written).toContain('THIRD_PARTY_LICENSES.txt')

    const license = fs.readFileSync(path.join(dir, 'LICENSE'), 'utf8')
    expect(license).toContain('1. Definitions.')
    expect(license).toContain('9. Accepting Warranty or Additional Liability.')
    expect(license).toContain('END OF TERMS AND CONDITIONS')
    expect(license).not.toContain('This product includes conceptual design derived')

    const notice = fs.readFileSync(path.join(dir, 'NOTICE'), 'utf8')
    expect(notice).toContain('Copyright 2023 Baidu')
    expect(notice).toContain('百度智能云爱速搭')
    expect(notice).toContain('iconfont.woff')

    const thirdParty = fs.readFileSync(path.join(dir, 'THIRD_PARTY_LICENSES.txt'), 'utf8')
    expect(thirdParty).toContain('百度智能云爱速搭')
    expect(thirdParty).toContain('Permission is hereby granted, free of charge')
    expect(thirdParty).toContain('SIL OPEN FONT LICENSE')
    expect(thirdParty).toContain('Font Awesome')

    if (written.includes(path.join('assets', 'FONTAWESOME-LICENSE.txt'))) {
      const fa = fs.readFileSync(path.join(dir, 'assets', 'FONTAWESOME-LICENSE.txt'), 'utf8')
      expect(fa).toContain('SIL OPEN FONT LICENSE')
    }
  })
})
