import { protectedPages } from '~/lib/configs/page'
import {
  isLook,
  lookFonts,
  lookLayout,
  lookStorageKey,
  TLook,
} from '~/lib/constants/looks'

export const isSignedInAppPath = (path: string) => {
  const page = `/${path.split('/').find(Boolean) ?? ''}`
  return protectedPages.has(page)
}

export const readSavedLook = (): TLook => {
  try {
    const saved = localStorage.getItem(lookStorageKey)
    return isLook(saved) ? saved : 'default'
  } catch {
    return 'default'
  }
}

export const rememberLook = (look: TLook) => {
  try {
    if (look === 'default') localStorage.removeItem(lookStorageKey)
    else localStorage.setItem(lookStorageKey, look)
  } catch {
    // Storage blocked: the look still applies for this visit.
  }
}

export const forgetLook = () => {
  try {
    localStorage.removeItem(lookStorageKey)
  } catch {
    // Storage blocked.
  }
}

const loadLookFont = (look: TLook) => {
  const href = lookFonts[look]
  const current = document.querySelector('link#look-font')
  if (!href) {
    current?.remove()
    return
  }
  if (current?.getAttribute('href') === href) return
  const link = document.createElement('link')
  link.id = 'look-font'
  link.rel = 'stylesheet'
  link.href = href
  if (current) current.replaceWith(link)
  else document.head.append(link)
}

// The Appearance picker shows every look's type, so those fonts load
// together while Settings is open.
export const loadLookPickerFonts = () => {
  const hrefs = [...new Set(Object.values(lookFonts))]
  for (const href of hrefs) {
    if (
      document.querySelector(
        `link[data-look-picker][href="${CSS.escape(href)}"]`,
      )
    )
      continue
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    link.dataset.lookPicker = ''
    document.head.append(link)
  }
}

export const applyLook = (look: TLook) => {
  const root = document.documentElement
  if (look === 'default') {
    delete root.dataset.style
    delete root.dataset.layout
  } else {
    root.dataset.style = look
    root.dataset.layout = lookLayout[look]
  }
  loadLookFont(look)
}
