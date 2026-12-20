import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { restoreNote, trashNote } from '~/apis/firestore/note'
import { ToastAction } from '~/components/ui/toast'
import { TNoteResponse } from '~/lib/types/note'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

export const useDeleteNote = () => {
  const [isPending, setIsPending] = useState(false)
  const { t } = useTranslation()

  const mutate = async (note: TNoteResponse) => {
    setIsPending(true)
    try {
      await trashNote(note)
      toast({
        description: t('notes.toast.deleted'),
        action: (
          <ToastAction
            altText={t('form.undo')}
            onClick={() => void restoreNote(note)}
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
