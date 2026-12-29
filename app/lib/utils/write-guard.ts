// A write is lost if the tab closes while it is still being prepared
// (encrypting, reading keys or months): Firestore keeps a write only once it
// is committed, and then uploads it later even after a reload. So the
// browser asks before the tab closes until every write in preparation is
// committed, not until the server confirms it, which never happens offline.
const preparing = new Set<symbol>()

const handleBeforeUnload = (event: BeforeUnloadEvent) => {
  event.preventDefault()
}

export const whilePreparingWrite = async <T>(
  prepare: () => Promise<T>,
): Promise<T> => {
  const write = Symbol('write')
  if (preparing.size === 0) addEventListener('beforeunload', handleBeforeUnload)
  preparing.add(write)
  try {
    return await prepare()
  } finally {
    preparing.delete(write)
    if (preparing.size === 0)
      removeEventListener('beforeunload', handleBeforeUnload)
  }
}

const pause = (duration: number) =>
  new Promise((resolve) => setTimeout(resolve, duration))

// Waits until no write is being prepared, for closing a frame of split view:
// the browser asks nothing before that. A save may start a moment after the
// page closes, so it must stay quiet for a while.
export const writesPrepared = async () => {
  let quiet = 0
  while (quiet < 3) {
    await pause(30)
    quiet = preparing.size === 0 ? quiet + 1 : 0
  }
}
