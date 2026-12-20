import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { deleteFinance, withEntries } from '~/apis/firestore/finance'
import { deleteHealthLog } from '~/apis/firestore/health-log'
import { deleteNote } from '~/apis/firestore/note'
import { deleteTask } from '~/apis/firestore/task'
import { TFinanceResponse } from '~/lib/types/finance'
import { THealthLogResponse } from '~/lib/types/health'
import { TNoteResponse } from '~/lib/types/note'
import { TTaskResponse } from '~/lib/types/task'
import { TTrashItem } from '~/lib/types/trash'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

const remove = async (item: TTrashItem) => {
  if (item.collection === 'notes')
    return deleteNote({ id: item.id } as TNoteResponse)
  if (item.collection === 'tasks')
    return deleteTask({ id: item.id } as TTaskResponse)
  if (item.collection === 'finances') {
    const finance = await withEntries({ id: item.id } as TFinanceResponse)
    return deleteFinance(finance)
  }
  return deleteHealthLog({ id: item.id } as THealthLogResponse)
}

export const useDeleteTrash = () => {
  const [isPending, setIsPending] = useState(false)
  const { t } = useTranslation()

  const mutate = useCallback(
    async (item: TTrashItem, isSilent = false) => {
      setIsPending(true)
      try {
        await remove(item)
        if (!isSilent) toast({ description: t('trash.toast.removed') })
      } catch (error: unknown) {
        if (!isSilent)
          toast({
            variant: 'destructive',
            description: getErrorMessage(error),
          })
      } finally {
        setIsPending(false)
      }
    },
    [t],
  )

  return { mutate, isPending }
}
