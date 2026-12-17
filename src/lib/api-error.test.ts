import { describe, expect, it } from 'vitest'
import { apiErrorMessage, signInFailure } from './api-error'

const refused = (status: number, data?: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } })

describe('apiErrorMessage', () => {
  it('shows the reason the Gold API gives', () => {
    expect(apiErrorMessage(refused(400, { success: false, error: 'insufficient points' }), 'x')).toBe('insufficient points')
  })
  it('shows the reason UM gives', () => {
    expect(apiErrorMessage(refused(400, { code: 'UM-400-001', message: 'username taken' }), 'x')).toBe('username taken')
  })
  it('uses the fallback when the answer has no reason', () => {
    expect(apiErrorMessage(refused(502, '<html>'), 'บันทึกไม่สำเร็จ')).toBe('บันทึกไม่สำเร็จ')
  })
  it('says the server could not be reached when there was no answer', () => {
    const offline = Object.assign(new Error('Network Error'), { isAxiosError: true, request: {} })
    expect(apiErrorMessage(offline, 'x')).toContain('เชื่อมต่อ')
  })
})

describe('signInFailure', () => {
  it('tells a wrong password, too many attempts and an outage apart', () => {
    const texts = [
      signInFailure(refused(401, { code: 'UM-401-004', message: 'wrong username or password' })),
      signInFailure(refused(429)),
      signInFailure(refused(503)),
    ]
    expect(new Set(texts).size).toBe(3)
    expect(texts[0]).toContain('รหัสผ่าน')
  })
  it('treats no answer as an outage, not a wrong password', () => {
    const offline = Object.assign(new Error('Network Error'), { isAxiosError: true })
    expect(signInFailure(offline)).toBe(signInFailure(refused(503)))
  })
})
