import { useTranslation } from 'react-i18next'

import { createTask } from '~/apis/firestore/task'

import { useCreateItem } from './use-create-item'

export const useCreateTask = () => {
  const { t } = useTranslation()
  return useCreateItem(createTask, t('tasks.toast.created'))
}
