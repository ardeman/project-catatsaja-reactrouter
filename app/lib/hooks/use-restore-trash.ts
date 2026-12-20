import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { restoreFinance } from '~/apis/firestore/finance'
import { restoreHealthLog } from '~/apis/firestore/health-log'
import { restoreNote } from '~/apis/firestore/note'
import { restoreTask } from '~/apis/firestore/task'
import { TTrashItem } from '~/lib/types/trash'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

const restore = (item: TTrashItem) =>
  item.collection === 'notes'
    ? restoreNote(item)
    : item.collection === 'tasks'
      ? restoreTask(item)
      : item.collection === 'finances'
        ? restoreFinance(item)
        : restoreHealthLog(item)

export const useRestoreTrash = () => {
  const [isPending, setIsPending] = useState(false)
  const { t } = useTranslation()

  const mutate = async (item: TTrashItem) => {
    setIsPending(true)
    try {
      await restore(item)
      toast({ description: t('trash.toast.restored') })
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        description: getErrorMessage(error),
      })
    } finally {
      setIsPending(false)
    }
  }

  return { mutate, isPending }
}
