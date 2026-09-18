import { configureStore } from '@reduxjs/toolkit'
import type { Middleware } from '@reduxjs/toolkit'

import { logger } from '#/lib/logger'

import { appReducer } from './app-slice'

const observabilityMiddleware: Middleware = (store) => (next) => (action) => {
  const type =
    typeof action === 'object' && action !== null && 'type' in action
      ? String(action.type)
      : 'unknown'

  logger.debug('redux.action', { type })
  const result = next(action)
  logger.info('redux.state.changed', { type, state: store.getState() })
  return result
}

export function createAppStore() {
  return configureStore({
    reducer: {
      app: appReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(observabilityMiddleware),
  })
}

export type AppStore = ReturnType<typeof createAppStore>
export type RootState = ReturnType<AppStore['getState']>
export type AppDispatch = AppStore['dispatch']
