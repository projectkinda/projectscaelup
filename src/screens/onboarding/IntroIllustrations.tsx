import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { TALLY_STROKE_PATHS } from '../../components/tallyStrokePaths';
import { colors } from '../../theme/tokens';

// Flat line drawings in the app's own colours: no gradients, no image files.
type Props = { size: number };

const line = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** A running timer with the tally mark inside. */
export function TimerIllustration({ size }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 240 240" accessible={false}>
      <Circle cx={120} cy={130} r={92} fill={colors.module} stroke={colors.panelTop} strokeWidth={10} />
      <Path d="M120 38a92 92 0 1 1-87 122" {...line} stroke={colors.pine} strokeWidth={10} />
      <Path d="M106 14h28M120 14v22M189 57l11-11" {...line} stroke={colors.ink} strokeWidth={6} />
      <G transform="translate(69.5 90) scale(2)">
        {TALLY_STROKE_PATHS.map((d, index) => <Path key={index} d={d} fill={colors.ink} />)}
      </G>
    </Svg>
  );
}

/** Someone at a desk, framed by the camera. */
export function DeskIllustration({ size }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 240 240" accessible={false}>
      <Path d="M24 62V36a12 12 0 0 1 12-12h26M178 24h26a12 12 0 0 1 12 12v26M216 178v26a12 12 0 0 1-12 12h-26M62 216H36a12 12 0 0 1-12-12v-26" {...line} stroke={colors.muted} strokeWidth={6} />
      <Circle cx={120} cy={92} r={28} fill={colors.module} stroke={colors.ink} strokeWidth={6} />
      <Path d="M70 166c4-28 24-42 50-42s46 14 50 42" {...line} stroke={colors.ink} strokeWidth={6} />
      <Path d="M44 168h152M62 168v30M178 168v30" {...line} stroke={colors.ink} strokeWidth={6} />
      <Circle cx={182} cy={66} r={20} fill={colors.pine} />
      <Path d="M173 66l6 6 12-12" {...line} stroke={colors.background} strokeWidth={5} />
    </Svg>
  );
}

/** A phone of app tiles with the distracting one locked. */
export function LockedAppIllustration({ size }: Props) {
  const tiles = [0, 1, 2].flatMap(row => [0, 1, 2].map(column => ({ row, column })));
  return (
    <Svg width={size} height={size} viewBox="0 0 240 240" accessible={false}>
      <Rect x={54} y={14} width={132} height={212} rx={24} fill={colors.module} stroke={colors.ink} strokeWidth={6} />
      <Path d="M104 32h32" {...line} stroke={colors.muted} strokeWidth={6} />
      {tiles.map(({ row, column }) => (
        <Rect key={row + '-' + column} x={70 + column * 36} y={64 + row * 44} width={28} height={28} rx={8}
          fill={row === 1 && column === 1 ? colors.mutedRust : colors.panelTop} />
      ))}
      <Circle cx={162} cy={172} r={36} fill={colors.mutedRust} />
      <Rect x={148} y={168} width={28} height={22} rx={4} fill={colors.ink} />
      <Path d="M153 168v-7a9 9 0 0 1 18 0v7" {...line} stroke={colors.ink} strokeWidth={5} />
    </Svg>
  );
}
