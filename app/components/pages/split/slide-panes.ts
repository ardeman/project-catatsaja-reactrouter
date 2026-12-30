const DURATION = 320

const childrenOf = (container: HTMLElement | null) =>
  container ? [...container.children] : []

// Slides the panes and the line between them from where they were drawn to
// where `change` puts them. Only a transform moves, so the pages inside don't
// lay out again on the way, and a swap during the slide goes on from there.
export const slidePanes = (
  container: HTMLElement | null,
  change: () => void,
) => {
  const parts = childrenOf(container)
  const before = parts.map((part) => part.getBoundingClientRect())
  // Not those of what is inside: a bar's own transitions.
  for (const part of parts)
    for (const animation of part.getAnimations()) animation.cancel()
  change()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (const [index, part] of parts.entries()) {
    const after = part.getBoundingClientRect()
    const x = before[index].left - after.left
    const y = before[index].top - after.top
    if (x === 0 && y === 0) continue
    // A pane's bar has no background of its own: without one, the two bars
    // show through each other as they pass.
    const cover = part.matches('section')
      ? { backgroundColor: 'var(--color-background)' }
      : {}
    part.animate(
      [
        { transform: `translate(${x}px, ${y}px)`, ...cover },
        { transform: 'none', ...cover },
      ],
      { duration: DURATION, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
  }
}
