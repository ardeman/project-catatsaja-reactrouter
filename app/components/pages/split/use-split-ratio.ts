import { useLocalStorage } from 'usehooks-ts'

export const minRatio = 25
export const maxRatio = 75

const clamp = (ratio: number) =>
  Math.min(maxRatio, Math.max(minRatio, Math.round(ratio))) || 50

// The first pane's share of the screen in percent, kept in this browser.
export const useSplitRatio = () => {
  const [ratio, setRatio] = useLocalStorage('split-view-ratio', 50)
  return [clamp(ratio), (next: number) => setRatio(clamp(next))] as const
}
