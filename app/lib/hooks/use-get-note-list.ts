import { subscribeToNoteList } from '~/apis/firestore/note'
import { TNoteResponse } from '~/lib/types/note'

import { useLiveData } from './use-live-data'

const EMPTY: { notes: TNoteResponse[]; isComplete: boolean } = {
  notes: [],
  isComplete: true,
}

// The notes for their list page: the ones at the top arrive first
// (`isComplete` is false until the rest have too). Anything that needs every
// note uses `useGetNotes`.
export const useGetNoteList = () => {
  const { data, isLoading } = useLiveData(subscribeToNoteList, EMPTY)
  return { data: data?.notes, isComplete: !!data?.isComplete, isLoading }
}
