import { describe, expect, it } from 'bun:test'

import { DEFAULT_CENTER_TABS } from '#/components/screens/byok/data/tabs.data'
import { INITIAL_CHATS } from '#/components/screens/byok/data/chats.data'
import { INITIAL_NOTIFICATIONS } from '#/components/screens/byok/data/notifications.data'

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
    const initialExplorerFiles = DEFAULT_CENTER_TABS.filter((t) => t.id !== 'notebook')
    expect(initialExplorerFiles.length).toBe(0)
  })

  it('ensures the initial chat starts with an empty message list for a new session', () => {
    expect(INITIAL_CHATS.length).toBeGreaterThanOrEqual(1)
    expect(INITIAL_CHATS[0].messages).toHaveLength(0)
    expect(INITIAL_CHATS[0].badge).toBe(0)
  })

  it('ensures notifications start empty by default while dynamic alerts connect live', () => {
    expect(INITIAL_NOTIFICATIONS).toHaveLength(0)
  })
})
