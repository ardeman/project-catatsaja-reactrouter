import type { TOpenRequest, TOpenResult } from './content-opener'
import { decryptJson, unwrapContentKey } from './crypto'

// The background half of `content-opener.ts`: opens items' keys and content
// with the private key it was handed first.

const session: { privateKey?: CryptoKey } = {}

addEventListener(
  'message',
  (event: MessageEvent<TOpenRequest | { privateKey: CryptoKey }>) => {
    const request = event.data
    if ('privateKey' in request) {
      session.privateKey = request.privateKey
      return
    }
    const open = async (): Promise<TOpenResult> => {
      const { privateKey } = session
      if (!privateKey) return { id: request.id }
      try {
        const contentKey = await unwrapContentKey(request.wrapped, privateKey)
        const plain = await decryptJson<Record<string, unknown>>(
          request.encrypted,
          contentKey,
        )
        return { id: request.id, opened: { contentKey, plain } }
      } catch {
        // Not readable here: the page tries it itself.
        return { id: request.id }
      }
    }
    void (async () => postMessage(await open()))()
  },
)
