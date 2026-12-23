/**
 * Токени, перенесені 1:1 з HTML-дизайну (design/unpacked/template.html, CSS-змінні .app/.th1/.th2/.th3/.dk).
 * Використовуйте ТІЛЬКИ ці значення — жодних «магічних» кольорів у компонентах.
 */

export type ThemeName = 'chrome' | 'mint' | 'amber' | 'light';

export type Palette = {
  /** --bg */ bg: string;
  /** --o1, --o2: фонові «плями» */ o1: string;
  o2: string;
  /** --ac: акцент */ ac: string;
  /** --b1 → --b2: градієнт головної кнопки */ b1: string;
  b2: string;
  /** --onb: текст на головній кнопці */ onb: string;
  /** --glow: світіння */ glow: string;
  /** --t: основний текст */ t: string;
  /** --tm: другорядний текст */ tm: string;
  /** --sf: «скляна» поверхня */ sf: string;
  /** --ln: рамки */ ln: string;
  /** --pl: планка полиці, вимкнений перемикач, пунктир */ pl: string;
  /** --bar: нижня панель, тост, шит */ bar: string;
  /** --tint / --tt: плитка з іконкою */ tint: string;
  tt: string;
  /** статуси */ er: string;
  wa: string;
  ok: string;
  erb: string;
  ert: string;
  wab: string;
  wat: string;
  okb: string;
  okt: string;
  /** --sc: затемнення під шитом / на картці рецепта */ sc: string;
};

const chrome: Palette = {
  bg: '#07111A',
  o1: 'rgba(79,168,232,0.55)',
  o2: 'rgba(120,230,220,0.32)',
  ac: '#7FD0FF',
  b1: '#EAF6FF',
  b2: '#8EC5EA',
  onb: '#07111A',
  glow: 'rgba(111,184,240,0.5)',
  t: '#FFFFFF',
  tm: 'rgba(255,255,255,0.74)',
  sf: 'rgba(255,255,255,0.08)',
  ln: 'rgba(255,255,255,0.17)',
  pl: 'rgba(255,255,255,0.3)',
  bar: 'rgba(18,32,44,0.72)',
  tint: 'rgba(111,184,240,0.2)',
  tt: '#BFE6FF',
  er: '#FF6B6B',
  wa: '#FFB84D',
  ok: '#5FE0BC',
  erb: 'rgba(255,107,107,0.22)',
  ert: '#FFB0B0',
  wab: 'rgba(255,184,77,0.2)',
  wat: '#FFD595',
  okb: 'rgba(95,224,188,0.18)',
  okt: '#8FF0D2',
  sc: 'rgba(7,17,26,0.64)',
};

const mint: Palette = {
  ...chrome,
  bg: '#06140F',
  o1: 'rgba(60,200,150,0.5)',
  o2: 'rgba(120,200,255,0.25)',
  ac: '#7FF0C4',
  b1: '#E9FFF6',
  b2: '#6FD9AE',
  onb: '#06140F',
  glow: 'rgba(80,220,170,0.5)',
  tint: 'rgba(80,220,170,0.2)',
  tt: '#BFFFE6',
  bar: 'rgba(10,32,24,0.72)',
  sc: 'rgba(6,20,15,0.64)',
};

const amber: Palette = {
  ...chrome,
  bg: '#150C06',
  o1: 'rgba(255,150,60,0.45)',
  o2: 'rgba(255,90,90,0.22)',
  ac: '#FFC27A',
  b1: '#FFF2E0',
  b2: '#F0B070',
  onb: '#150C06',
  glow: 'rgba(255,170,90,0.5)',
  tint: 'rgba(255,170,90,0.2)',
  tt: '#FFDDB5',
  bar: 'rgba(40,22,10,0.72)',
  sc: 'rgba(21,12,6,0.64)',
};

const light: Palette = {
  bg: '#E8EEF3',
  o1: 'rgba(79,168,232,0.35)',
  o2: 'rgba(120,230,220,0.3)',
  ac: '#1E6FA8',
  b1: '#2A4358',
  b2: '#12212D',
  onb: '#FFFFFF',
  glow: 'rgba(30,111,168,0.35)',
  t: '#0E1C27',
  tm: 'rgba(14,28,39,0.7)',
  sf: 'rgba(255,255,255,0.8)',
  ln: 'rgba(14,28,39,0.13)',
  pl: 'rgba(14,28,39,0.22)',
  bar: 'rgba(255,255,255,0.82)',
  tint: 'rgba(30,111,168,0.12)',
  tt: '#1E6FA8',
  er: '#D92D20',
  wa: '#E08A00',
  ok: '#067647',
  erb: '#FDE4E1',
  ert: '#B42318',
  wab: '#FEF0C7',
  wat: '#93370D',
  okb: '#D1F4E4',
  okt: '#05603A',
  sc: 'rgba(232,238,243,0.8)',
};

export const palettes: Record<ThemeName, Palette> = { chrome, mint, amber, light };

/** .dk — завжди темна палітра екрана камери (поверх будь-якої теми). */

/** Фіксовані кольори з CSS, що не залежать від теми. */
export const fixed = {
  white: '#FFFFFF',
  /** текст на суцільному жовтому (.sol.py, .bd.py) */
  onWarn: '#1A1205',
  /** іконка в FAB */
  onFab: '#0B1A26',
  /** «♥» збереженого рецепта */
  heart: '#FF8FA3',
  /** тінь під планкою полиці */
  shelfShadow: 'rgba(0,0,0,0.45)',
  transparent: 'transparent',
} as const;

/**
 * Мітки власників у спільному холодильнику: однакові в усіх темах і не схожі на кольори
 * терміну (червоний / жовтий / зелений). Доповнення до дизайну.
 */
