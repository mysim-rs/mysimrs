import { describe, expect, it } from 'bun:test'

import { DEFAULT_CENTER_TABS } from '#/components/screens/byok/data/tabs.data'

describe('BYOK Screen Initial State Verification', () => {
  it('opens only the List Pasien tab in the center area initially', () => {
    expect(DEFAULT_CENTER_TABS.length).toBe(1)
    expect(DEFAULT_CENTER_TABS[0].id).toBe('notebook')
    expect(DEFAULT_CENTER_TABS[0].title).toBe('List Pasien Poli')
    expect(DEFAULT_CENTER_TABS[0].unclosable).toBe(true)
  })

  it('contains no demo/research files open by default', () => {
    const tabIds = DEFAULT_CENTER_TABS.map((t) => t.id)
    expect(tabIds).not.toContain('compute')
    expect(tabIds).not.toContain('perbandingan')
    expect(tabIds).not.toContain('rumusan')
    expect(tabIds).not.toContain('urgensi')
    expect(tabIds).not.toContain('s41598')
  })

  it('ensures the left file explorer starts completely empty', () => {
    // Left file explorer computes opened files excluding the unclosable 'notebook' patient tab
    const initialExplorerFiles = DEFAULT_CENTER_TABS.filter((t) => t.id !== 'notebook')
    expect(initialExplorerFiles.length).toBe(0)
  })
})
