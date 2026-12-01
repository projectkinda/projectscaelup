import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '../../components/AppText';
import { PillButton } from '../../components/settingsGuide/PillButton';
import { type RequiredPermissionStatus } from '../../domain/onboardingState';
import { APP_NAME } from '../../domain/settingsGuideConfig';
import { colors, layout } from '../../theme/tokens';
import { typography } from '../../theme/typography';
import { useLegalViewer } from '../LegalDocumentScreen';
import { BackButton } from './DoneStep';
import { PermissionHero } from './PermissionHero';

export type PermissionKind = 'camera' | 'accessibility' | 'overlay' | 'screenTime';
type PageId = PermissionKind | 'away';

type PermissionsHubProps = {
  mode: 'onboarding' | 'gate';
  status: RequiredPermissionStatus;
  onBack?: () => void;
  /** Opens the existing flow: disclosure and guided steps, or the pre-prompt screen. */
  onOpenStep: (permission: PermissionKind) => void;
  /** Shows the system camera pop-up straight from the camera page. */
  onAllowCamera?: () => void;
  onContinue?: () => void;
  /** Optional away-time tracking: its page exists only when it can be answered. */
  awayOn?: boolean;
  awaySaving?: boolean;
  awaySaveFailed?: boolean;
  onAnswerAway?: (enable: boolean) => Promise<boolean>;
};

const REQUIRED: PermissionKind[] =
  Platform.OS === 'ios' ? ['camera', 'screenTime'] : ['camera', 'accessibility', 'overlay'];

const COPY: Record<PageId, { title: string; body: string; how?: string }> = {
  camera: { title: 'Stay at your desk', body: "Allow the camera so ScaleUp can check you're there. Frames stay on your phone." },
  accessibility: {
    title: 'Catch distractions',
    body: 'Accessibility lets ScaleUp notice when you open the apps you picked.',
    how: `Find Downloaded apps (or Installed apps), tap ${APP_NAME} and switch it on.`,
  },
  overlay: {
    title: 'Lock what pulls you away',
    body: 'Display over other apps lets ScaleUp show its lock screen on top of locked apps.',
    how: `Find ${APP_NAME} in the list and switch it on.`,
  },
  screenTime: { title: 'Lock what pulls you away', body: 'Screen Time lets ScaleUp notice and lock the apps you pick. Apple keeps your picks private.' },
  away: {
    title: 'See your time away',
    body: 'ScaleUp records when your flagged apps are used on this phone, so it can show how long you stay away from them after a session. It needs Accessibility to be on.',
  },
};

const ACTION: Record<PermissionKind, string> = {
  camera: 'Allow camera',
  accessibility: 'Set up Accessibility',
  overlay: 'Set up Display over other apps',
  screenTime: 'Allow Screen Time',
};

const AWAY_FACTS = [
  'Only the apps you flagged are recorded.',
  'Records stay on this phone, and old ones are deleted after 30 days.',
  'Turning it off in Settings deletes them.',
];

