import { toast } from 'vue-sonner'

interface ErrorBody {
  statusMessage?: string
  message?: string
  /** A refused request body arrives as the serialized zod error. */
  data?: { name?: string, message?: string }
}

/** What exactly was wrong with the input, when the server refused it: the first problem zod found. */
function validationMessage(body: ErrorBody | undefined): string | undefined {
  if (body?.data?.name !== 'ZodError' || !body.data.message) return undefined
  try {
    return JSON.parse(body.data.message)[0]?.message
  }
  catch {
    return undefined
  }
}

/** The message of a failed `$fetch` (the server's statusMessage) or of any other error. */
export function errorMessage(e: unknown): string {
  const err = e as { data?: ErrorBody, statusMessage?: string, message?: string }
  return validationMessage(err?.data) || err?.data?.statusMessage || err?.data?.message || err?.statusMessage || err?.message || 'Something went wrong'
}

export function toastError(e: unknown) {
  toast.error(errorMessage(e))
}
