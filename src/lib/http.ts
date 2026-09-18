import axios from 'axios'

import { logger } from './logger'

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 1000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

http.interceptors.request.use(
  (config) => {
    logger.debug('http.request', {
      method: config.method?.toUpperCase(),
      url: config.url,
    })
    return config
  },
  (error: unknown) => {
    logger.error('http.request.error', { error: String(error) })
    return Promise.reject(error)
  },
)

http.interceptors.response.use(
  (response) => {
    logger.success('http.response', {
      method: response.config.method?.toUpperCase(),
      status: response.status,
      url: response.config.url,
    })
    return response
  },
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      logger.error('http.response.error', {
        message: error.message,
        status: error.response?.status,
        url: error.config?.url,
      })
    } else {
      logger.error('http.response.error', { error: String(error) })
    }
    return Promise.reject(error)
  },
)
