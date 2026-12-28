import { Dispatch, SetStateAction } from 'react'

import { TDictationKind, TLinkContent } from '~/lib/types/ai'

export type TProperties = {
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
  // Gets the checked content and the page's address.
  onInsert: (content: TLinkContent & { link: string }) => void
  // Says where the content goes, under the preview.
  hint: string
  // Running text (the default) or one item per line.
  kind?: TDictationKind
}
