import { useMemo } from 'react'

import { isTaskDue } from '~/lib/utils/task-due'

import { useClock } from './use-clock'
import { useGetTasks } from './use-get-tasks'
import { useUserData } from './use-get-user'

// Unchecked task items whose due moment has come, in the lists the person
// can edit: shown on the Tasks menu and in the notifications.
export const useGetDueTasks = () => {
  const { data: tasks } = useGetTasks()
  const { data: userData } = useUserData()
  const uid = userData?.uid
  const { today, now } = useClock()

  return useMemo(() => {
    const due = (tasks ?? [])
      .filter(
        (task) =>
          task.owner === uid ||
          !!(uid && task.permissions?.write.includes(uid)),
      )
      .map((task) => ({
        id: task.id,
        title: task.title,
        items: (task.content ?? []).filter((item) =>
          isTaskDue(item, today, now),
        ),
      }))
      .filter((task) => task.items.length > 0)
    const count = due.reduce((sum, task) => sum + task.items.length, 0)
    return { count, tasks: due }
  }, [tasks, uid, today, now])
}
