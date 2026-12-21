import { useEffect, useState } from 'react'

// The element's current width in pixels (0 until measured), so a chart can
// draw at its real size instead of stretching a fixed drawing. A callback ref,
// so an element that appears later (after a spinner) is measured too.
export const useElementWidth = <TElement extends HTMLElement>() => {
  const [element, setElement] = useState<TElement | null>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.round(entry.contentRect.width))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [element])

  return { reference: setElement, width }
}
