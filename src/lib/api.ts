import axios from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'
import { toast } from 'sonner'
import { useAuthStore } from '../store/auth'

/** um-api answers 401 with this code for a wrong password too; the session is still good. */
const UM_WRONG_CREDENTIALS = 'UM-401-004'

/** Adds the stored token, unless the caller named one (sign-in does, before the session is stored). */
function withToken(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  const token = useAuthStore.getState().accessToken
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
}

/**
 * Ends the session when an API refuses its token; AuthGuard then shows the
 * sign-in page. A late answer to an earlier token leaves the current one alone.
 */
function endRefusedSession(error: unknown): Promise<never> {
  if (axios.isAxiosError(error) && error.response?.status === 401) {
    const { accessToken, logout } = useAuthStore.getState()
    const refusedCurrent = !!accessToken && error.config?.headers?.Authorization === `Bearer ${accessToken}`
    const code = (error.response.data as { code?: string } | undefined)?.code
    if (refusedCurrent && code !== UM_WRONG_CREDENTIALS) {
      logout()
      toast.error('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่')
    }
  }
  return Promise.reject(error)
}

// Base instance for UM API
export const umApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_UM_API_URL,
})

umApi.interceptors.request.use(withToken)
umApi.interceptors.response.use(undefined, endRefusedSession)

// Dynamic Gold Shop API instance
export const goldApi = axios.create()

// Interceptor to add auth token and dynamic baseURL
goldApi.interceptors.request.use((config) => {
  const { host } = useAuthStore.getState()

  if (!host) {
    throw new Error('No host configured. Please login again.')
  }

  config.baseURL = host
  return withToken(config)
})

// Interceptor to unwrap { success, data } envelope
goldApi.interceptors.response.use((response) => {
  if (response.data && typeof response.data === 'object' && 'success' in response.data && 'data' in response.data) {
    response.data = response.data.data
  }
  return response
}, endRefusedSession)
