import { useEffect, useRef } from 'react'

type TLoadMoreProperties = {
  // How many cards are drawn: once more are, the marker is checked again,
  // since it may still be in reach.
  shown: number
  onReach: () => void
}

// Marks the end of the cards drawn so far, and asks for more a little before
// it scrolls into view.
export const LoadMore = (properties: TLoadMoreProperties) => {
  const { shown, onReach } = properties
  const reference = useRef<HTMLDivElement>(null)
  const onReachReference = useRef(onReach)

  useEffect(() => {
    onReachReference.current = onReach
  })

  useEffect(() => {
    if (!reference.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting))
          onReachReference.current()
      },
      { rootMargin: '1200px' },
    )
    observer.observe(reference.current)
    return () => observer.disconnect()
  }, [shown])

  return (
    <div
      ref={reference}
      aria-hidden="true"
      className="h-px"
    />
  )
}
