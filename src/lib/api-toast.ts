import { toast } from 'sonner'
import { apiErrorMessage } from './api-error'

export function apiToastError(e: unknown, fallback = 'เกิดข้อผิดพลาด') {
  toast.error(apiErrorMessage(e, fallback))
}
