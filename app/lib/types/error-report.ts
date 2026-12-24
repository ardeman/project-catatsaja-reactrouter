// `page`: a page stopped and the error page was shown. `background`: nothing
// caught it, but the page stayed.
export type TErrorSource = 'page' | 'background'

// The same shape is checked again in `functions/src/client-error.ts`.
export type TErrorReport = {
  source: TErrorSource
  name: string
  code?: string
  frames: string[]
  page: string
  browser: string
  build: string
}
