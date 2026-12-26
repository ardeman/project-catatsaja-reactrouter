import { useState } from 'react'

import { animatedEmojiUrl } from '~/lib/utils/animated-emoji'
import { cn } from '~/lib/utils/shadcn'

// A card's emoji as its animated picture. The still emoji shows until the
// picture has loaded, so also offline, and for people who prefer reduced
// motion.
const AnimatedEmoji = (properties: { emoji: string }) => {
  const { emoji } = properties
  const [isLoaded, setIsLoaded] = useState(false)
  const url = animatedEmojiUrl(emoji)
  if (!url) return emoji
  return (
    <>
      <span className={cn(isLoaded && 'hidden motion-reduce:inline')}>
        {emoji}
      </span>
      <img
        src={url}
        alt=""
        loading="lazy"
        onLoad={() => setIsLoaded(true)}
        className={cn(
          'size-[1em] max-w-none motion-reduce:hidden',
          !isLoaded && 'invisible absolute inset-0',
        )}
      />
    </>
  )
}

// `lazy` takes a default export.
export default AnimatedEmoji
