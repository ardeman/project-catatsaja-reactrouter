import {
  createContext,
  useCallback,
  useState,
  useEffect,
  useContext,
  ReactNode,
} from 'react'

import { lookLayout, TLook, TLookLayout } from '~/lib/constants/looks'
import { favicons, themeColors } from '~/lib/constants/metadata'
import {
  applyLook,
  isSignedInAppPath,
  readSavedLook,
  rememberLook,
} from '~/lib/utils/look'

// A new tag instead of a changed one: some browsers (Safari) only repaint
// their bars for a new tag.
const replaceMeta = (name: string, content: string) => {
  const current = document.querySelector(`meta[name="${CSS.escape(name)}"]`)
  if (current?.getAttribute('content') === content) return
  const meta = document.createElement('meta')
  meta.name = name
  meta.content = content
  if (current) current.replaceWith(meta)
  else document.head.append(meta)
}

// The tab's icon (created by ThemeHead), replaced rather than changed so
// every browser picks up the new one.
const replaceIcon = (href: string) => {
  const current = document.querySelector('link#theme-icon')
  if (current?.getAttribute('href') === href) return
  const icon = document.createElement('link')
  icon.id = 'theme-icon'
  icon.rel = 'icon'
  icon.type = 'image/png'
  icon.href = href
  if (current) current.replaceWith(icon)
  else document.head.append(icon)
}

export type Theme = 'system' | 'light' | 'dark'
export type Size = 'small' | 'medium' | 'large'

type ThemeProviderProperties = {
  children: ReactNode
  defaultTheme?: Theme
  defaultSize?: Size
  themeStorageKey?: string
  sizeStorageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  size: Size
  style: TLook
  previewStyle: TLook | null
  hasPlusLooks: boolean
  isStylesActive: boolean
  effectiveStyle: TLook
  layoutFamily: TLookLayout
  setTheme: (theme: Theme) => void
  setSize: (size: Size) => void
  setStyle: (style: TLook) => void
  startPreview: (style: TLook) => void
  endPreview: () => void
  setHasPlusLooks: (hasPlusLooks: boolean) => void
  setIsStylesActive: (isStylesActive: boolean) => void
}

const initialState: ThemeProviderState = {
  theme: 'system',
  size: 'medium',
  style: 'default',
  previewStyle: null,
  hasPlusLooks: false,
  isStylesActive: false,
  effectiveStyle: 'default',
  layoutFamily: 'default',
  setTheme: () => null,
  setSize: () => null,
  setStyle: () => null,
  startPreview: () => null,
  endPreview: () => null,
  setHasPlusLooks: () => null,
  setIsStylesActive: () => null,
}

const ThemeProviderContext = createContext<ThemeProviderState>(initialState)

const readStorage = (key: string) =>
  typeof localStorage === 'undefined'
    ? undefined
    : localStorage.getItem(key) || undefined

export const ThemeProvider = ({
  children,
  defaultTheme = 'system',
  defaultSize = 'medium',
  themeStorageKey = 'vite-ui-theme',
  sizeStorageKey = 'tailwind-size',
  ...properties
}: ThemeProviderProperties) => {
  // The landing page is rendered at build time, where there is no storage.
  const [theme, setThemeState] = useState<Theme>(
    () => (readStorage(themeStorageKey) as Theme | undefined) || defaultTheme,
  )
  const [size, setSizeState] = useState<Size>(
    () => (readStorage(sizeStorageKey) as Size | undefined) || defaultSize,
  )
  const [style, setStyleState] = useState<TLook>(() =>
    typeof localStorage === 'undefined' ? 'default' : readSavedLook(),
  )
  const [previewStyle, setPreviewStyle] = useState<TLook | null>(null)
  // The saved look is kept in this browser only while Plus is on, so a
  // stored look means it may apply until the profile says otherwise.
  const [hasPlusLooks, setHasPlusLooks] = useState(
    () => typeof localStorage !== 'undefined' && readSavedLook() !== 'default',
  )
  const [isStylesActive, setIsStylesActive] = useState(() =>
    typeof location === 'undefined'
      ? false
      : isSignedInAppPath(location.pathname),
  )

  const wornStyle = hasPlusLooks ? style : 'default'
  const previewOrWorn = previewStyle ?? wornStyle
  const effectiveStyle: TLook = isStylesActive ? previewOrWorn : 'default'
  const layoutFamily = lookLayout[effectiveStyle]

  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const resolved =
        theme === 'system' ? (query.matches ? 'dark' : 'light') : theme
      const root = document.documentElement
      root.classList.remove('light', 'dark')
      root.classList.add(resolved)
      // The browser and installed-app bars follow the app's theme.
      replaceMeta('theme-color', themeColors[resolved])
      replaceIcon(favicons[resolved])
    }
    apply()
    // In "system" mode, follow the device when it switches.
    if (theme !== 'system') return
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    let value = '100%'
    if (size === 'small') value = '87.5%'
    else if (size === 'large') value = '112.5%'
    root.style.setProperty('--base-size', value)
    root.dataset.size = size
  }, [size])

  useEffect(() => {
    applyLook(effectiveStyle)
  }, [effectiveStyle])

  const setTheme = useCallback(
    (newTheme: Theme) => {
      localStorage.setItem(themeStorageKey, newTheme)
      setThemeState(newTheme)
    },
    [themeStorageKey],
  )

  const setSize = useCallback(
    (newSize: Size) => {
      localStorage.setItem(sizeStorageKey, newSize)
      setSizeState(newSize)
    },
    [sizeStorageKey],
  )

  const setStyle = useCallback((newStyle: TLook) => {
    rememberLook(newStyle)
    setStyleState(newStyle)
  }, [])

  const startPreview = useCallback((newStyle: TLook) => {
    setPreviewStyle(newStyle === 'default' ? null : newStyle)
  }, [])

  const endPreview = useCallback(() => {
    setPreviewStyle(null)
  }, [])

  const value = {
    theme,
    size,
    style,
    previewStyle,
    hasPlusLooks,
    isStylesActive,
    effectiveStyle,
    layoutFamily,
    setTheme,
    setSize,
    setStyle,
    startPreview,
    endPreview,
    setHasPlusLooks,
    setIsStylesActive,
  }

  return (
    <ThemeProviderContext.Provider
      {...properties}
      value={value}
    >
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext)

  if (context === undefined)
    throw new Error('useTheme must be used within a ThemeProvider')

  return context
}
