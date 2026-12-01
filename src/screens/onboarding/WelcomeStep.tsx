import { typography } from '../../theme/typography';
import { Text } from '../../components/AppText';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PillButton } from '../../components/settingsGuide/PillButton';
import { colors, layout } from '../../theme/tokens';
import { DeskIllustration, LockedAppIllustration, TimerIllustration } from './IntroIllustrations';

type WelcomeStepProps = {
  onContinue: () => void;
};

const PAGES = [
  {
    Illustration: TimerIllustration,
    title: 'Sit down. Stay put.',
    body: 'Start a timer for the work in front of you. Finished sessions add to your tally.',
  },
  {
    Illustration: DeskIllustration,
    title: 'Stay at your desk.',
    body: "While a session runs, the camera checks you're still there. It's checked on your phone, and nothing is kept or sent.",
  },
  {
    Illustration: LockedAppIllustration,
    title: 'Apps get locked.',
    body: 'The app notices when you open apps that pull you away. Those apps are locked afterwards.',
  },
];

/** The three illustrated intro pages. Swipe or tap Next; Android back goes one page back. */
export function WelcomeStep({ onContinue }: WelcomeStepProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const pager = useRef<ScrollView>(null);
  const last = page === PAGES.length - 1;
  const art = Math.round(Math.min(280, width - 64, height * 0.34));

  const show = useCallback((index: number) => {
    setPage(index);
    pager.current?.scrollTo({ x: index * width, animated: true });
  }, [width]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page === 0) return false;
      show(page - 1);
      return true;
    });
    return () => subscription.remove();
  }, [page, show]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 12 }]}>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        style={styles.pager}
        onMomentumScrollEnd={event => setPage(Math.round(event.nativeEvent.contentOffset.x / width))}
      >
        {PAGES.map(({ Illustration, title, body }, index) => (
          <ScrollView
            key={title}
            testID={'intro-page-' + index}
            style={{ width }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.pageContent}
            accessibilityElementsHidden={index !== page}
            importantForAccessibility={index === page ? 'auto' : 'no-hide-descendants'}
          >
            <View style={styles.content}>
              <View style={styles.art}><Illustration size={art} /></View>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
              <Text style={styles.body}>{body}</Text>
            </View>
          </ScrollView>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View accessible accessibilityLabel={'Page ' + (page + 1) + ' of ' + PAGES.length} style={styles.dots}>
          {PAGES.map((item, index) => <View key={item.title} style={[styles.dot, index === page && styles.dotActive]} />)}
        </View>
        <PillButton label={last ? 'Get started' : 'Next'} onPress={() => (last ? onContinue() : show(page + 1))} />
      </View>
    </View>
  );
}

export function PrimaryBar({
  label,
  disabled = false,
  onPress,
  bottomInset,
  inline = false,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
  bottomInset: number;
  inline?: boolean;
}) {
  return (
    <View style={[styles.bottomBar, inline && { position: 'relative' }, { paddingBottom: bottomInset + 18 }]}>
      {/* Flat: a faded button with Android elevation draws its shadow through itself. */}
      <View style={styles.primary}>
        <PillButton label={label} disabled={disabled} onPress={onPress} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  pager: { flex: 1 },
  pageContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  content: { width: '100%', maxWidth: layout.contentMaxWidth, paddingHorizontal: layout.horizontalPadding + 8 },
  art: { alignItems: 'center', marginBottom: 32 },
  title: { color: colors.ink, ...typography.title, fontWeight: '600', textAlign: 'center' },
  body: { marginTop: 14, color: colors.muted, ...typography.subheading, textAlign: 'center' },
  footer: { width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center', paddingHorizontal: layout.horizontalPadding, gap: 16 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.panelTop },
  dotActive: { width: 24, backgroundColor: colors.ink },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: layout.horizontalPadding,
    paddingTop: 14,
    backgroundColor: colors.background,
  },
  primary: { width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center' },
});
