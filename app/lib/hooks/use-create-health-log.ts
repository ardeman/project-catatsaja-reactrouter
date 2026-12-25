import { useTranslation } from 'react-i18next'

import { createHealthLog } from '~/apis/firestore/health-log'

import { useCreateItem } from './use-create-item'

export const useCreateHealthLog = () => {
  const { t } = useTranslation()
  return useCreateItem(createHealthLog, t('health.toast.created'))
}
