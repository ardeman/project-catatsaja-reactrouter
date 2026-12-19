export const lookStorageKey = 'vite-ui-style'

export const looks = [
  'default',
  'claymorphism',
  'cybercore',
  'neo-brutalism',
  'scrapbook',
  'surrealism',
  'y2k',
  'pixel-art',
  'synthwave',
  'glassmorphism',
  'neumorphism',
  'bento-grid',
  'editorial',
  'swiss',
  'minimalism',
  'maximalism',
  'luxury',
  'conceptual-sketch',
  'ethereal',
  'bohemian',
  'victorian',
  'cyberpunk',
  'wabi-sabi',
] as const

export type TLook = (typeof looks)[number]

export type TLookLayout =
  'default' | 'bento' | 'editorial' | 'swiss' | 'minimal' | 'maximal'

export const lookLayout: Record<TLook, TLookLayout> = {
  default: 'default',
  claymorphism: 'default',
  cybercore: 'default',
  'neo-brutalism': 'default',
  scrapbook: 'default',
  surrealism: 'default',
  y2k: 'default',
  'pixel-art': 'default',
  synthwave: 'default',
  glassmorphism: 'default',
  neumorphism: 'default',
  'bento-grid': 'bento',
  editorial: 'editorial',
  swiss: 'swiss',
  minimalism: 'minimal',
  maximalism: 'maximal',
  luxury: 'default',
  'conceptual-sketch': 'default',
  ethereal: 'default',
  bohemian: 'default',
  victorian: 'default',
  cyberpunk: 'default',
  'wabi-sabi': 'default',
}

// Loaded only while that look is on. Inter stays the default.
export const lookFonts: Partial<Record<TLook, string>> = {
  claymorphism:
    'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&display=swap',
  cybercore:
    'https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap',
  'neo-brutalism':
    'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;600;700&display=swap',
  scrapbook:
    'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&family=Patrick+Hand&display=swap',
  surrealism:
    'https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700&display=swap',
  y2k: 'https://fonts.googleapis.com/css2?family=Rajdhani:wght@400;600;700&display=swap',
  'pixel-art':
    'https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600;700&display=swap',
  synthwave:
    'https://fonts.googleapis.com/css2?family=Rajdhani:wght@400;600;700&display=swap',
  glassmorphism:
    'https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,400..700&display=swap',
  neumorphism:
    'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&display=swap',
  'bento-grid':
    'https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,400..700&display=swap',
  editorial:
    'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap',
  swiss:
    'https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@400;600;700&display=swap',
  minimalism:
    'https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,400..700&display=swap',
  maximalism:
    'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Nunito:wght@400;700&display=swap',
  luxury:
    'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&display=swap',
  'conceptual-sketch':
    'https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&display=swap',
  ethereal:
    'https://fonts.googleapis.com/css2?family=Quicksand:wght@400;600;700&display=swap',
  bohemian:
    'https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@400;700&display=swap',
  victorian:
    'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;700&family=Libre+Baskerville:wght@400;700&display=swap',
  cyberpunk:
    'https://fonts.googleapis.com/css2?family=Rajdhani:wght@400;600;700&display=swap',
  'wabi-sabi':
    'https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap',
}

// Light samples for the Appearance picker: each option wears that look's
// rounding, type and button colours.
export const lookSwatches: Record<
  TLook,
  {
    background: string
    foreground: string
    accent: string
    radius: string
    font: string
    button: string
    buttonForeground: string
  }
