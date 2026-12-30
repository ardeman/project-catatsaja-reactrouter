import { useLocalStorage } from 'usehooks-ts'

export const minRatio = 25
export const maxRatio = 75

// Where the line between the panes catches while it is dragged: a quarter, a
// third, a half, two thirds and three quarters.
const snapRatios = [minRatio, 33, 50, 67, maxRatio]

// How close, in pixels, the line has to come to catch.
const SNAP_DISTANCE = 16

// The nearest snap point when it is close enough, or the ratio as dragged.
export const snapRatio = (ratio: number, size: number) =>
  snapRatios.find(
    (point) => (Math.abs(point - ratio) / 100) * size <= SNAP_DISTANCE,
  ) ?? ratio

// Not rounded to whole percents: on a wide screen one is over ten pixels, and
// the line would jump from one to the next while it is dragged.
const clamp = (ratio: number) =>
  Math.min(maxRatio, Math.max(minRatio, ratio)) || 50

// The first pane's share of the screen in percent, kept in this browser.
export const useSplitRatio = () => {
  const [ratio, setRatio] = useLocalStorage('split-view-ratio', 50)
  return [clamp(ratio), (next: number) => setRatio(clamp(next))] as const
}
