// What the log keeps of a push: how many devices it was for, how many
// Cloud Messaging accepted, and the error codes of the rest. Never a token,
// a person, an item or an error's message, which can name one.
// No imports, so the tests run it in plain Node.

type TResult = { success: boolean; error?: { code?: unknown } }

export const pushResult = (kind: string, results: TResult[]) => {
  const errors: Record<string, number> = {}
  for (const { success, error } of results) {
    if (success) continue
    const code =
      typeof error?.code === 'string' &&
      /^[a-z]{1,20}\/[a-z-]{1,60}$/.test(error.code)
        ? error.code
        : 'unknown'
    errors[code] = (errors[code] ?? 0) + 1
  }
  const sent = results.filter(({ success }) => success).length
  return {
    kind,
    devices: results.length,
    sent,
    failed: results.length - sent,
    errors,
  }
}
