import type { ReactElement } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * Усі 35 SVG-символів з дизайну (+ cart — доповнення) (<symbol id="i-…">): viewBox 0 0 24 24,
 * stroke = currentColor, stroke-width 1.8, round caps/joins, без заливки.
 */
const GLYPHS = {
  fridge: (
    <>
      <Rect x={6} y={2.5} width={12} height={19} rx={3} />
      <Path d="M6 10h12M9 6v1.5M9 13v3" />
    </>
  ),
  cam: (
    <>
      <Path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
      <Circle cx={12} cy={13.5} r={3.5} />
    </>
  ),
  chef: (
    <>
      <Path d="M7 14a4 4 0 1 1 1.5-7.7A4 4 0 0 1 15.5 6.3 4 4 0 1 1 17 14v5H7z" />
      <Path d="M7 17h10" />
    </>
  ),
  bell: (
    <>
      <Path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <Path d="M10 20.5h4" />
    </>
  ),
  gear: (
    <>
      <Circle cx={12} cy={12} r={3} />
      <Path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
    </>
  ),
  plus: <Path d="M12 5v14M5 12h14" />,
  minus: <Path d="M5 12h14" />,
  snow: <Path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" />,
  clock: (
    <>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M12 7.5V12l3 2" />
    </>
  ),
  check: <Path d="M5 12.5l4.5 4.5L19 7.5" />,
  x: <Path d="M6 6l12 12M18 6L6 18" />,
  back: <Path d="M15 5l-7 7 7 7" />,
  trash: <Path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" />,
  tag: (
    <>
      <Path d="M3 12V4h8l10 10-8 8z" />
      <Circle cx={7.5} cy={8.5} r={1.2} />
    </>
  ),
  cal: (
    <>
      <Rect x={4} y={5} width={16} height={15} rx={3} />
      <Path d="M4 10h16M8 3v4M16 3v4" />
    </>
  ),
  pin: (
    <>
      <Path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z" />
      <Circle cx={12} cy={10} r={2} />
    </>
  ),
  heart: <Path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z" />,
  alert: (
    <>
      <Path d="M12 4l9 16H3z" />
      <Path d="M12 10v4M12 17v.5" />
    </>
  ),
  leaf: <Path d="M5 19c0-9 6-14 14-14 0 8-5 14-14 14zM5 19l8-8" />,
  drum: (
    <>
      <Circle cx={15} cy={9} r={5} />
      <Path d="M11.5 12.5L5 19M4 16.5l3.5 3.5" />
    </>
  ),
  tom: (
    <>
      <Circle cx={12} cy={13.5} r={7} />
      <Path d="M8.5 7l3.5 2 3.5-2" />
    </>
  ),
  milk: (
    <>
      <Path d="M9 3h6v3l2 3v12H7V9l2-3z" />
      <Path d="M7 14h10" />
    </>
  ),
  cheese: (
    <>
      <Path d="M3 18V9l18-4v13z" />
      <Circle cx={9} cy={14} r={1.3} />
      <Circle cx={15} cy={12} r={1} />
    </>
  ),
  egg: <Path d="M12 3c4 0 6 6 6 10a6 6 0 0 1-12 0c0-4 2-10 6-10z" />,
  jar: (
    <>
      <Path d="M6 8h12l-1 13H7z" />
      <Path d="M7 4h10v4H7z" />
    </>
  ),
  box: (
    <>
      <Path d="M4 8l8-4 8 4v9l-8 4-8-4z" />
      <Path d="M4 8l8 4 8-4M12 12v9" />
    </>
  ),
  globe: (
    <>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17" />
    </>
  ),
  bolt: <Path d="M13 3L5 14h6l-1 7 8-11h-6z" />,
  bottle: (
    <>
      <Path d="M10 3h4v3l1.5 2.5V21h-7V8.5L10 6z" />
      <Path d="M8.5 14h7" />
    </>
  ),
  carrot: (
    <>
      <Path d="M18 8c0 5-5 12-12 13 1-7 8-12 12-13z" />
      <Path d="M18 8l3-3M18 8l1-4M18 8l4 1" />
    </>
  ),
  berry: (
    <>
      <Circle cx={9} cy={15} r={4} />
      <Circle cx={15} cy={14} r={4} />
      <Path d="M12 7c0-2 2-3 3-3" />
    </>
  ),
  fish: (
    <>
      <Path d="M3 12c4-6 11-6 15 0-4 6-11 6-15 0zM18 12l3-3v6z" />
      <Circle cx={8} cy={11} r={0.6} />
    </>
  ),
  spark: <Path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />,
  user: (
    <>
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 21c1-5 5-7 8-7s7 2 8 7" />
    </>
  ),
  search: (
    <>
      <Circle cx={11} cy={11} r={6.5} />
      <Path d="M16 16l4.5 4.5" />
    </>
  ),
  /** Доповнення (немає в дизайні): кошик для списку покупок, у тому ж стилі. */
  cart: (
    <>
      <Path d="M3 4h2.2l2.3 10.5h10.3L20 7.5H6.3" />
      <Circle cx={9.5} cy={19} r={1.4} />
      <Circle cx={16.5} cy={19} r={1.4} />
    </>
  ),
  /** Доповнення (немає в дизайні): олівець «редагувати», у тому ж стилі. */
  pen: <Path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5zM13.5 7l3 3" />,
  /** Доповнення (немає в дизайні): учасники спільного холодильника. */
  users: (
    <>
      <Circle cx={9} cy={8} r={3.5} />
      <Path d="M2.5 20c.8-4 3.6-6 6.5-6s5.7 2 6.5 6M15.5 4.8a3.5 3.5 0 0 1 0 6.4M17.5 14.3c2 .7 3.5 2.6 4 5.7" />
    </>
  ),
  /** Доповнення: поділитися. */
  share: (
    <>
      <Circle cx={6} cy={12} r={2.5} />
      <Circle cx={18} cy={6} r={2.5} />
      <Circle cx={18} cy={18} r={2.5} />
      <Path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6" />
    </>
  ),
  /** Доповнення: QR-код запрошення. */
  qr: (
    <>
      <Rect x={4} y={4} width={6} height={6} rx={1} />
      <Rect x={14} y={4} width={6} height={6} rx={1} />
      <Rect x={4} y={14} width={6} height={6} rx={1} />
      <Path d="M14 14h2.5v2.5H14zM18 18h2M20 14v2M14 20h2" />
    </>
  ),
  /** Доповнення: вийти (з акаунта / холодильника). */
  out: <Path d="M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M14 8l4 4-4 4M18 12H9" />,
  /** Доповнення: пошта. */
  mail: (
    <>
      <Rect x={3.5} y={5.5} width={17} height={13} rx={2} />
      <Path d="M4 7l8 6 8-6" />
    </>
  ),
  /** Доповнення: пароль. */
  lock: (
    <>
      <Rect x={5} y={10.5} width={14} height={10} rx={2} />
      <Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  /** Доповнення: синхронізація. */
  sync: <Path d="M19.5 9A8 8 0 0 0 5 7.5M4.5 15A8 8 0 0 0 19 16.5M5 3.5v4h4M19 20.5v-4h-4" />,
} satisfies Record<string, ReactElement>;

export type IconName = keyof typeof GLYPHS;
export const ICON_NAMES = Object.keys(GLYPHS) as IconName[];

type Props = {
  name: IconName;
  /** .i = 24, .s = 16 */
  size?: number;
  color: string;
  /** Заливка (напр. «♥» збереженого рецепта). */
  fill?: string;
  style?: StyleProp<ViewStyle>;
};

export function Icon({ name, size = 24, color, fill = 'none', style }: Props) {
  return (
    <Svg
      style={style}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round">
      {GLYPHS[name]}
    </Svg>
  );
}
