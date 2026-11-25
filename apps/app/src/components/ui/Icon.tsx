import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName = 'grid' | 'swap' | 'bell' | 'mega' | 'panel' | 'user';

export interface IconProps {
  readonly name: IconName;
  /** A `ColorValue`, because that is what the tab bar hands over for the active and inactive state. */
  readonly color: ColorValue;
  readonly size?: number;
}

/**
 * The line icons of the prototype, drawn from the same paths: a 24-unit grid, a 1.9 stroke with round
 * ends. They are decorative: the label next to them says what the tab is, and an SVG is not focusable
 * or announced on its own, so nothing here needs to be hidden from a screen reader.
 *
 * `panel` (bars on a baseline) is the one that is not in the prototype, which has no manager view;
 * it is drawn in the same weight so the tab bar reads as one family.
 */
export function Icon({ name, color, size = 22 }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </Svg>
  );
}

const paths: Record<IconName, React.ReactNode> = {
  // Mural: four tiles.
  grid: (
    <>
      <Rect x={3} y={3} width={7} height={7} rx={1.5} />
      <Rect x={14} y={3} width={7} height={7} rx={1.5} />
      <Rect x={3} y={14} width={7} height={7} rx={1.5} />
      <Rect x={14} y={14} width={7} height={7} rx={1.5} />
    </>
  ),
  // Trocas: one arrow each way.
  swap: (
    <>
      <Path d="M7 4 3 8l4 4" />
      <Path d="M3 8h13" />
      <Path d="m17 20 4-4-4-4" />
      <Path d="M21 16H8" />
    </>
  ),
  // Alertas: a bell.
  bell: (
    <>
      <Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <Path d="M10 21a2 2 0 0 0 4 0" />
    </>
  ),
  // Avisos: a megaphone.
  mega: (
    <>
      <Path d="M4 11v2a1 1 0 0 0 1 1h2l5 4V6L7 10H5a1 1 0 0 0-1 1z" />
      <Path d="M16 9a3 3 0 0 1 0 6" />
    </>
  ),
  // Painel: three bars on a baseline.
  panel: (
    <>
      <Path d="M3 21h18" />
      <Path d="M7 17v-5" />
      <Path d="M12 17V6" />
      <Path d="M17 17v-8" />
    </>
  ),
  // Perfil: a head and shoulders.
  user: (
    <>
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
};
