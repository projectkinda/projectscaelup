// Generates the hosted legal pages and the in-app legal content from docs/legal/*.md.
//   npm run build:legal           writes docs/store/site/*.html and src/config/legalContent.generated.ts
//   npm run build:legal -- --check  fails (exit 1) if any generated file is stale
// The markdown is the only place legal text lives. Never edit the generated files by hand.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export type LegalSpan = { text: string; bold?: true; italic?: true; href?: string };
export type LegalBlock =
  | { type: 'h1' | 'h2' | 'h3' | 'p'; spans: LegalSpan[] }
  | { type: 'ul'; items: LegalSpan[][] };
export type LegalDoc = { slug: string; title: string; effective: string; blocks: LegalBlock[] };

export const LEGAL_SLUGS = ['terms', 'privacy', 'support'] as const;
export const PLACEHOLDER_PATTERN = /\[[A-Z][A-Z0-9 /,&-]*[A-Z0-9]\]/g;

const ROOT = join(__dirname, '..');
const SOURCE_DIR = join(ROOT, 'docs', 'legal');
const SITE_DIR = join(ROOT, 'docs', 'store', 'site');
const GENERATED_TS = join(ROOT, 'src', 'config', 'legalContent.generated.ts');
const APP_NAME = 'ScaleUp';
const INDEX_BLURB =
  'A focus timer that keeps you at your desk and your distracting apps out of reach. Your history stays on your device.';

function parseInline(text: string): LegalSpan[] {
  const spans: LegalSpan[] = [];
  const pattern = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const at = match.index ?? 0;
    // A bare [PLACEHOLDER] is text, not a link: links need a (url) right after.
    if (at > last) spans.push({ text: text.slice(last, at) });
    if (match[1] !== undefined) spans.push({ text: match[1], bold: true });
    else if (match[2] !== undefined) spans.push({ text: match[2], italic: true });
    else spans.push({ text: match[3], href: match[4] });
    last = at + match[0].length;
  }
  if (last < text.length) spans.push({ text: text.slice(last) });
  return spans;
}

export function parseLegalMarkdown(slug: string, source: string): LegalDoc {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  if (lines[0] !== '---') throw new Error(slug + ': missing front matter');
  const end = lines.indexOf('---', 1);
  if (end < 0) throw new Error(slug + ': unterminated front matter');
  const meta: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    const split = line.indexOf(':');
    if (split > 0) meta[line.slice(0, split).trim()] = line.slice(split + 1).trim();
  }
  if (!meta.title || !meta.effective) throw new Error(slug + ': front matter needs title and effective');

  const blocks: LegalBlock[] = [];
  let paragraph: string[] = [];
  let list: LegalSpan[][] | null = null;
  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'p', spans: parseInline(paragraph.join(' ')) });
    if (list) blocks.push({ type: 'ul', items: list });
    paragraph = [];
    list = null;
  };
  for (const raw of lines.slice(end + 1)) {
    const line = raw.trimEnd();
    const heading = /^(#{1,3}) (.+)$/.exec(line);
    const bullet = /^- (.+)$/.exec(line);
    if (!line.trim()) flush();
    else if (heading) {
      flush();
      blocks.push({ type: ('h' + heading[1].length) as 'h1' | 'h2' | 'h3', spans: parseInline(heading[2]) });
    } else if (bullet) {
      if (paragraph.length) flush();
      (list ??= []).push(parseInline(bullet[1]));
    } else {
      if (list) flush();
      paragraph.push(line.trim());
    }
  }
  flush();
  return { slug, title: meta.title, effective: meta.effective, blocks };
}

