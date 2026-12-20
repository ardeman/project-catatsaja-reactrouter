import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { syncPushSchedule, TPushReminder } from '~/apis/firestore/push-schedule'
import { TTaskResponse } from '~/lib/types/task'
import { dueAt, isDueDate } from '~/lib/utils/task-due'

import { useGetTasks } from './use-get-tasks'
import { useUserData } from './use-get-user'

const languages = ['en', 'id'] as const

// Keeps the push notifications of the task lists the person can edit in
// step with their due dates (`push-schedule.ts`): on start and after each
// change, once things settle. Lists this device can't read are left alone.
export const useSyncTaskPush = () => {
  const { i18n } = useTranslation()
  const { data: tasks } = useGetTasks()
  const { data: userData } = useUserData()
  const uid = userData?.uid

  useEffect(() => {
    if (!uid || !tasks || tasks.length === 0) return
    const remindersOf = (task: TTaskResponse): TPushReminder[] => {
      const now = Date.now()
      const texts = (item: string) =>
        Object.fromEntries(
          languages.map((lng) => [
            lng,
            i18n.t('settings.push.sealed.task', {
              name: task.title || i18n.t('tasks.untitled', { lng }),
              item,
              lng,
              interpolation: { escapeValue: false },
            }),
          ]),
        ) as TPushReminder['text']
      return (task.content ?? [])
        .filter(
          (item) =>
            !item.checked && !!item.id && isDueDate(item.due) && !!item.item,
        )
        .map((item) => {
          const at = dueAt(item)
          return {
            id: item.id as string,
            kind: 'task' as const,
            times: at && at > now ? [at] : [],
            text: texts(item.item),
          }
        })
    }
    const timer = setTimeout(() => {
      const sync = async () => {
        for (const task of tasks) {
          if (task.owner !== uid && !task.permissions?.write.includes(uid))
            continue
          try {
            await syncPushSchedule('tasks', task, remindersOf(task))
          } catch {
            // Offline or refused: tried again on the next change or start.
          }
        }
      }
      void sync()
    }, 3000)
    return () => clearTimeout(timer)
  }, [tasks, uid, i18n])
}
