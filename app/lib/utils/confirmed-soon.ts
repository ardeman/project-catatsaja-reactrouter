// How long a save waits for the server before the app goes on without it.
const PATIENCE = 3000

// Whether the server confirmed a write in time. A write Firestore has
// accepted is safe in this browser and uploads by itself, but offline the
// server's answer never comes, so nothing should wait for it for long.
// Rejects when the server refuses the write in time.
export const confirmedSoon = async (
  committed: Promise<unknown>,
  { isOnline = navigator.onLine, patience = PATIENCE } = {},
) => {
  const confirmed = async () => {
    await committed
    return true
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), isOnline ? patience : 0)
  })
  try {
    return await Promise.race([confirmed(), late])
  } finally {
    clearTimeout(timer)
  }
}
