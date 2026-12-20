import { subscribeTrash } from '~/apis/firestore/shared-document'
import { TTrashItem } from '~/lib/types/trash'

import { useLiveData } from './use-live-data'

const EMPTY: TTrashItem[] = []

export const useGetTrash = () => useLiveData(subscribeTrash, EMPTY)