> = {
  default: {
    background: '#f4f4f5',
    foreground: '#1c1917',
    accent: '#eab308',
    radius: '1rem',
    font: 'Inter, ui-sans-serif, system-ui, sans-serif',
    button: '#eab308',
    buttonForeground: '#422006',
  },
  claymorphism: {
    background: '#f3e8ff',
    foreground: '#4c1d95',
    accent: '#c084fc',
    radius: '1.6rem',
    font: 'Nunito, ui-rounded, sans-serif',
    button: '#a855f7',
    buttonForeground: '#ffffff',
  },
  cybercore: {
    background: '#04140c',
    foreground: '#bbf7d0',
    accent: '#22c55e',
    radius: '0.15rem',
    font: '"Share Tech Mono", ui-monospace, monospace',
    button: '#16a34a',
    buttonForeground: '#ecfdf5',
  },
  'neo-brutalism': {
    background: '#fef08a',
    foreground: '#111111',
    accent: '#111111',
    radius: '0.2rem',
    font: '"Space Grotesk", ui-sans-serif, sans-serif',
    button: '#facc15',
    buttonForeground: '#111111',
  },
  scrapbook: {
    background: '#fff7ed',
    foreground: '#7c2d12',
    accent: '#fb7185',
    radius: '0.4rem',
    font: '"Patrick Hand", Nunito, sans-serif',
    button: '#e11d48',
    buttonForeground: '#ffffff',
  },
  surrealism: {
    background: '#fae8ff',
    foreground: '#581c87',
    accent: '#22d3ee',
    radius: '1.8rem 0.4rem 1.8rem 0.4rem',
    font: 'Syne, ui-sans-serif, sans-serif',
    button: '#0891b2',
    buttonForeground: '#ffffff',
  },
  y2k: {
    background: '#e0f2fe',
    foreground: '#0c4a6e',
    accent: '#e879f9',
    radius: '1.25rem',
    font: 'Rajdhani, ui-sans-serif, sans-serif',
    button: '#d946ef',
    buttonForeground: '#ffffff',
  },
  'pixel-art': {
    background: '#dbeafe',
    foreground: '#1e3a8a',
    accent: '#f97316',
    radius: '0px',
    font: '"Pixelify Sans", ui-sans-serif, sans-serif',
    button: '#f97316',
    buttonForeground: '#ffffff',
  },
  synthwave: {
    background: '#2e1065',
    foreground: '#f5d0fe',
    accent: '#f472b6',
    radius: '0.4rem',
    font: 'Rajdhani, ui-sans-serif, sans-serif',
    button: '#db2777',
    buttonForeground: '#ffffff',
  },
  glassmorphism: {
    background: '#f8fafc',
    foreground: '#0f172a',
    accent: '#38bdf8',
    radius: '1.25rem',
    font: 'Inter, ui-sans-serif, system-ui, sans-serif',
    button: '#0ea5e9',
    buttonForeground: '#ffffff',
  },
  neumorphism: {
    background: '#e4e4e7',
    foreground: '#3f3f46',
    accent: '#a1a1aa',
    radius: '1.2rem',
    font: 'Nunito, ui-sans-serif, sans-serif',
    button: '#52525b',
    buttonForeground: '#fafafa',
  },
  'bento-grid': {
    background: '#f4f4f5',
    foreground: '#18181b',
    accent: '#2563eb',
    radius: '1.1rem',
    font: 'Inter, ui-sans-serif, system-ui, sans-serif',
    button: '#2563eb',
    buttonForeground: '#ffffff',
  },
  editorial: {
    background: '#fafaf9',
    foreground: '#1c1917',
    accent: '#b91c1c',
    radius: '0.15rem',
    font: '"Playfair Display", ui-serif, Georgia, serif',
    button: '#b91c1c',
    buttonForeground: '#ffffff',
  },
  swiss: {
    background: '#ffffff',
    foreground: '#111111',
    accent: '#dc2626',
    radius: '0px',
    font: '"Libre Franklin", ui-sans-serif, sans-serif',
    button: '#dc2626',
    buttonForeground: '#ffffff',
  },
  minimalism: {
    background: '#fafafa',
    foreground: '#171717',
    accent: '#737373',
    radius: '0.35rem',
    font: 'Inter, ui-sans-serif, system-ui, sans-serif',
    button: '#171717',
    buttonForeground: '#fafafa',
  },
  maximalism: {
    background: '#4a044e',
    foreground: '#fdf4ff',
    accent: '#facc15',
    radius: '1.4rem',
    font: 'Fraunces, ui-serif, serif',
    button: '#db2777',
    buttonForeground: '#ffffff',
  },
  luxury: {
    background: '#1c1917',
    foreground: '#f5f5f4',
    accent: '#d4af37',
    radius: '0.2rem',
    font: '"Cormorant Garamond", ui-serif, Georgia, serif',
    button: '#a16207',
    buttonForeground: '#faf6eb',
  },
  'conceptual-sketch': {
    background: '#fffbeb',
    foreground: '#44403c',
    accent: '#78716c',
    radius: '0.8rem 0.2rem 0.9rem 0.3rem',
    font: 'Kalam, ui-sans-serif, sans-serif',
    button: '#44403c',
    buttonForeground: '#fffbeb',
  },
  ethereal: {
    background: '#fdf2f8',
    foreground: '#6b21a8',
    accent: '#c4b5fd',
    radius: '1.5rem',
    font: 'Quicksand, ui-sans-serif, sans-serif',
    button: '#8b5cf6',
    buttonForeground: '#ffffff',
  },
  bohemian: {
    background: '#fef3c7',
    foreground: '#7c2d12',
    accent: '#b45309',
    radius: '0.7rem',
    font: '"Libre Baskerville", ui-serif, Georgia, serif',
    button: '#b45309',
    buttonForeground: '#fffbeb',
  },
  victorian: {
    background: '#f5e6d3',
    foreground: '#3f2a1d',
    accent: '#7f1d1d',
    radius: '0.15rem',
    font: '"Playfair Display", ui-serif, Georgia, serif',
    button: '#7f1d1d',
    buttonForeground: '#faf6f0',
  },
  cyberpunk: {
    background: '#09090b',
    foreground: '#f0abfc',
    accent: '#22d3ee',
    radius: '0.1rem',
    font: 'Rajdhani, ui-sans-serif, sans-serif',
    button: '#06b6d4',
    buttonForeground: '#042f2e',
  },
  'wabi-sabi': {
    background: '#f5f0e8',
    foreground: '#44403c',
    accent: '#a8a29e',
    radius: '0.9rem 0.4rem 1rem 0.5rem',
    font: '"Source Serif 4", ui-serif, Georgia, serif',
    button: '#57534e',
    buttonForeground: '#f5f0e8',
  },
}

export const isLook = (value: unknown): value is TLook =>
  typeof value === 'string' && (looks as readonly string[]).includes(value)
