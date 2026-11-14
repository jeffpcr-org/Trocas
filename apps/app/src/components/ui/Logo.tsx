import { View } from 'react-native';
import Svg, { Circle, G, Path, Polyline } from 'react-native-svg';
import { strings } from '@/i18n';
import { createStyles, useTheme } from '@/theme';
import { Text } from './Text';

export interface LogoProps {
  /** `small` for a top bar, `large` for a welcome screen. */
  readonly size?: 'small' | 'large';
  /** The symbol alone, without the word. */
  readonly markOnly?: boolean;
}

const SIZES = {
  small: { width: 32, height: 28, font: 24 },
  large: { width: 80, height: 70, font: 36 },
} as const;

/**
 * The Trocas logo, as drawn in the approved prototype: two arrows, each leaving a dot and curving
 * round to land on the other side, one in the brand green and one in terracotta. The second is the
 * first turned half a turn about the centre, which is the whole idea — an exchange is the same gesture
 * made from both ends.
 *
 * The coordinates are the prototype's, unchanged, so the mark is the one the client signed off on. The
 * colours come from the theme (`primary` and `accent`), so it follows light and dark mode.
 */
export function Logo({ size = 'small', markOnly = false }: LogoProps) {
  const styles = useStyles();
  const theme = useTheme();
  const dimensions = SIZES[size];

  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={strings.appName}
      style={styles.row}
    >
      <Svg width={dimensions.width} height={dimensions.height} viewBox="50 326 60 52">
        <G>
          <Arrow color={theme.colors.primary} />
        </G>
        {/* The same string as the prototype. `originX`/`originY` would write an attribute the browser
            does not know on the web build, and say the same thing less plainly. */}
        <G transform="rotate(180 80 352)">
          <Arrow color={theme.colors.accent} />
        </G>
      </Svg>
      {markOnly ? null : (
        <Text
          accessible={false}
          style={{
            fontSize: dimensions.font,
            lineHeight: Math.round(dimensions.font * 1.2),
            fontWeight: '700',
            // -0.03em, as in the prototype.
            letterSpacing: -0.03 * dimensions.font,
          }}
        >
          {strings.appName.toLowerCase()}
        </Text>
      )}
    </View>
  );
}

/** One half of the mark: a dot, a curved stem leaving it, and an arrowhead where it lands. */
function Arrow({ color }: { readonly color: string }) {
  return (
    <>
      <Circle cx={60} cy={338} r={8} fill={color} />
      <Path
        d="M69 336 Q97 332 100 354"
        fill="none"
        stroke={color}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <Polyline
        points="105.1,347.3 100,354 93.3,348.9"
        fill="none"
        stroke={color}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

const useStyles = createStyles((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
}));
