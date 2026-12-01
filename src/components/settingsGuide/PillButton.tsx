import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '../AppText';
import { colors } from '../../theme/tokens';
import { typography } from '../../theme/typography';

type PillButtonProps = {
  label: string;
  onPress: () => void;
  /** The app's raised button (as on Home's Start), or a plain text button. */
  kind?: 'primary' | 'text';
  disabled?: boolean;
  accessibilityHint?: string;
};

const FACE = ['#333333', '#141414'] as const;
// One flat fill: a faded gradient loses its lower half into the background and looks cut off.
const DISABLED_FACE = ['#222222', '#222222'] as const;

// The primary button looks like Home's Start button and is at least 56 high; the text button
// is at least 44. A disabled button casts no shadow.
export function PillButton({
  label,
  onPress,
  kind = 'primary',
  disabled = false,
  accessibilityHint,
}: PillButtonProps) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        primary ? styles.shell : styles.text,
        primary && !disabled && styles.raised,
        pressed && styles.pressed,
        disabled && !primary && styles.disabled,
      ]}
    >
      {primary ? (
        <LinearGradient colors={disabled ? DISABLED_FACE : FACE} pointerEvents="none" style={styles.face}>
          <Text style={[styles.primaryLabel, disabled && styles.disabledLabel]}>{label}</Text>
        </LinearGradient>
      ) : (
        <Text style={styles.textLabel}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: { width: '100%', borderRadius: 12, backgroundColor: '#141414' },
  raised: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  face: {
    minHeight: 56,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    paddingHorizontal: 24,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: {
    color: colors.warmWhite,
    textAlign: 'center',
    ...typography.body,
    fontWeight: '600',
  },
  text: {
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textLabel: {
    color: colors.ink,
    textAlign: 'center',
    ...typography.body,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  disabledLabel: { color: colors.muted },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
