import { TFunction } from 'i18next'
import { z } from 'zod'
export const taskSchema = (t: TFunction) => {
  const taskItem = z.object({
    checked: z.boolean(),
    item: z.string().min(1, {
      error: t('zod:errors.invalid_type_received_null'),
    }),
    // A subtask of the item before it (`~/lib/utils/task-items`).
    level: z.literal(1).optional(),
    // Stable id for a due reminder (`tasks/{id}/pushSchedule/{itemId}`).
    id: z.string().min(1).optional(),
    // YYYY-MM-DD, and HH:MM (09:00 when a date is set with no time).
    due: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .or(z.literal('')),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional()
      .or(z.literal('')),
  })
  return z.object({
    title: z.string(),
    item: z.string(),
    content: z.array(taskItem),
  })
}

// What Gemini returns for a task list helper (`app/apis/ai/task.ts`): the
// title (empty unless translating) and the items. Checked before use.
export const taskHelperSchema = z.object({
  title: z.string(),
  items: z.array(z.string()),
})
