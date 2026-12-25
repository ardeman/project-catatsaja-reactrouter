import { useTranslation } from 'react-i18next'

import { createNote } from '~/apis/firestore/note'

import { useCreateItem } from './use-create-item'

export const useCreateNote = () => {
  const { t } = useTranslation()
  return useCreateItem(createNote, t('notes.toast.created'))
}
