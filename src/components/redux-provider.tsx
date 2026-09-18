import { useRef } from 'react'
import type { ReactNode } from 'react'
import { Provider } from 'react-redux'

import { createAppStore } from '#/store/store'
import type { AppStore } from '#/store/store'

export function ReduxProvider({ children }: { children: ReactNode }) {
  const storeRef = useRef<AppStore | null>(null)

  if (storeRef.current === null) {
    storeRef.current = createAppStore()
  }

  return <Provider store={storeRef.current}>{children}</Provider>
}
