import { toast } from 'vue-sonner'

export function errorMessage(e: unknown): string {
  const err = e as { data?: { statusMessage?: string, message?: string }, statusMessage?: string, message?: string }
  return err?.data?.statusMessage || err?.data?.message || err?.statusMessage || err?.message || 'Something went wrong'
}

export function toastError(e: unknown) {
  toast.error(errorMessage(e))
}