// Android stacks its choices; iPhone offers two.
export function PermissionsHub({
  mode,
  status,
  onBack,
  onOpenStep,
  onAllowCamera,
  onContinue,
  awayOn = false,
  awaySaving = false,
  awaySaveFailed = false,
  onAnswerAway,
}: PermissionsHubProps) {
  const insets = useSafeAreaInsets();
  const { open, viewer } = useLegalViewer();
  const offerAway = mode === 'onboarding' && Boolean(onAnswerAway);
  const pages: PageId[] = offerAway ? [...REQUIRED, 'away'] : REQUIRED;

  // Open on the first thing still off; when all are on, on the last page.
  const [index, setIndex] = useState(() => {
    const pending = REQUIRED.findIndex(id => !status[id]);
    return pending >= 0 ? pending : pages.length - 1;
  });
  const page = pages[Math.min(index, pages.length - 1)];
  const done = page === 'away' ? awayOn : status[page];
  const last = index >= pages.length - 1;

  const back = index > 0 ? () => setIndex(index - 1) : onBack;
  const next = () => (last ? onContinue?.() : setIndex(index + 1));

  // Android back walks back a page. At the app-start gate there is nowhere further to go.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back?.();
      return true;
    });
    return () => subscription.remove();
  }, [back]);

  // Only on the change from off to on, so going back to a finished page doesn't bounce forward.
  const seen = useRef({ page, done });
  useEffect(() => {
    const before = seen.current;
    seen.current = { page, done };
    if (page === 'away' || before.page !== page || before.done || !done) return;
    const pending = REQUIRED.findIndex(id => !status[id]);
    if (pending >= 0) setIndex(pending);
    else if (offerAway) setIndex(pages.length - 1);
    else if (mode === 'onboarding') onContinue?.();
  }, [page, done]);

  const answerAway = async (enable: boolean) => {
    if (await onAnswerAway?.(enable)) onContinue?.();
  };

  const allow = () => {
    if (page === 'away') return;
    if (page === 'camera' && onAllowCamera) onAllowCamera();
    else onOpenStep(page);
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 12 }]}>
      <View style={styles.column}>
        <View style={styles.topRow}>
          {back ? <BackButton onPress={back} /> : null}
          <View accessible accessibilityLabel={`Page ${index + 1} of ${pages.length}`} style={styles.progress}>
            {pages.map((id, position) => (
              <View key={id} style={[styles.progressPart, position <= index && styles.progressDone]} />
            ))}
          </View>
        </View>
      </View>

      <ScrollView
        key={page}
        testID={'permission-page-' + page}
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.column}>
          <PermissionHero kind={page} ios={Platform.OS === 'ios'} />
          {done ? <Text style={styles.tagOn}>On</Text> : page === 'away' ? <Text style={styles.tag}>Optional</Text> : null}
          <Text accessibilityRole="header" style={[styles.title, (done || page === 'away') && styles.titleTagged]}>{COPY[page].title}</Text>
          <Text style={styles.body}>{COPY[page].body}</Text>
          {COPY[page].how ? <Text style={styles.how}>{COPY[page].how}</Text> : null}

          {page === 'away' ? (
            <>
              {AWAY_FACTS.map(fact => <Text key={fact} style={styles.fact}>{fact}</Text>)}
              <Pressable accessibilityRole="link" onPress={() => open('privacy')} style={styles.linkRow}>
                <Text style={styles.link}>Read our Privacy Policy</Text>
              </Pressable>
            </>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.column, styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        {page === 'away' && awaySaveFailed ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>Could not save your choice. Try again.</Text>
        ) : null}
        {done ? (
          mode === 'gate' && last ? null : <PillButton label={last ? 'Continue' : 'Next'} onPress={next} />
        ) : page === 'away' ? (
          <>
            <PillButton label="Turn on" disabled={awaySaving} onPress={() => void answerAway(true)} />
            <PillButton kind="text" label="Not now" onPress={() => void answerAway(false)} />
          </>
        ) : (
          <PillButton
            label={ACTION[page as PermissionKind]}
            onPress={allow}
          />
        )}
        {!done && (page === 'accessibility' || page === 'overlay') ? (
          <Text style={styles.note}>You'll see what it does and agree before Settings opens.</Text>
        ) : null}
      </View>
      {viewer}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', backgroundColor: colors.background },
  column: { width: '100%', maxWidth: layout.contentMaxWidth, paddingHorizontal: layout.horizontalPadding },
  scroll: { flex: 1, alignSelf: 'stretch' },
  scrollContent: { alignItems: 'center', paddingTop: 20, paddingBottom: 16 },
  topRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 16 },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  progressPart: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.panelTop },
  progressDone: { backgroundColor: colors.ink },
  tag: { marginTop: 24, color: colors.muted, ...typography.label, textAlign: 'center' },
  tagOn: { marginTop: 24, color: colors.pine, ...typography.label, fontWeight: '600', textAlign: 'center' },
  title: { marginTop: 24, color: colors.ink, ...typography.metric, fontWeight: '600', textAlign: 'center' },
  titleTagged: { marginTop: 4 },
  body: { marginTop: 12, color: colors.muted, ...typography.body, textAlign: 'center' },
  how: { marginTop: 14, color: colors.ink, ...typography.body, textAlign: 'center' },
  fact: { marginTop: 10, color: colors.muted, ...typography.label, textAlign: 'center' },
  linkRow: { minHeight: 44, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  link: { color: colors.pine, ...typography.body, fontWeight: '600', textDecorationLine: 'underline' },
  footer: { paddingTop: 12, gap: 8 },
  note: { color: colors.muted, ...typography.caption, textAlign: 'center' },
  error: { color: colors.rewardAmber, ...typography.body, textAlign: 'center' },
});
