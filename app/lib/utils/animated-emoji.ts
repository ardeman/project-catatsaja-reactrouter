// The addresses of the animated emoji pictures (see the README beside them).
// Only the addresses are in the app's code: a picture loads when it is shown.
const urls = import.meta.glob<string>('/app/assets/animated-emojis/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

// The animated picture of an emoji, or nothing when it has none.
export const animatedEmojiUrl = (emoji: string): string | undefined => {
  const name = Array.from(emoji, (character) =>
    character.codePointAt(0)?.toString(16),
  )
    .filter((code) => code !== 'fe0f')
    .join('_')
  return urls[`/app/assets/animated-emojis/${name}.webp`]
}
