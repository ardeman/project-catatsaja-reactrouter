import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { auth } from '~/lib/configs/firebase'
import { buildExport, downloadExport } from '~/lib/utils/export-data'
import { getErrorMessage } from '~/lib/utils/firebase-error'

import { toast } from './use-toast'

export const useExportData = () => {
  const [isPending, setIsPending] = useState(false)
  const { t } = useTranslation()

  const mutate = async () => {
    const uid = auth?.currentUser?.uid
    if (!uid) return
    setIsPending(true)
    try {
      downloadExport(await buildExport(uid))
      toast({ description: t('settings.export.done') })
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
