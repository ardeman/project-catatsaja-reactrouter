import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { addFinanceEntries } from '~/apis/firestore/finance'
import { ToastAction } from '~/components/ui/toast'
import { TFinanceEntry, TFinanceResponse } from '~/lib/types/finance'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

// Adds copies of entries to another book, then offers to open it.
export const useCopyEntries = () => {
  const [isPending, setIsPending] = useState(false)
  const { t } = useTranslation()
  const navigate = useNavigate()

  const mutate = async (book: TFinanceResponse, entries: TFinanceEntry[]) => {
    setIsPending(true)
    try {
      await addFinanceEntries(book.id, entries)
      toast({
        description: t('finances.copyEntries.copied', {
          count: entries.length,
          book: book.title || t('finances.untitled'),
          interpolation: { escapeValue: false },
        }),
        action: (
          <ToastAction
            altText={t('finances.copyEntries.open')}
            onClick={() => navigate(`/finances/${book.id}`)}
          >
            {t('finances.copyEntries.open')}
          </ToastAction>
        ),
      })
      return true
    } catch (error: unknown) {
      toast({ variant: 'destructive', description: getErrorMessage(error) })
      return false
    } finally {
      setIsPending(false)
    }
  }

  return { mutate, isPending }
}
