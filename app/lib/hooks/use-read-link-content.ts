import { useState } from 'react'

import { readLinkContent } from '~/apis/ai/link-content'
import { TDictationKind, TLinkContent } from '~/lib/types/ai'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

export const useReadLinkContent = () => {
  const [isPending, setIsPending] = useState(false)

  const mutate = async (
    link: string,
    kind?: TDictationKind,
  ): Promise<TLinkContent | undefined> => {
    setIsPending(true)
    try {
      return await readLinkContent(link, kind)
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
      return undefined
    } finally {
      setIsPending(false)
    }
  }

  return { mutate, isPending }
}
