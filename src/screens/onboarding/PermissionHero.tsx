import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from '../../components/AppText';
import { AppIcon } from '../../components/settingsGuide/SettingsIllustration';
import { APP_NAME } from '../../domain/settingsGuideConfig';
import { colors } from '../../theme/tokens';
import { typography } from '../../theme/typography';

export type HeroKind = 'camera' | 'accessibility' | 'overlay' | 'screenTime' | 'away';

// A DRAWING of what to look for, not a screenshot: a phone with the one card that matters lifted
// out of it. The card is light, like Android's own Settings and pop-ups, so it reads as "the phone's".
const MAX_FONT_GROWTH = 1.15;
const SURFACE = '#EEEDF5';
const RAISED = '#FAF8FF';
const HEADING = '#4A5C8C';
const TEXT = '#1B1B1F';
const SUBTEXT = '#55565E';

const LABEL: Record<HeroKind, string> = {
  camera: 'Illustration: the camera pop-up, with While using the app highlighted',
  accessibility: `Illustration: the Downloaded apps list, with ${APP_NAME} shown as On`,
  overlay: `Illustration: Display over other apps, with the ${APP_NAME} switch on`,
  screenTime: 'Illustration: the Screen Time pop-up, with Continue highlighted',
  away: 'Illustration: the Away time switch turned on',
};

function Line({ children, style }: { children: string; style: object }) {
  return <Text maxFontSizeMultiplier={MAX_FONT_GROWTH} style={style}>{children}</Text>;
}

function Choice({ label, picked = false }: { label: string; picked?: boolean }) {
  return (
    <View style={[styles.choice, picked && styles.choicePicked]}>
      <Line style={[styles.choiceText, picked && styles.choiceTextPicked]}>{label}</Line>
    </View>
  );
}

function Switch() {
  return (
    <View style={styles.switch}>
      <View style={styles.knob} />
    </View>
  );
}

function AppRow({ title, detail, trailing }: { title: string; detail: string; trailing?: boolean }) {
  return (
    <View style={styles.row}>
      <AppIcon size={40} />
      <View style={styles.rowText}>
        <Line style={styles.rowTitle}>{title}</Line>
        <Line style={styles.rowDetail}>{detail}</Line>
      </View>
      {trailing ? <Switch /> : null}
    </View>
  );
}

function CardBody({ kind, ios }: { kind: HeroKind; ios: boolean }) {
  switch (kind) {
    case 'camera':
      return (
        <>
          <View style={styles.popupHead}>
            <Svg width={28} height={28} viewBox="0 0 24 24" accessible={false}>
              <Path d="M4 8.5A2 2 0 0 1 6 6.5h1.6l1.1-1.7h6.6l1.1 1.7H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z M12 9.3a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z" fill="none" stroke={HEADING} strokeWidth={1.8} strokeLinejoin="round" />
            </Svg>
            <Line style={styles.popupTitle}>{`Allow ${APP_NAME} to take pictures?`}</Line>
          </View>
          <Choice label={ios ? 'Allow' : 'While using the app'} picked />
          {ios ? null : <Choice label="Only this time" />}
          <Choice label="Don't allow" />
        </>
      );
    case 'screenTime':
      return (
        <>
          <View style={styles.popupHead}>
            <Line style={styles.popupTitle}>{`${APP_NAME} would like to access Screen Time`}</Line>
          </View>
          <Choice label="Continue" picked />
          <Choice label="Don't Allow" />
        </>
      );
    case 'accessibility':
      return (
        <>
          <Line style={styles.section}>Downloaded apps</Line>
          <AppRow title={APP_NAME} detail="On" />
        </>
      );
    case 'overlay':
      return (
        <>
          <Line style={styles.section}>Display over other apps</Line>
          <AppRow title={APP_NAME} detail="Allowed" trailing />
        </>
      );
    default:
      return (
        <>
          <Line style={styles.section}>Away time</Line>
          <AppRow title="Track time away" detail="From flagged apps" trailing />
        </>
      );
  }
}

export function PermissionHero({ kind, ios = false }: { kind: HeroKind; ios?: boolean }) {
  return (
    <View testID="permission-hero" accessible accessibilityRole="image" accessibilityLabel={LABEL[kind]} style={styles.hero}>
      <View style={styles.phone}>
        <View style={styles.speaker} />
        <View style={styles.screen} />
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.card}>
        <CardBody kind={kind} ios={ios} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { width: '100%', minHeight: 230, paddingTop: 52, paddingBottom: 28, justifyContent: 'center' },
  phone: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '14%',
    right: '14%',
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    backgroundColor: colors.panelTop,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  speaker: { width: 56, height: 6, borderRadius: 3, marginTop: 18, backgroundColor: colors.muted },
  screen: { flex: 1, alignSelf: 'stretch', marginTop: 16, backgroundColor: colors.panelBottom },
  card: {
    borderRadius: 22,
    backgroundColor: SURFACE,
    padding: 10,
    gap: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 14,
  },
  section: { paddingHorizontal: 8, paddingTop: 2, color: HEADING, ...typography.label, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18, backgroundColor: RAISED },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: TEXT, ...typography.subheading },
  rowDetail: { color: SUBTEXT, ...typography.label },
  switch: { width: 48, height: 28, borderRadius: 14, padding: 3, alignItems: 'flex-end', backgroundColor: HEADING },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: RAISED },
  popupHead: { alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 6 },
  popupTitle: { color: TEXT, ...typography.body, fontWeight: '600', textAlign: 'center' },
  choice: { minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: RAISED },
  choicePicked: { backgroundColor: HEADING },
  choiceText: { color: TEXT, ...typography.label, fontWeight: '600' },
  choiceTextPicked: { color: RAISED },
});
