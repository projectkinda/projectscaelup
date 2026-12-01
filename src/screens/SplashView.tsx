import { StyleSheet, View } from 'react-native';

import { Text } from '../components/AppText';
import { TallyGroupMark } from '../components/TallyGroupMark';
import { colors } from '../theme/tokens';
import { typography } from '../theme/typography';

/** How long the splash stays up at minimum, so it reads as a screen and not a flash. */
export const SPLASH_MS = 1400;

export function SplashView() {
  return (
    <View testID="splash" style={styles.screen}>
      <TallyGroupMark litCount={5} width={101} height={80} />
      <Text accessibilityRole="header" style={styles.name}>ScaleUp</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, backgroundColor: colors.background },
  name: { color: colors.ink, ...typography.title, fontWeight: '600' },
});
