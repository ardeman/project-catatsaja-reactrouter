// Matching a book's accounts in typed money notes, such as "bensin 30rb
// tunai, es teh 5rb gopay". Computed on the device from the account names;
// nothing leaves it. No app imports, so `pnpm test:unit` can run it.

type TAccount = { id: string; name: string }

const isWord = (character: string | undefined) =>
  !!character && /[\p{L}\p{N}]/u.test(character)

// Whether `needle` appears in `hay` as its own word.
const hasWord = (hay: string, needle: string) => {
  let from = 0
  while (from <= hay.length - needle.length) {
    const index = hay.indexOf(needle, from)
    if (index === -1) return false
    const before = hay[index - 1]
    const after = hay[index + needle.length]
    if (!isWord(before) && !isWord(after)) return true
    from = index + 1
  }
  return false
}

// The account whose name appears in the text as its own word, longest name
// first so "GoPay Wallet" wins over "GoPay". Names shorter than 2 characters
// are skipped.
export const matchAccount = (text: string, accounts: TAccount[] = []) => {
  const hay = text.toLocaleLowerCase()
  const named = accounts
    .filter((account) => account.name.trim().length >= 2)
    .toSorted((a, b) => b.name.trim().length - a.name.trim().length)
  return named.find((account) =>
    hasWord(hay, account.name.trim().toLocaleLowerCase()),
  )?.id
}

// One account per typed entry. When the note splits into as many parts as
// there are entries (commas, semicolons or lines), each part is matched on
// its own; otherwise each description is matched, then the whole note.
export const accountsFromTyped = (
  text: string,
  descriptions: string[],
  accounts: TAccount[] = [],
) => {
  const parts = text
    .split(/[,;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean)
  return descriptions.map((description, index) => {
    const fromPart =
      parts.length === descriptions.length
        ? matchAccount(parts[index] ?? '', accounts)
        : undefined
    return (
      fromPart ??
      matchAccount(description, accounts) ??
      (parts.length === descriptions.length
        ? undefined
        : matchAccount(text, accounts))
    )
  })
}
