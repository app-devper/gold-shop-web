import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// zustand's persist reads localStorage when the store module loads.
vi.hoisted(() => {
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  })
})

import { goldApi, umApi } from './api'
import { startGoldSession } from './sign-in'
import { useAuthStore } from '@/store/auth'

type Reply = { status: number; data?: unknown }
const seen: { url: string; auth: string }[] = []

function answer(replies: Record<string, Reply>): AxiosAdapter {
  return async (config: InternalAxiosRequestConfig) => {
    seen.push({ url: config.url ?? '', auth: String(config.headers.Authorization ?? '') })
    const reply = replies[config.url ?? ''] ?? { status: 500 }
    const response = { ...reply, data: reply.data, statusText: '', headers: {}, config }
    if (reply.status >= 400) throw new AxiosError('refused', undefined, config, {}, response)
    return response
  }
}

const um: Record<string, Reply> = {
  '/auth/system': { status: 200, data: { systemCode: 'GOLD', host: 'https://gold.invalid', clientId: 'c1' } },
  '/user/info': { status: 200, data: { username: 'nok', role: 'USER' } },
}
const ME = '/api/gold/v1/employees/me'

beforeEach(() => {
  seen.length = 0
  useAuthStore.getState().logout()
  umApi.defaults.adapter = answer(um)
})

describe('startGoldSession', () => {
  it('keeps the branch the API names', async () => {
    goldApi.defaults.adapter = answer({ [ME]: { status: 200, data: { success: true, data: { branchId: 'b1', branchName: 'สีลม' } } } })
    await startGoldSession('new')
    expect(useAuthStore.getState()).toMatchObject({ accessToken: 'new', branchId: 'b1', branchName: 'สีลม', username: 'nok' })
  })

  it('signs in a user who is not an employee, with no branch', async () => {
    goldApi.defaults.adapter = answer({ [ME]: { status: 404, data: { success: false, error: 'not found' } } })
    await startGoldSession('new')
    expect(useAuthStore.getState()).toMatchObject({ accessToken: 'new', branchId: '' })
  })

  it('fails, leaving no session, when the Gold API is down', async () => {
    goldApi.defaults.adapter = answer({ [ME]: { status: 503 } })
    await expect(startGoldSession('new')).rejects.toThrow()
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('uses the new token even when an old one is still stored', async () => {
    useAuthStore.getState().setAuth('old', 'https://gold.invalid', 'USER', 'c1')
    goldApi.defaults.adapter = answer({ [ME]: { status: 404 } })
    await startGoldSession('new')
    expect(seen.map(s => s.auth)).toEqual(['Bearer new', 'Bearer new', 'Bearer new'])
  })
})

describe('a refused session', () => {
  const signIn = (token: string) => useAuthStore.getState().setAuth(token, 'https://gold.invalid', 'USER', 'c1')

  it('ends when the Gold API answers 401', async () => {
    signIn('t1')
    goldApi.defaults.adapter = answer({ '/x': { status: 401 } })
    await expect(goldApi.get('/x')).rejects.toThrow()
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('stays when the API is only unavailable', async () => {
    signIn('t1')
    goldApi.defaults.adapter = answer({ '/x': { status: 503 } })
    await expect(goldApi.get('/x')).rejects.toThrow()
    expect(useAuthStore.getState().accessToken).toBe('t1')
  })

  it('stays when the 401 answers a wrong password', async () => {
    signIn('t1')
    umApi.defaults.adapter = answer({ '/x': { status: 401, data: { code: 'UM-401-004', message: 'wrong' } } })
    await expect(umApi.get('/x')).rejects.toThrow()
    expect(useAuthStore.getState().accessToken).toBe('t1')
  })

  it('does not end a newer session when a late 401 arrives for the old one', async () => {
    signIn('t1')
    goldApi.defaults.adapter = async config => {
      signIn('t2')
      return answer({ '/x': { status: 401 } })(config)
    }
    await expect(goldApi.get('/x')).rejects.toThrow()
    expect(useAuthStore.getState().accessToken).toBe('t2')
  })
})
