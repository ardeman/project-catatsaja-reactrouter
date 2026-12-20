import { readCurrencies } from '~/apis/firestore/currency'
import { withEntries } from '~/apis/firestore/finance'
import { readReadable } from '~/apis/firestore/shared-document'
import { TFinanceResponse } from '~/lib/types/finance'

// Fields the app adds when reading, or that only the encryption layer uses.
const hidden = new Set([
  'isPinned',
  'isArchived',
  'isEncrypted',
  'encrypted',
  'keys',
])

const plain = (item: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(item).filter(([key]) => !hidden.has(key)))

// A backup of everything the person can read, decrypted on this device.
export const buildExport = async (uid: string) => {
  const [notes, tasks, finances, healthLogs, currencies] = await Promise.all([
    readReadable('notes', uid),
    readReadable('tasks', uid),
    readReadable('finances', uid),
    readReadable('healthLogs', uid),
    readCurrencies(uid),
  ])
  const books = await Promise.all(
    finances.map((finance) => withEntries(finance as TFinanceResponse)),
  )
  return {
    exportedAt: new Date().toISOString(),
    notes: notes.map((item) => plain(item as Record<string, unknown>)),
    tasks: tasks.map((item) => plain(item as Record<string, unknown>)),
    finances: books.map((item) => plain(item as Record<string, unknown>)),
    healthLogs: healthLogs.map((item) =>
      plain(item as Record<string, unknown>),
    ),
    currencies: currencies.map((item) =>
      plain(item as Record<string, unknown>),
    ),
  }
}

export const downloadExport = (data: unknown) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const day = new Date().toISOString().slice(0, 10)
  link.href = url
  link.download = `catat-saja-${day}.json`
  link.click()
  URL.revokeObjectURL(url)
}