export const ownerColors = {
  mine: '#5AB6FF',
  others: ['#B08CFF', '#FF8FD0', '#D8A878', '#D3E36A'],
  /** учасник уже вийшов із холодильника */
  unknown: '#A9B4BE',
  text: '#0B1A26',
} as const;

/** Зразки для перемикача тем (THC у прототипі): [акцент, фон]. */
export const themeSwatches: Record<ThemeName, [string, string]> = {
  chrome: ['#7FD0FF', '#07111A'],
  mint: ['#7FF0C4', '#06140F'],
  amber: ['#FFC27A', '#150C06'],
  light: ['#1E6FA8', '#E8EEF3'],
};

export const themeOrder: ThemeName[] = ['chrome', 'mint', 'amber', 'light'];

/**
 * Manrope: у дизайні завантажено 400/600/800. CSS-вага 700 рендериться браузером як 800,
 * тому 'bold' (700) теж мапиться на ExtraBold — так вигляд збігається 1:1.
 */
export const fonts = {
  regular: 'Manrope_400Regular',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_800ExtraBold',
  extrabold: 'Manrope_800ExtraBold',
} as const;
export type FontWeightName = keyof typeof fonts;

/** Розміри шрифтів (px з CSS = dp). */
export const fontSize = {
  h1: 26, // h1
  h1Small: 22, // h1 на «Розпізнано»
  base: 15, // .app
  btn: 16, // .btn
  muted: 13, // .m
  seg: 13, // .seg button, .fl button, .ow
  shelfHead: 14, // .shh
  pill: 12, // .pill, .ch, .st span, .dh
  pillSmall: 11, // .it .pill, .bdg
  tab: 10, // .tb
  stat: 28, // .st b
  badge: 14, // .bd
  recipeTitle: 18,
  tip: 14, // .tx
  search: 14, // .srch
} as const;

export const lineHeight = {
  /** CSS line-height: normal для Manrope = (ascent + descent) / unitsPerEm */
  normal: 1.366,
  h1: 1.1,
  stat: 1.1,
  tab: 12,
  tip: 1.35,
} as const;

/** Радіуси з CSS. */
export const radius = {
  glass: 18, // .gl, .it
  iconButton: 24, // .ib
  tile: 15, // .tile
  pill: 14, // .pill
  stat: 16, // .st
  seg: 24, // .seg
  segButton: 20, // .seg button
  plank: 4, // .pl
  bar: 30, // .bar
  fab: 31, // .fab
  btn: 27, // .btn
  viewfinder: 28, // .vf
  recipe: 20, // .rc
  chip: 12, // .ch
  themeButton: 16, // .th button
  search: 24, // .srch
  filter: 20, // .fl button
  toggle: 16, // .tg
  stepper: 20, // .stp button
  badge: 14, // .bd
  tabBadge: 9, // .bdg
  avatar: 26,
} as const;

/** Відступи й розміри з CSS. */
export const space = {
  screenTop: 54, // .scr padding-top (у дизайні включає статус-бар ~47)
  screenX: 18,
  screenBottom: 100, // місце під нижньою панеллю
  screenBottomNoBar: 24,
  gap: 12, // .scr gap
  listGap: 8, // .sc gap
  shelfGap: 14,
  barInset: 14,
  /** .adv — панель «є краще місце» над нижньою панеллю */
  advBottom: 96,
  /** .rw — горизонтальний ряд полиці: margin 6 -18 0, padding 6 18 0, gap 10 */
  shelfRowGap: 10,
} as const;

export const size = {
  icon: 24, // .i
  iconSmall: 16, // .s
  iconButton: 48, // .ib
  iconButtonIcon: 26,
  title: 34, // .ttl .i
  tile: 48,
  tileIcon: 28,
  item: { w: 112, h: 140 }, // .it
  rowMin: 64, // .row
  btn: 54,
  seg: 44,
  bar: 72,
  tabIcon: 26,
  fab: 62,
  fabIcon: 30,
  fabLift: 16,
  stepper: 40,
  toggle: { w: 54, h: 32, knob: 24 },
  search: 48,
  filter: 40,
  hero: 150,
  heroSmall: 112,
  shutter: 76,
  shutterInner: 54,
  plank: 8,
  /** .bd — бейдж на картці продукту */
  badge: 28,
  /** відступ шита від країв (left/right/bottom 14) */
  sheetInset: 14,
  /** .hero на екрані продукту */
  heroIcon: 48,
} as const;

/** Тривалості анімацій з CSS (мс). */
export const motion = {
  screenIn: 450, // @keyframes in .45s cubic-bezier(.2,.8,.2,1)
  itemIn: 500,
  orb: 9000, // @keyframes dr 9s alternate
  orbDelay: 4000,
  pulse: 2400, // .fab pulse
  float: 4000, // .hero fy
  ring: 1200, // .rg
  scanLine: 2000,
  pop: 500,
  toast: 2200,
  stagger: 60, // animation-delay i*.06s
  alertStagger: 80, // сповіщення: animation-delay i*.08s
} as const;

/**
 * CSS line-height: normal так, як його рахує браузер дизайну: висхідна (ascender 1.066)
 * і низхідна (descender 0.3) частини Manrope округлюються окремо. Напр. 12px → 13 + 4 = 17.
 */
export function normalLineHeight(fontPx: number): number {
  return Math.round(fontPx * 1.066) + Math.round(fontPx * 0.3);
}

/** cubic-bezier(.2,.8,.2,1) */
export const easeOutBezier = [0.2, 0.8, 0.2, 1] as const;
