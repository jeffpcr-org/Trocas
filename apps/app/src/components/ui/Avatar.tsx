import { View } from 'react-native';
import { initials } from '@/i18n/format';
import { createStyles } from '@/theme';
import { Text } from './Text';

export interface AvatarProps {
  readonly name: string;
  readonly size?: number;
}

/**
 * Initials on a tinted circle. There are no photos: a picture is personal data the module does not
 * collect (RN22), and initials already tell neighbours apart in a list.
 */
export function Avatar({ name, size = 40 }: AvatarProps) {
  const styles = useStyles();
  const tone = styles[`tone${toneIndex(name)}` as 'tone0' | 'tone1' | 'tone2'];

  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.base, tone, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <Text
        variant="label"
        style={{ fontSize: Math.round(size * 0.38), lineHeight: Math.round(size * 0.5) }}
      >
        {initials(name)}
      </Text>
    </View>
  );
}

/** The same name always gets the same tint, so a neighbour is recognisable across screens. */
function toneIndex(name: string): number {
  let sum = 0;
  for (const char of name) sum += char.charCodeAt(0);
  return sum % 3;
}

const useStyles = createStyles((theme) => ({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tone0: { backgroundColor: theme.colors.successSoft },
  tone1: { backgroundColor: theme.colors.warningSoft },
  tone2: { backgroundColor: theme.colors.surfaceMuted },
}));
