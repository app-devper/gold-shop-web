'use client'

import { SWRConfig } from 'swr'
import { toast } from 'sonner'
import { apiErrorMessage, statusOf } from '@/lib/api-error'

const config = {
  // Data lives as long as this signed-in layout: the next user, perhaps of
  // another Client, never sees what the last one loaded.
  provider: () => new Map(),
  // Without this a failed load looks like an empty list. One toast for all
  // loads, so an outage does not fill the screen; a 401 has its own message.
  onError: (error: unknown) => {
    // 404 means there is nothing yet, e.g. no gold price set by a new shop.
    if (statusOf(error) === 401 || statusOf(error) === 404) return
    toast.error(`โหลดข้อมูลไม่สำเร็จ: ${apiErrorMessage(error, 'กรุณาลองใหม่')}`, { id: 'load-error' })
  },
}

export function SessionData({ children }: { children: React.ReactNode }) {
  return <SWRConfig value={config}>{children}</SWRConfig>
}
