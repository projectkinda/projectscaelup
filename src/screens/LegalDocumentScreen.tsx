import { useCallback, useState, type ReactElement } from 'react';
import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InlineText, Text } from '../components/AppText';
import { legalUrl, type LegalPage } from '../config/legal';
import { LEGAL_DOCS, type LegalBlock, type LegalSpan } from '../config/legalContent.generated';
import { colors, layout } from '../theme/tokens';
import { fontFamilies, typography } from '../theme/typography';
import { BackButton } from './onboarding/DoneStep';

function Spans({ spans }: { spans: readonly LegalSpan[] }) {
  return (
    <>
      {spans.map((span, index) => (
        <InlineText
          key={index}
          style={span.bold ? { fontFamily: fontFamilies.semibold, color: colors.ink } : undefined}
        >
          {span.text}
        </InlineText>
      ))}
    </>
  );
}

function Block({ block }: { block: LegalBlock }) {
  if (block.type === 'ul') {
    return (
      <View style={styles.list}>
        {block.items.map((item, index) => (
          <View key={index} style={styles.bulletRow}>
            <Text style={styles.bulletMark}>{'•'}</Text>
            <Text selectable style={[styles.body, styles.bulletText]}><Spans spans={item} /></Text>
          </View>
        ))}
      </View>
    );
  }
  const style = { h1: styles.h1, h2: styles.h2, h3: styles.h3, p: styles.body }[block.type];
  return (
    <Text selectable accessibilityRole={block.type === 'p' ? undefined : 'header'} style={style}>
      <Spans spans={block.spans} />
    </Text>
  );
}

/** The document's text, for any scroll container. */
export function LegalBlocks({ page }: { page: LegalPage }) {
  return <>{LEGAL_DOCS[page].blocks.map((block, index) => <Block key={index} block={block} />)}</>;
}

type Props = { page: LegalPage; onClose: () => void };

/** A legal document rendered natively from the generated content: no WebView, no network. */
export function LegalDocumentScreen({ page, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const doc = LEGAL_DOCS[page];
  const online = legalUrl(page);

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerInner}>
          <BackButton onPress={onClose} />
          <View style={styles.headerText}>
            <Text accessibilityRole="header" numberOfLines={2} style={styles.headerTitle}>{doc.title}</Text>
            <Text style={styles.headerSub}>{'Effective ' + doc.effective}</Text>
          </View>
        </View>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 40 }]}
      >
        <View style={styles.content}>
          <LegalBlocks page={page} />
          {online ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="View online"
              hitSlop={8}
              onPress={() => { void Linking.openURL(online); }}
              style={styles.online}
            >
              <Text style={styles.onlineText}>View online</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

/** Full-screen viewer. Android back (onRequestClose) returns to the screen underneath. */
export function LegalDocumentModal({ page, onClose }: { page: LegalPage | null; onClose: () => void }) {
  return (
    <Modal
      visible={page !== null}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {page ? <LegalDocumentScreen page={page} onClose={onClose} /> : null}
    </Modal>
  );
}

/** `open('privacy')` shows the viewer; render `viewer` once anywhere in the calling screen. */
export function useLegalViewer(): { open: (page: LegalPage) => void; viewer: ReactElement } {
  const [page, setPage] = useState<LegalPage | null>(null);
  const close = useCallback(() => setPage(null), []);
  return { open: setPage, viewer: <LegalDocumentModal page={page} onClose={close} /> };
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    alignItems: 'center',
    paddingBottom: 12,
    paddingHorizontal: layout.horizontalPadding,
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.14)',
  },
  headerInner: { width: '100%', maxWidth: layout.contentMaxWidth, flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1 },
  headerTitle: { color: colors.ink, ...typography.subheading, fontWeight: '600' },
  headerSub: { color: colors.muted, ...typography.caption },
  scroll: { alignItems: 'center', paddingTop: 20 },
  content: { width: '100%', maxWidth: layout.contentMaxWidth, paddingHorizontal: layout.horizontalPadding },
  h1: { color: colors.ink, ...typography.title, fontWeight: '600', marginBottom: 8 },
  h2: { color: colors.ink, ...typography.heading, fontWeight: '600', marginTop: 28, marginBottom: 6 },
  h3: { color: colors.ink, ...typography.subheading, fontWeight: '600', marginTop: 20, marginBottom: 4 },
  body: { color: colors.ink, ...typography.body, marginTop: 10 },
  list: { marginTop: 6 },
  bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  bulletMark: { color: colors.muted, ...typography.body, marginTop: 10 },
  bulletText: { flex: 1 },
  online: { marginTop: 32, minHeight: 44, justifyContent: 'center' },
  onlineText: { color: colors.pine, ...typography.body, fontWeight: '600', textDecorationLine: 'underline' },
});
