import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { restoreFinance, trashFinance } from '~/apis/firestore/finance'
import { ToastAction } from '~/components/ui/toast'
import { TFinanceResponse } from '~/lib/types/finance'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

export const useDeleteFinance = () => {
  const [isPending, setIsPending] = useState(false)
  const { t } = useTranslation()

  const mutate = async (finance: TFinanceResponse) => {
    setIsPending(true)
    try {
      await trashFinance(finance)
      toast({
        description: t('finances.toast.deleted'),
        action: (
          <ToastAction
            altText={t('form.undo')}
            onClick={() => void restoreFinance(finance)}
          >
            {t('form.undo')}
          </ToastAction>
        ),
      })
    } catch (error: unknown) {
      const message = getErrorMessage(error)
      toast({
        variant: 'destructive',
        description: message,
      })
    } finally {
      setIsPending(false)
    }
  }

  return { mutate, isPending }
}
