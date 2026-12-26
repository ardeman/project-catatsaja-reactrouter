// Case-insensitive search helpers shared by the lists and the global search.

export const normalize = (text: string) => text.toLowerCase()

// Whether every word of `query` starts a word of `text`, in any order, so
// "car" finds "red car" but not "scared". An empty query matches anything.
export const matchesWords = (text: string, query: string) => {
  const words = normalize(text).split(/[\s,]+/)
  return normalize(query)
    .split(/[\s,]+/)
    .every((part) => words.some((word) => word.startsWith(part)))
}

// A short excerpt of `text` around the first match, with an ellipsis where
// it is cut. Empty when there is no match.
export const excerpt = (text: string, query: string, radius = 40) => {
  const index = normalize(text).indexOf(normalize(query.trim()))
  if (index === -1) return ''
  const start = Math.max(0, index - radius)
  const end = Math.min(text.length, index + query.trim().length + radius)
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${
    end < text.length ? '…' : ''
  }`
}
