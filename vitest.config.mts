import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    env: { NEXT_PUBLIC_UM_API_URL: 'https://um-api.invalid', TZ: 'Asia/Bangkok' },
  },
})
