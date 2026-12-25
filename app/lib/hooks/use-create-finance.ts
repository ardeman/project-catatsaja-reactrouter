import { useTranslation } from 'react-i18next'

import { createFinance } from '~/apis/firestore/finance'

import { useCreateItem } from './use-create-item'

export const useCreateFinance = () => {
  const { t } = useTranslation()
  return useCreateItem(createFinance, t('finances.toast.created'))
}
