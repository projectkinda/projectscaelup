import { useCallback, useEffect, useState } from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '../../components/AppText';
import { PillButton } from '../../components/settingsGuide/PillButton';
import { saveConsent } from '../../data/legalConsentRepository';
import { consentTransition, hasScrolledToEnd, type ConsentEvent, type ConsentUiState } from '../../domain/legalConsent';
import { warn } from '../../domain/releaseLog';
import { colors, layout } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import { LegalBlocks, useLegalViewer } from '../LegalDocumentScreen';
import { BackButton } from './DoneStep';

/** Less than the height of what follows the Terms on the page. */
const END_SLACK = 160;

type Props = {
  title: string;
  onAgreed: () => void;
  /** Present inside onboarding (steps back to Welcome); absent at the app-start gate. */
  onBack?: () => void;
};

/**
 * Clickwrap consent: the Terms fill the page and the buttons come after their last line, so Agree
 * only works once they have been scrolled through. The Privacy Policy is one tap away, nothing is
 * pre-ticked, and nothing else in the app is reachable until the user agrees. Agreeing here is not
 * consent to any permission: those keep their own disclosures.
 */
export function ConsentScreen({ title, onAgreed, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const { open, viewer } = useLegalViewer();
  const [state, setState] = useState<ConsentUiState>('review');
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // Stays true once reached, including after the decline notice or the Privacy Policy.
  const [readToEnd, setReadToEnd] = useState(false);

  // The privacy link and buttons follow the Terms and are taller than this, so getting this close
  // to the bottom of the page means the last line of the Terms has been on screen.
  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = nativeEvent;
    if (hasScrolledToEnd(contentOffset.y, layoutMeasurement.height, contentSize.height, END_SLACK)) setReadToEnd(true);
  };

  const send = useCallback((event: ConsentEvent) => setState(current => consentTransition(current, event).state), []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (state === 'declined') send('back');
      else onBack?.();
      return true; // consumed: back can never skip the agreement
    });
    return () => subscription.remove();
  }, [state, onBack, send]);

  const agree = async () => {
    if (!readToEnd || saving || consentTransition(state, 'agree').effect !== 'save') return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await saveConsent();
      send('agree');
      onAgreed();
    } catch (error) {
      warn('Failed to save legal consent:', error);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  if (state === 'declined') {
    return (
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 26, paddingBottom: insets.bottom + 32 }]}>
          <View style={styles.content}>
            <Text accessibilityRole="header" style={styles.declineText}>
              You need to agree to use ScaleUp. Nothing has been collected or saved.
            </Text>
            <View style={styles.actions}>
              <PillButton label="Review again" onPress={() => send('reviewAgain')} />
              {Platform.OS === 'android' ? (
                <PillButton kind="text" label="Close app" onPress={() => BackHandler.exitApp()} />
              ) : null}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
      <View style={styles.headerBar}>
        <View style={styles.header}>
          {onBack ? <BackButton onPress={onBack} /> : null}
          <View style={styles.headerText}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {!readToEnd ? (
              <Text accessibilityLiveRegion="polite" style={styles.hint}>Scroll to the end of the Terms to continue.</Text>
            ) : null}
          </View>
        </View>
      </View>

      <ScrollView
        testID="consent-terms"
        style={styles.page}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 16 }]}
        scrollEventThrottle={16}
        onScroll={onScroll}
      >
        <View style={styles.content}>
          <Text style={styles.body}>
            ScaleUp works on your device and keeps your data there. To use it, please read and agree to:
          </Text>
          <LegalBlocks page="terms" />
        </View>
        <View style={[styles.content, styles.agreement]}>
          <Pressable accessibilityRole="link" accessibilityLabel="Privacy Policy" onPress={() => open('privacy')} style={styles.linkRow}>
            <Text style={styles.link}>Read the Privacy Policy</Text>
          </Pressable>
          <Text style={styles.small}>
            By tapping Agree and continue you agree to the Terms of Service and Privacy Policy, and confirm you are 13 or over.
          </Text>
          {saveFailed ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>Could not save your choice. Try again.</Text>
          ) : null}
          <View style={styles.buttons}>
            <PillButton label="Agree and continue" disabled={!readToEnd || saving} onPress={() => void agree()} />
            <PillButton kind="text" label="I don't agree" onPress={() => send('decline')} />
          </View>
        </View>
      </ScrollView>
      {viewer}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1, alignItems: 'center' },
  content: { width: '100%', maxWidth: layout.contentMaxWidth, paddingHorizontal: layout.horizontalPadding },
  headerBar: {
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.14)',
  },
  header: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    paddingHorizontal: layout.horizontalPadding,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerText: { flex: 1 },
  title: { color: colors.ink, ...typography.heading, fontWeight: '600' },
  declineText: { color: colors.ink, ...typography.heading, fontWeight: '600' },
  page: { flex: 1 },
  body: { marginTop: 16, marginBottom: 20, color: colors.muted, ...typography.body },
  agreement: { marginTop: 24 },
  linkRow: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  link: { color: colors.pine, ...typography.body, fontWeight: '600', textDecorationLine: 'underline' },
  small: { color: colors.muted, ...typography.label, textAlign: 'center' },
  hint: { color: colors.muted, ...typography.caption },
  error: { marginTop: 6, color: colors.rewardAmber, ...typography.label, fontWeight: '600', textAlign: 'center' },
  buttons: { marginTop: 14, gap: 4 },
  actions: { marginTop: 28, gap: 8 },
});
