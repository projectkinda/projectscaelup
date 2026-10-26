// Renders the consent screen, the decline notice and the legal document viewer at 360x640 and
// font scale 1 and 1.3, and checks what a person would notice: both links visible above the
// buttons, nothing pre-ticked, no sideways scroll, decline saves nothing, back never agrees,
// "Close app" on Android only, every document heading present in the viewer.
//
//   node scripts/consent-ui-preview.cjs          build .artifacts/consent-ui/review.html and run it in headless Chrome
//   node scripts/consent-ui-preview.cjs --build  build only (open the file yourself)
//
// The review page stays under .artifacts (ignored by git). Nothing is published or committed.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const esbuild = require('esbuild');

const out = path.join(process.cwd(), '.artifacts', 'consent-ui');
fs.mkdirSync(out, { recursive: true });

// Reuse the react-native-web shim the other previews share.
const shared = fs.readFileSync('scripts/app-rules-ui-preview.cjs', 'utf8');
let native = Function(
  shared.slice(shared.indexOf('const native='), shared.indexOf('const repo=')) + 'return native',
)();
native += `
export const BackHandler={addEventListener:(_,fn)=>{window.backListeners.add(fn);return{remove:()=>window.backListeners.delete(fn)}},exitApp:()=>{window.review.exited++}};
export const Linking={openURL:async url=>{window.review.opened.push(url)}};`;
// The viewer's Modal reports its Android-back handler so the check can press it.
native = native.replace('const Modal=({visible=true,children,onRequestClose,...props})=>visible?',
  'const Modal=({visible=true,children,onRequestClose,...props})=>(window.review.modalClose=visible?onRequestClose:null,visible)?');

const entry = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { ScaleContext } from 'react-native';
import { ConsentScreen } from './src/screens/onboarding/ConsentStep';
import { LegalDocumentScreen } from './src/screens/LegalDocumentScreen';
import { LEGAL_DOCS } from './src/config/legalContent.generated';
import { CONSENT_TITLE_FIRST, CONSENT_TITLE_UPDATED } from './src/domain/legalConsent';

let root, checks = 0, failures = [], cases = [], current = '';
const wait = (ms = 40) => new Promise(r => setTimeout(r, ms));
const stage = () => document.getElementById('stage');
const text = () => (stage() ? stage().textContent : '');
const rect = el => el.getBoundingClientRect();
const byLabel = label => stage().querySelector('[aria-label="' + label + '"]');
const assert = (ok, msg) => { checks++; if (!ok) failures.push(current + ': ' + msg + ' | on screen: ' + text().replace(/\\s+/g, ' ').slice(0, 140)); };
const pressBack = () => { let handled = false; for (const fn of [...window.backListeners].reverse()) { if (fn()) { handled = true; break; } } return handled; };

function snapshot() {
  const el = document.createElement('section');
  el.dataset.case = current;
  el.style.cssText = 'position:relative;width:360px;height:640px;margin-bottom:16px;overflow:hidden';
  el.innerHTML = stage().innerHTML;
  document.getElementById('snapshots').appendChild(el);
  cases.push(current);
}

async function mount(element, scale) {
  if (root) { root.unmount(); await wait(); }
  stage().innerHTML = '<div id="mount" style="position:absolute;inset:0;display:flex;flex-direction:column"></div><div id="modal-root"></div>';
  root = createRoot(document.getElementById('mount'));
  root.render(<ScaleContext.Provider value={scale}>{element}</ScaleContext.Provider>);
  await wait(80);
}
const click = async el => { el.click(); await wait(); };
const scroller = () => [...stage().querySelectorAll('div')].find(el => el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY));
const noSideways = () => [...stage().querySelectorAll('div')].every(el => el.scrollWidth <= el.clientWidth + 1);

