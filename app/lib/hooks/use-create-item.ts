import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { confirmedSoon } from '~/lib/utils/confirmed-soon'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

type TCreated = { reference: { id: string }; committed: Promise<void> }

const showError = (error: unknown) => {
  toast({ variant: 'destructive', description: getErrorMessage(error) })
}

const showRefusal = async (committed: Promise<void>) => {
  try {
    await committed
  } catch (error: unknown) {
    showError(error)
  }
}

// Creating an item of any kind: what the hooks for each one share. Without
// a connection the item is already safe in this browser, so the page goes
// on and says it uploads later, instead of waiting for the server.
export const useCreateItem = <TData>(
  create: (data: TData) => Promise<TCreated>,
  createdMessage: string,
) => {
  const [isPending, setIsPending] = useState(false)
  const [isError, setIsError] = useState(false)
  const { t } = useTranslation()

  const mutate = async (data: TData, message = createdMessage) => {
    setIsPending(true)
    setIsError(false)
    try {
      const { reference, committed } = await create(data)
      const isConfirmed = await confirmedSoon(committed)
      toast({ description: isConfirmed ? message : t('form.savedOffline') })
      // Refused after all once back online: the item goes away, so say why.
      if (!isConfirmed) void showRefusal(committed)
      return reference
    } catch (error: unknown) {
      setIsError(true)
      showError(error)
    } finally {
      setIsPending(false)
    }
  }

  return { mutate, isPending, isError }
}
