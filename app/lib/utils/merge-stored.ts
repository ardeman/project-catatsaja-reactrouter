// Three-way merges for forms that edit an item someone else may save at the
// same time (another device, or a person it is shared with). `base` is the
// stored value the form last took in, `local` what is on screen, `remote`
// the newly stored value. No app imports, so `pnpm test:unit` can run it.

// Objects with their keys sorted, so the same value reads the same however
// it was put together: Firestore returns a map's keys in its own order, not
// the order the app wrote them in.
const sortKeys = (_key: string, value: unknown) =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : 1)),
      )
    : value

export const isSameJson = (a: unknown, b: unknown) =>
  JSON.stringify(a, sortKeys) === JSON.stringify(b, sortKeys)

// One value: a change made here and not saved yet is kept, otherwise the
// stored value is taken.
export const mergeValue = <T>(base: T, local: T, remote: T): T =>
  isSameJson(local, base) ? remote : local

// A list of items with an `id`, item by item: items added, changed or
// deleted here are kept as they are on screen, everything else (including
// items added, changed or deleted elsewhere) as stored. A missing list is
// an empty one.
export const mergeById = <T extends { id: string }>(
  base: T[] = [],
  local: T[] = [],
  remote: T[] = [],
): T[] => {
  const baseById = new Map(base.map((item) => [item.id, item]))
  const localById = new Map(local.map((item) => [item.id, item]))
  const remoteIds = new Set(remote.map((item) => item.id))
  const isChangedHere = (item: T) => {
    const before = baseById.get(item.id)
    return !before || !isSameJson(before, item)
  }
  const merged = remote.flatMap((item) => {
    const mine = localById.get(item.id)
    // Deleted here, unless it is new elsewhere.
    if (!mine) return baseById.has(item.id) ? [] : [item]
    return [isChangedHere(mine) ? mine : item]
  })
  // Added here, or changed here after being deleted elsewhere.
  const added = local.filter(
    (item) => !remoteIds.has(item.id) && isChangedHere(item),
  )
  return [...merged, ...added]
}

// Like `mergeById`, and a new order set here is kept when the stored list
// comes back. `mergeById` follows the stored order, which would undo a
// reorder whose items themselves did not change.
export const mergeOrderedById = <T extends { id: string }>(
  base: T[] = [],
  local: T[] = [],
  remote: T[] = [],
): T[] => {
  const merged = mergeById(base, local, remote)
  const baseIds = new Set(base.map((item) => item.id))
  const keptHere = local
    .filter((item) => baseIds.has(item.id))
    .map((item) => item.id)
  const keptInBase = base
    .filter((item) => keptHere.includes(item.id))
    .map((item) => item.id)
  if (keptHere.join('\0') === keptInBase.join('\0')) return merged
  const rank = new Map(local.map((item, index) => [item.id, index]))
  return merged.toSorted((a, b) => {
    const left = rank.get(a.id)
    const right = rank.get(b.id)
    // Items added elsewhere stay after the ones ordered here, in the
    // order they arrived.
    if (left === undefined && right === undefined) return 0
    if (left === undefined) return 1
    return right === undefined ? -1 : left - right
  })
}
