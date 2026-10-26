import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '../../components/AppText';
import { PillButton } from '../../components/settingsGuide/PillButton';
import { saveConsent } from '../../data/legalConsentRepository';
import { type LegalPage } from '../../config/legal';
import { consentTransition, type ConsentEvent, type ConsentUiState } from '../../domain/legalConsent';
import { warn } from '../../domain/releaseLog';
import { colors, layout } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import { useLegalViewer } from '../LegalDocumentScreen';
import { BackButton } from './DoneStep';

type Props = {
  title: string;
  onAgreed: () => void;
  /** Present inside onboarding (steps back to Welcome); absent at the app-start gate. */
  onBack?: () => void;
};

const ROWS: { page: LegalPage; label: string }[] = [
  { page: 'terms', label: 'Terms of Service' },
  { page: 'privacy', label: 'Privacy Policy' },
];

/**
 * Clickwrap consent: both documents are one tap away, nothing is pre-ticked, and nothing else
 * in the app is reachable until the user agrees. Agreeing here is not consent to any
 * permission: those keep their own disclosures.
 */
export function ConsentScreen({ title, onAgreed, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const { open, viewer } = useLegalViewer();
  const [state, setState] = useState<ConsentUiState>('review');
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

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
    if (saving || consentTransition(state, 'agree').effect !== 'save') return;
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
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 26, paddingBottom: insets.bottom + 32 }]}
      >
        <View style={styles.content}>
          {onBack ? <BackButton onPress={onBack} /> : null}
          <Text accessibilityRole="header" style={[styles.title, onBack && styles.titleBelowBack]}>{title}</Text>
          <Text style={styles.body}>
            ScaleUp works on your device and keeps your data there. To use it, please read and agree to:
          </Text>
          <View style={styles.rows}>
            {ROWS.map(row => (
              <Pressable
                key={row.page}
                accessibilityRole="link"
                accessibilityLabel={row.label}
                onPress={() => open(row.page)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <Text style={styles.rowLabel}>{row.label}</Text>
                <Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}>
                  <Path d="M9 5l7 7-7 7" fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </Pressable>
            ))}
          </View>
          <Text style={styles.small}>
            By tapping Agree and continue you agree to the Terms of Service and Privacy Policy, and confirm you are 13 or over.
          </Text>
          {saveFailed ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>Could not save your choice. Try again.</Text>
          ) : null}
          <View style={styles.actions}>
            <PillButton label="Agree and continue" disabled={saving} onPress={() => void agree()} />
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
  title: { color: colors.ink, ...typography.title, fontWeight: '600' },
  titleBelowBack: { marginTop: 24 },
  declineText: { color: colors.ink, ...typography.heading, fontWeight: '600' },
  body: { marginTop: 16, color: colors.muted, ...typography.subheading },
  rows: { marginTop: 24, gap: 12 },
  row: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: colors.module,
  },
  rowLabel: { flex: 1, color: colors.ink, ...typography.subheading, fontWeight: '600' },
  pressed: { opacity: 0.7 },
  small: { marginTop: 24, color: colors.muted, ...typography.body },
  error: { marginTop: 16, color: colors.rewardAmber, ...typography.body, fontWeight: '600' },
  actions: { marginTop: 28, gap: 8 },
});
