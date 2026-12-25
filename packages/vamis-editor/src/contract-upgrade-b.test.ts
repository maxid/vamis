// @vitest-environment happy-dom
import { vi } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'

vi.mock('@maxid-open/vamis/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
  const { createUpgradeFixtureContracts } = await import('./contract-upgrade-fixtures')
  return {
    ...actual,
    ...createUpgradeFixtureContracts('B', actual.createComponentContractQuery),
  }
})

import { createUpgradeFixtureComponent } from './contract-upgrade-fixtures'
import { registerContractUpgradeTests } from './contract-upgrade-suite'

registerRenderer({ type: 'action', alias: ['button', 'submit', 'reset'], component: createUpgradeFixtureComponent('B') })

registerContractUpgradeTests('B')
