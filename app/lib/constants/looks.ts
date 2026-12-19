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

export const isLook = (value: unknown): value is TLook =>
  typeof value === 'string' && (looks as readonly string[]).includes(value)
