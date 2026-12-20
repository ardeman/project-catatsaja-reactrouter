// Deleted notes, task lists, books and health logs stay in the trash this
// long, then they are removed for good.
export const trashDays = 30

const trashMs = trashDays * 24 * 60 * 60 * 1000

export const isTrashExpired = (deletedAtSeconds: number, now = Date.now()) =>
  deletedAtSeconds * 1000 <= now - trashMs
