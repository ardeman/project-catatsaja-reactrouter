import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { restoreTask, trashTask } from '~/apis/firestore/task'
import { ToastAction } from '~/components/ui/toast'
import { TTaskResponse } from '~/lib/types/task'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

export const useDeleteTask = () => {
  const [isPending, setIsPending] = useState(false)
  const { t } = useTranslation()

  const mutate = async (task: TTaskResponse) => {
    setIsPending(true)
    try {
      await trashTask(task)
      toast({
        description: t('tasks.toast.deleted'),
        action: (
          <ToastAction
            altText={t('form.undo')}
            onClick={() => void restoreTask(task)}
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
