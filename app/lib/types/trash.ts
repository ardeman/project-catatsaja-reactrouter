import { TTime } from './common'

// A note, task list, book or health log the owner moved to the trash.
export type TTrashItem = {
  collection: 'notes' | 'tasks' | 'finances' | 'healthLogs'
  id: string
  title: string
  deletedAt: TTime
}
