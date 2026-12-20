import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { restoreHealthLog, trashHealthLog } from '~/apis/firestore/health-log'
import { ToastAction } from '~/components/ui/toast'
import { THealthLogResponse } from '~/lib/types/health'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

export const useDeleteHealthLog = () => {
  const [isPending, setIsPending] = useState(false)
  const { t } = useTranslation()

  const mutate = async (healthLog: THealthLogResponse) => {
    setIsPending(true)
    try {
      await trashHealthLog(healthLog)
      toast({
        description: t('health.toast.deleted'),
        action: (
          <ToastAction
            altText={t('form.undo')}
            onClick={() => void restoreHealthLog(healthLog)}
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
