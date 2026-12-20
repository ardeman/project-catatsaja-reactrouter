import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { syncPushSchedule, TPushReminder } from '~/apis/firestore/push-schedule'
import { TFinanceResponse } from '~/lib/types/finance'
import { billPushAt } from '~/lib/utils/recurring'

import { useGetFinances } from './use-get-finances'
import { useUserData } from './use-get-user'

const languages = ['en', 'id'] as const

// Keeps the push notifications of the books the person can edit in step
// with their recurring entries (`push-schedule.ts`): on start and after
// each change, once things settle. Books this device can't read are left
// alone. Only people who can write the book get the notification.
export const useSyncBillPush = () => {
  const { i18n } = useTranslation()
  const { data: finances } = useGetFinances()
  const { data: userData } = useUserData()
  const uid = userData?.uid

  useEffect(() => {
    if (!uid || !finances || finances.length === 0) return
    const remindersOf = (finance: TFinanceResponse): TPushReminder[] => {
      const now = Date.now()
      const texts = (item: string) =>
        Object.fromEntries(
          languages.map((lng) => [
            lng,
            i18n.t('settings.push.sealed.bill', {
              name: finance.title || i18n.t('finances.untitled', { lng }),
              item,
              lng,
              interpolation: { escapeValue: false },
            }),
          ]),
        ) as TPushReminder['text']
      return (finance.recurring ?? []).map((item) => {
        const at = billPushAt(item, now)
        const name =
          item.description ||
          i18n.t(`finances.form.category.${item.category}.label`)
        return {
          id: item.id,
          kind: 'bill' as const,
          times: at ? [at] : [],
          writersOnly: true,
          text: texts(name),
        }
      })
    }
    const timer = setTimeout(() => {
      const sync = async () => {
        for (const finance of finances) {
          if (
            finance.owner !== uid &&
            !finance.permissions?.write.includes(uid)
          )
            continue
          try {
            await syncPushSchedule('finances', finance, remindersOf(finance))
          } catch {
            // Offline or refused: tried again on the next change or start.
          }
        }
      }
      void sync()
    }, 3000)
    return () => clearTimeout(timer)
  }, [finances, uid, i18n])
}
