/// <reference types="node" />
// Legal pages and the agreement gate. Always: generated files are fresh, headings match between
// the app and the hosted pages, the consent rules hold, "Project ScaleUp" is gone from
// user-facing files. Under RELEASE=1 (store builds): no [PLACEHOLDER] or warning sign remains.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { LEGAL_DOCS } from '../src/config/legalContent.generated';
import {
  CONSENT_TITLE_FIRST,
  CONSENT_TITLE_UPDATED,
  consentTransition,
  deriveTermsVersion,
  evaluateConsentGate,
  hasScrolledToEnd,
  parseConsentRecord,
  serializeConsentRecord,
  type ConsentEvent,
  type ConsentUiState,
} from '../src/domain/legalConsent';
import { LEGAL_SLUGS, PLACEHOLDER_PATTERN, loadDocs, spansText, staleFiles } from './build-legal';

const release = process.env.RELEASE === '1' || process.env.RELEASE === 'true';
const read = (path: string) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

// 1. Generated files are up to date.
assert.deepEqual(staleFiles(), [], 'generated legal files are stale: run npm run build:legal');
console.log('PASS generated HTML and src/config/legalContent.generated.ts match docs/legal/*.md');

// 2. Same section headings in the markdown, the in-app content and the hosted HTML.
function htmlHeadings(html: string): string[] {
  return [...html.matchAll(/<h([123])[^>]*>(.*?)<\/h\1>/g)].map(match =>
    'h' + match[1] + ' ' + match[2].replace(/<[^>]+>/g, '').replace(/⚠ /g, '')
      .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
}
for (const doc of loadDocs()) {
  const fromMarkdown = read(join('docs/legal', doc.slug + '.md')).split('\n')
    .flatMap(line => { const m = /^(#{1,3}) (.+)$/.exec(line); return m ? ['h' + m[1].length + ' ' + m[2].replace(/\*\*/g, '')] : []; });
  const inApp = LEGAL_DOCS[doc.slug as keyof typeof LEGAL_DOCS].blocks
    .flatMap(block => block.type === 'h1' || block.type === 'h2' || block.type === 'h3' ? [block.type + ' ' + spansText(block.spans)] : []);
  const hosted = htmlHeadings(read(join('docs/store/site', doc.slug + '.html')));
  assert(inApp.length > 0, doc.slug + ' has headings');
  assert.deepEqual(inApp, fromMarkdown, doc.slug + ': in-app headings differ from the markdown');
  assert.deepEqual(hosted, inApp, doc.slug + ': hosted HTML headings differ from the in-app headings');
}
console.log('PASS in-app content and hosted HTML have the same section headings');

// 3. Terms version comes from the effective dates.
assert.equal(deriveTermsVersion(['2026-11-01', '2026-10-01']), '2026-11-01');
assert.equal(deriveTermsVersion(['2026-11-01', '[EFFECTIVE DATE]']), 'unreleased');
assert.equal(deriveTermsVersion([]), 'unreleased');
assert(/deriveTermsVersion\(\[\s*LEGAL_DOCS\.terms\.effective,\s*LEGAL_DOCS\.privacy\.effective/.test(read('src/config/legal.ts')), 'TERMS_VERSION derives from the markdown effective dates');
console.log('PASS TERMS_VERSION derives from the front-matter effective dates');

// 4. Consent state machine (pure).
{
  const V = '2026-11-01';
  const record = (version: string) => serializeConsentRecord(version, new Date('2026-11-02T10:00:00Z'), 'android');
  assert.deepEqual(evaluateConsentGate(null, V), { allowed: false, title: CONSENT_TITLE_FIRST, updated: false }, 'no record -> blocked');
  assert.deepEqual(evaluateConsentGate('not json', V), { allowed: false, title: CONSENT_TITLE_FIRST, updated: false }, 'unreadable record -> blocked');
  assert.deepEqual(evaluateConsentGate('{"version":"2026-11-01"}', V), { allowed: false, title: CONSENT_TITLE_FIRST, updated: false }, 'incomplete record -> blocked');
  assert.deepEqual(evaluateConsentGate(record('2026-01-01'), V), { allowed: false, title: CONSENT_TITLE_UPDATED, updated: true }, 'older version -> blocked, "updated" title');
  assert.equal(CONSENT_TITLE_UPDATED, "We've updated our terms");
  assert.equal(CONSENT_TITLE_FIRST, 'Before we start');
  assert.deepEqual(evaluateConsentGate(record(V), V), { allowed: true }, 'current version -> pass');
  assert.deepEqual(parseConsentRecord(record(V)), { version: V, acceptedAt: '2026-11-02T10:00:00.000Z', platform: 'android' });

  const events: ConsentEvent[] = ['agree', 'decline', 'reviewAgain', 'back'];
  const states: ConsentUiState[] = ['review', 'declined', 'agreed'];
  for (const state of states) for (const event of events) {
    const next = consentTransition(state, event);
    if (next.effect === 'save') assert(state === 'review' && event === 'agree', 'only agree from review saves');
    if (event === 'decline') assert.equal(next.effect, 'none', 'decline persists nothing');
    if (event === 'back' && state !== 'agreed') assert.notEqual(next.state, 'agreed', 'back never agrees');
  }
  assert.deepEqual(consentTransition('review', 'agree'), { state: 'agreed', effect: 'save' });
  assert.deepEqual(consentTransition('review', 'decline'), { state: 'declined', effect: 'none' });
  assert.deepEqual(consentTransition('declined', 'agree'), { state: 'declined', effect: 'none' }, 'the decline notice cannot be agreed from');
  assert.deepEqual(consentTransition('declined', 'reviewAgain'), { state: 'review', effect: 'none' });
  assert.deepEqual(consentTransition('declined', 'back'), { state: 'review', effect: 'none' });
  assert.deepEqual(consentTransition('review', 'back'), { state: 'review', effect: 'none' });
  assert.equal(hasScrolledToEnd(0, 400, 3000), false, 'top of the Terms is not read');
  assert.equal(hasScrolledToEnd(2500, 400, 3000), false, 'near the end is not read');
  assert.equal(hasScrolledToEnd(2600, 400, 3000), true, 'end reached');
  assert.equal(hasScrolledToEnd(0, 0, 3000), false, 'unmeasured box');
  assert.equal(hasScrolledToEnd(0, 400, 0), false, 'unmeasured content');
  console.log('PASS consent state machine: blocked without a current record, decline saves nothing, back never bypasses');
}

// 5. Wiring (source checks).
{
  const app = read('App.tsx');
  assert(app.indexOf('<ConsentScreen') > 0 && app.indexOf('<ConsentScreen') < app.indexOf('<HomeScreen'), 'App gates on ConsentScreen before Home');
  assert(app.includes('loadConsentGate()') && app.includes('allowed: false'), 'App fails closed when the record cannot be read');
  const flow = read('src/screens/onboarding/OnboardingFlow.tsx');
  assert(/'welcome', 'consent', 'permissions', 'apps', 'done'/.test(flow) && /'welcome', 'consent', 'apps', 'permissions', 'done'/.test(flow), 'consent sits between welcome and apps/permissions');
  const consent = read('src/screens/onboarding/ConsentStep.tsx');
  for (const text of [
    'ScaleUp works on your device and keeps your data there. To use it, please read and agree to:',
    'By tapping Agree and continue you agree to the Terms of Service and Privacy Policy, and confirm you are 13 or over.',
    'Agree and continue', "I don't agree", 'Review again', 'Close app',
    'You need to agree to use ScaleUp. Nothing has been collected or saved.', 'BackHandler.exitApp()',
  ]) assert(consent.includes(text), 'ConsentStep copy: ' + text);
  assert(/Platform\.OS === 'android'[\s\S]{0,80}Close app/.test(consent), 'Close app is Android only');
  assert(!/checked|Switch|Checkbox/.test(consent), 'no tick box');
  assert(consent.includes('<LegalBlocks page="terms" />') && /disabled=\{!readToEnd/.test(consent) && /if \(!readToEnd/.test(consent), 'Agree waits until the Terms are scrolled to the end');
  const repo = read('src/data/legalConsentRepository.ts');
  assert(/setAppState\(LEGAL_CONSENT_KEY/.test(repo) && !/fetch\(|XMLHttpRequest/.test(repo), 'consent is stored locally only');
  const viewer = read('src/screens/LegalDocumentScreen.tsx');
  assert(!/react-native-webview|fetch\(/.test(viewer), 'viewer is native and offline');
  console.log('PASS consent and viewer wiring');
}

// 6. "Project ScaleUp" must not appear in user-facing files.
{
  const roots = ['src', 'docs/legal', 'docs/store', 'app.json', 'android/app/src/main', 'ios/ProjectScaleUp/Info.plist', 'modules'];
  const textExt = /\.(md|html|ts|tsx|json|xml|plist|swift|kt|strings)$/;
  const skip = /(^|[\\/])(node_modules|build|Pods|\.gradle)([\\/]|$)/;
  const hits: string[] = [];
  const walk = (path: string) => {
    if (!existsSync(path) || skip.test(path)) return;
    if (statSync(path).isDirectory()) { for (const name of readdirSync(path)) walk(join(path, name)); return; }
    if (textExt.test(path) && read(path).includes('Project ScaleUp')) hits.push(path);
  };
  roots.forEach(walk);
  assert.deepEqual(hits, [], 'the app is called "ScaleUp", never "Project ScaleUp": ' + hits.join(', '));
  console.log('PASS no "Project ScaleUp" in user-facing files');
}

// 7. Unfilled placeholders (release only).
{
  const files = [
    ...LEGAL_SLUGS.map(slug => join('docs/legal', slug + '.md')),
    ...['index', ...LEGAL_SLUGS].map(name => join('docs/store/site', name + '.html')),
  ];
  const problems = files.flatMap(file => {
    const text = read(file);
    const found = [...new Set(text.match(PLACEHOLDER_PATTERN) ?? [])];
    return (text.includes('⚠') ? [file + ': contains a warning sign'] : []).concat(found.length ? [file + ': ' + found.join(' ')] : []);
  });
  if (release) {
    assert.deepEqual(problems, [], 'unfilled placeholders remain (RELEASE)');
    console.log('PASS no placeholders remain (RELEASE)');
  } else {
    console.log('NOTE ' + problems.length + ' file(s) still hold placeholders (enforced under RELEASE=1):\n  ' + problems.join('\n  '));
  }
}