async function run() {
  await document.fonts.load('32px GeistSemiBold');
  await document.fonts.load('16px Geist');
  await document.fonts.ready;
  for (const scale of [1, 1.3]) for (const platform of ['android', 'ios']) {
    const tag = platform + '@' + scale;
    window.review.platform = platform;

    // Consent screen
    for (const [name, title, onBack] of [['gate', CONSENT_TITLE_FIRST], ['updated', CONSENT_TITLE_UPDATED], ['flow', CONSENT_TITLE_FIRST, () => { window.review.backed++; }]]) {
      current = 'consent-' + name + '-' + tag;
      window.review.saved = 0; window.review.agreed = 0; window.review.backed = 0;
      await mount(<ConsentScreen title={title} onAgreed={() => { window.review.agreed++; }} onBack={onBack} />, scale);
      assert(text().includes(title), 'title shown');
      assert(text().includes('ScaleUp works on your device and keeps your data there. To use it, please read and agree to:'), 'body copy');
      const terms = byLabel('Terms of Service'), privacy = byLabel('Privacy Policy'), agree = byLabel('Agree and continue'), disagree = byLabel("I don't agree");
      assert(terms && privacy && agree && disagree, 'both links and both buttons exist');
      assert(rect(terms).height >= 48 && rect(privacy).height >= 48, 'rows are large tap targets');
      assert(rect(terms).bottom <= rect(agree).top && rect(privacy).bottom <= rect(agree).top, 'links sit above the agree button');
      assert(rect(terms).top >= 0 && rect(privacy).bottom <= 640, 'both links visible without scrolling');
      assert(!stage().querySelector('input[type=checkbox], [role=checkbox], [role=switch]'), 'no pre-ticked box');
      assert(text().includes('confirm you are 13 or over.'), 'age sentence');
      assert(noSideways(), 'no sideways scroll');
      if (name === 'flow') assert(!!byLabel('Back'), 'flow shows the back chevron'); else assert(!byLabel('Back'), 'gate has no back chevron');
      snapshot();

      // Opening a document and returning lands back on consent
      await click(terms);
      assert(typeof window.review.modalClose === 'function', 'viewer opened as a modal');
      assert(document.getElementById('modal-root').textContent.includes('Terms of Service'), 'Terms shown');
      window.review.modalClose();
      await wait();
      assert(!window.review.modalClose && !!byLabel('Agree and continue'), 'Android back from the viewer returns to consent');
      assert(window.review.saved === 0 && window.review.agreed === 0, 'viewing a document agrees to nothing');

      // Back never bypasses
      assert(pressBack() === true, 'hardware back is consumed');
      assert(window.review.saved === 0 && window.review.agreed === 0, 'back saves nothing');
      assert(window.review.backed === (name === 'flow' ? 1 : 0), 'back only steps to Welcome inside onboarding');

      // Decline
      await click(byLabel("I don't agree"));
      assert(text().includes('You need to agree to use ScaleUp. Nothing has been collected or saved.'), 'decline copy');
      assert(!!byLabel('Review again'), 'Review again');
      assert(!!byLabel('Close app') === (platform === 'android'), 'Close app on Android only');
      assert(!byLabel('Agree and continue') && window.review.saved === 0, 'decline saves nothing and offers no agree');
      assert(noSideways(), 'decline: no sideways scroll');
      if (name === 'gate') snapshot();
      if (platform === 'android') { await click(byLabel('Close app')); assert(window.review.exited >= 1, 'Close app exits'); }
      assert(pressBack() === true, 'back is consumed on the decline notice');
      await wait();
      assert(!!byLabel('Agree and continue'), 'back from the decline notice returns to review');
      await click(byLabel("I don't agree"));
      await click(byLabel('Review again'));
      assert(!!byLabel('Agree and continue'), 'Review again returns to review');

      // Agree
      await click(byLabel('Agree and continue'));
      await wait(60);
      assert(window.review.saved === 1 && window.review.agreed === 1, 'agree saves once and continues');
    }

    // Viewer
    for (const page of ['terms', 'privacy', 'support']) {
      current = 'viewer-' + page + '-' + tag;
      const doc = LEGAL_DOCS[page];
      let closed = 0;
      await mount(<LegalDocumentScreen page={page} onClose={() => { closed++; }} />, scale);
      assert(text().includes(doc.title) && text().includes('Effective ' + doc.effective), 'title and effective date');
      assert(!!byLabel('Back') && !!stage().querySelector('[data-testid=back-chevron]'), 'shared back chevron');
      const heads = doc.blocks.filter(b => b.type !== 'p' && b.type !== 'ul').map(b => b.spans.map(s => s.text).join(''));
      assert(heads.every(h => text().includes(h)), 'every heading rendered (' + heads.length + ')');
      assert(!text().includes('View online'), 'View online hidden while url is null');
      assert(noSideways(), 'no sideways scroll');
      const scrollEl = scroller();
      assert(!!scrollEl, 'body scrolls');
      const header = byLabel('Back').getBoundingClientRect();
      if (scrollEl) { scrollEl.scrollTop = scrollEl.scrollHeight; await wait(); assert(rect(byLabel('Back')).top === header.top, 'back chevron stays put while scrolling'); }
      assert(stage().querySelector('[data-selectable], span, div') && true, 'rendered');
      if (page === 'terms' || (scale === 1.3 && platform === 'android')) snapshot();
      await click(byLabel('Back'));
      assert(closed === 1, 'chevron closes');
    }
  }
  const el = document.createElement('pre');
  el.id = 'result';
  el.textContent = JSON.stringify({ checks, cases, failures });
  document.body.appendChild(el);
}
run().catch(error => {
  const el = document.createElement('pre');
  el.id = 'result';
  el.textContent = JSON.stringify({ checks, current, failures: [...failures, error.stack] });
  document.body.appendChild(el);
});
`;

const plugins = [{
  name: 'preview',
  setup(build) {
    const mock = (filter, name, contents) => {
      build.onResolve({ filter }, () => ({ path: name, namespace: 'preview' }));
      build.onLoad({ filter: new RegExp('^' + name + '$'), namespace: 'preview' }, () => ({
        contents, loader: 'tsx', resolveDir: process.cwd(),
      }));
    };
    mock(/^react-native$/, 'native', native);
    mock(/^react-native-safe-area-context$/, 'safe', 'export const useSafeAreaInsets=()=>({top:24,bottom:24,left:0,right:0});');
    mock(/^react-native-svg$/, 'svg',
      "import React from'react';const make=tag=>({children,accessible,accessibilityElementsHidden,importantForAccessibility,testID,...props})=>React.createElement(tag,{'data-testid':testID,...props},children);export default make('svg');export const Path=make('path');");
    mock(/releaseLog$/, 'releaseLog', 'export const warn=()=>{};export const debug=()=>{};');
    mock(/legalConsentRepository$/, 'consentRepo',
      'export const saveConsent=async()=>{window.review.saved++};export const loadConsentRecord=async()=>null;export const loadConsentGate=async()=>({allowed:false,title:"Before we start",updated:false});');
  },
}];

(async () => {
  const bundle = (await esbuild.build({
    stdin: { contents: entry, loader: 'tsx', resolveDir: process.cwd() },
    bundle: true, write: false, platform: 'browser', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"', __DEV__: 'false' }, plugins,
  })).outputFiles[0].text;
  const fonts = ['Geist-Regular.ttf', 'Geist-SemiBold.ttf'].map((name, i) =>
    `@font-face{font-family:'${i ? 'GeistSemiBold' : 'Geist'}';src:url(data:font/ttf;base64,${fs.readFileSync('src/assets/fonts/' + name).toString('base64')})}`).join('');
  const html = `<!doctype html><meta charset="utf-8"><style>${fonts}body{margin:0;background:#121212}#stage{position:relative;width:360px;height:640px;overflow:hidden}</style><div id="stage"></div><div id="snapshots"></div><script>window.global=window;window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),16);window.cancelAnimationFrame=id=>clearTimeout(id);window.review={platform:'android',saved:0,agreed:0,backed:0,exited:0,opened:[],modalClose:null};window.backListeners=new Set();${bundle.replaceAll('</script', '<\\/script')}</script>`;
  const file = path.join(out, 'review.html');
  fs.writeFileSync(file, html);
  console.log(file);
  if (process.argv.includes('--build')) return;

  const chrome = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium',
  ].find(p => p && fs.existsSync(p));
  if (!chrome) { console.log('No Chrome found; open the file above in a browser and read #result.'); return; }
  const run = spawnSync(chrome, [
    '--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--no-first-run',
    '--user-data-dir=' + path.join(out, 'profile'), '--window-size=360,640',
    '--virtual-time-budget=120000', '--dump-dom', 'file:///' + file.replace(/\\/g, '/'),
  ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const match = /<pre id="result">([\s\S]*?)<\/pre>/.exec(run.stdout || '');
  if (!match) { console.error('No result from the page.', run.stderr); process.exitCode = 1; return; }
  const result = JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  console.log(`${result.checks} checks, ${result.cases?.length ?? 0} screens, ${result.failures.length} failures`);
  for (const failure of result.failures) console.log(' - ' + failure);
  if (result.failures.length) process.exitCode = 1;
})().catch(error => { console.error(error); process.exitCode = 1; });
