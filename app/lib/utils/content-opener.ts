import { decryptJson, TEncrypted, unwrapContentKey } from './crypto'

// Opens encrypted items (their sealed key, then their content) in a
// background worker, so a long list doesn't freeze the page. Without a worker
// (an old browser, its file missing) the page does the same work itself.

type TOpened = { contentKey: CryptoKey; plain: Record<string, unknown> }

export type TOpenRequest = {
  id: number
  wrapped: string
  encrypted: TEncrypted
}

export type TOpenResult = { id: number; opened?: TOpened }

type TOpener = {
  privateKey: CryptoKey
  // None once it failed: the page opens the items.
  worker?: Worker
  waiting: Map<number, (opened?: TOpened) => void>
  // Being opened now, by blob and sealed key: several lists on a page read
  // the same items at once.
  opening: Map<string, Promise<TOpened>>
}

const session: { opener?: TOpener; lastId: number } = { lastId: 0 }

// Ends the worker, and with it its copy of the private key.
export const stopOpener = () => {
  const { opener } = session
  if (!opener) return
  session.opener = undefined
  opener.worker?.terminate()
  for (const finish of opener.waiting.values()) finish()
}

// Called when the device is unlocked, so the worker is ready by the time a
// list arrives.
export const startOpener = (privateKey: CryptoKey) => {
  if (session.opener?.privateKey === privateKey) return session.opener
  stopOpener()
  const started: TOpener = {
    privateKey,
    waiting: new Map(),
    opening: new Map(),
  }
  session.opener = started
  try {
    const worker = new Worker(
      new URL('content-opener.worker.ts', import.meta.url),
      { type: 'module' },
    )
    worker.addEventListener('message', (event: MessageEvent<TOpenResult>) => {
      started.waiting.get(event.data.id)?.(event.data.opened)
      started.waiting.delete(event.data.id)
    })
    const giveUp = () => {
      started.worker = undefined
      worker.terminate()
      for (const finish of started.waiting.values()) finish()
      started.waiting.clear()
    }
    worker.addEventListener('error', giveUp)
    worker.addEventListener('messageerror', giveUp)
    worker.postMessage({ privateKey })
    started.worker = worker
  } catch {
    // No worker here.
  }
  return started
}

const openInWorker = (
  { worker, waiting }: TOpener,
  wrapped: string,
  encrypted: TEncrypted,
) =>
  new Promise<TOpened | undefined>((resolve) => {
    if (!worker) {
      resolve(undefined)
      return
    }
    const id = ++session.lastId
    waiting.set(id, resolve)
    worker.postMessage({ id, wrapped, encrypted } satisfies TOpenRequest)
  })

export const openContent = (
  wrapped: string,
  encrypted: TEncrypted,
  privateKey: CryptoKey,
): Promise<TOpened> => {
  const current = startOpener(privateKey)
  const key = `${encrypted.iv} ${wrapped}`
  const underway = current.opening.get(key)
  if (underway) return underway
  const open = async () => {
    try {
      const opened = await openInWorker(current, wrapped, encrypted)
      if (opened) return opened
      if (session.opener !== current) throw new Error('encryption/locked')
      const contentKey = await unwrapContentKey(wrapped, privateKey)
      return {
        contentKey,
        plain: await decryptJson<TOpened['plain']>(encrypted, contentKey),
      }
    } finally {
      current.opening.delete(key)
    }
  }
  const opening = open()
  current.opening.set(key, opening)
  return opening
}