export function spansText(spans: readonly LegalSpan[]): string {
  return spans.map(span => span.text).join('');
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Unfilled [PLACEHOLDER] tokens stay visible in the hosted page until the markdown is filled in. */
function htmlText(text: string): string {
  let out = '';
  let last = 0;
  for (const match of text.matchAll(PLACEHOLDER_PATTERN)) {
    const at = match.index ?? 0;
    out += escapeHtml(text.slice(last, at)) + '<mark>⚠ ' + escapeHtml(match[0]) + '</mark>';
    last = at + match[0].length;
  }
  return out + escapeHtml(text.slice(last));
}

function htmlSpans(spans: readonly LegalSpan[]): string {
  return spans
    .map(span => {
      let html = htmlText(span.text);
      if (span.bold) html = '<strong>' + html + '</strong>';
      if (span.italic) html = '<em>' + html + '</em>';
      if (span.href) html = '<a href="' + escapeHtml(span.href) + '">' + html + '</a>';
      return html;
    })
    .join('');
}

export function slugifyHeading(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const STYLE =
  ":root{color-scheme:dark light}body{font:17px/1.6 -apple-system,BlinkMacSystemFont,'SF Pro Text',Roboto,Helvetica,Arial,sans-serif;max-width:720px;margin:0 auto;padding:32px 20px 64px;background:#121212;color:#ededed}h1{font-size:32px;margin:0 0 4px}h2{font-size:21px;margin-top:36px}h3{font-size:18px;margin-top:24px}p,li{color:#d0d0d0}a{color:#4eaa91}mark{background:#5a4a00;color:#ffe08a;padding:0 4px;border-radius:3px}nav{margin-bottom:20px;font-size:15px}@media(prefers-color-scheme:light){body{background:#fff;color:#1a1a1a}p,li{color:#333}mark{background:#fff0b3;color:#5a4a00}}";

function page(title: string, body: string): string {
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    escapeHtml(title) + '</title><style>' + STYLE + '</style></head><body>\n' + body + '</body></html>\n'
  );
}

export function renderDocHtml(doc: LegalDoc, docs: readonly LegalDoc[]): string {
  const nav = ['<a href="index.html">Home</a>']
    .concat(docs.filter(other => other.slug !== doc.slug).map(other => '<a href="' + other.slug + '.html">' + escapeHtml(other.title) + '</a>'))
    .join(' · ');
  const body = doc.blocks.map(block => {
    if (block.type === 'p') return '<p>' + htmlSpans(block.spans) + '</p>';
    if (block.type === 'ul') return '<ul>\n' + block.items.map(item => '<li>' + htmlSpans(item) + '</li>').join('\n') + '\n</ul>';
    const id = block.type === 'h1' ? '' : ' id="' + slugifyHeading(spansText(block.spans)) + '"';
    return '<' + block.type + id + '>' + htmlSpans(block.spans) + '</' + block.type + '>';
  });
  return page(APP_NAME + ': ' + doc.title, '<nav>' + nav + '</nav>\n' + body.join('\n') + '\n');
}

export function renderIndexHtml(docs: readonly LegalDoc[]): string {
  const items = docs.map(doc => '<li><a href="' + doc.slug + '.html">' + escapeHtml(doc.title) + '</a></li>');
  return page(APP_NAME, '<h1>' + APP_NAME + '</h1>\n<p>' + escapeHtml(INDEX_BLURB) + '</p>\n<ul>\n' + items.join('\n') + '\n</ul>\n');
}

export function renderGeneratedTs(docs: readonly LegalDoc[]): string {
  const entries = docs.map(doc => '  ' + doc.slug + ': ' + JSON.stringify(doc, null, 2).replace(/\n/g, '\n  '));
  return [
    '// GENERATED by scripts/build-legal.ts from docs/legal/*.md. Do not edit by hand; run `npm run build:legal`.',
    '',
    'export type LegalSpan = { text: string; bold?: true; italic?: true; href?: string };',
    'export type LegalBlock =',
    "  | { type: 'h1' | 'h2' | 'h3' | 'p'; spans: LegalSpan[] }",
    "  | { type: 'ul'; items: LegalSpan[][] };",
    'export type LegalDoc = { slug: string; title: string; effective: string; blocks: LegalBlock[] };',
    '',
    'export const LEGAL_DOCS: { terms: LegalDoc; privacy: LegalDoc; support: LegalDoc } = {',
    entries.join(',\n') + ',',
    '};',
    '',
  ].join('\n');
}

export function loadDocs(sourceDir = SOURCE_DIR): LegalDoc[] {
  return LEGAL_SLUGS.map(slug => parseLegalMarkdown(slug, readFileSync(join(sourceDir, slug + '.md'), 'utf8')));
}

/** Every generated file as path -> exact content. Pure and deterministic. */
export function buildOutputs(docs: readonly LegalDoc[]): Record<string, string> {
  const outputs: Record<string, string> = {
    [join(SITE_DIR, 'index.html')]: renderIndexHtml(docs),
    [GENERATED_TS]: renderGeneratedTs(docs),
  };
  for (const doc of docs) outputs[join(SITE_DIR, doc.slug + '.html')] = renderDocHtml(doc, docs);
  return outputs;
}

/** Paths whose on-disk content (line endings ignored) differs from what the markdown generates. */
export function staleFiles(docs: readonly LegalDoc[] = loadDocs()): string[] {
  return Object.entries(buildOutputs(docs))
    .filter(([path, content]) => !existsSync(path) || readFileSync(path, 'utf8').replace(/\r\n/g, '\n') !== content)
    .map(([path]) => path.slice(ROOT.length + 1).replace(/\\/g, '/'));
}

if (require.main === module) {
  const docs = loadDocs();
  if (process.argv.includes('--check')) {
    const stale = staleFiles(docs);
    if (stale.length) {
      console.error('Stale generated legal files (run npm run build:legal):\n  ' + stale.join('\n  '));
      process.exit(1);
    }
    console.log('PASS generated legal files are up to date');
  } else {
    mkdirSync(SITE_DIR, { recursive: true });
    for (const [path, content] of Object.entries(buildOutputs(docs))) writeFileSync(path, content);
    console.log('Generated ' + (docs.length + 2) + ' files from docs/legal/*.md');
  }
}
