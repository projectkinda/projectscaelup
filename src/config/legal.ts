import appConfig from '../../app.json';
import { deriveTermsVersion } from '../domain/legalConsent';
import { LEGAL_DOCS } from './legalContent.generated';

// The legal text lives in docs/legal/*.md and is rendered in the app by LegalDocumentScreen
// (src/config/legalContent.generated.ts, built by `npm run build:legal`). The urls below are
// only for an optional "View online" link at the bottom of each document; leave null until
// the pages are hosted (hosting is needed only for the store listing forms).

export const APP_VERSION: string = appConfig.expo.version;

export const LEGAL_PAGES = {
  terms: { label: 'Terms of Service', url: null as string | null },
  privacy: { label: 'Privacy Policy', url: null as string | null },
  support: { label: 'Support', url: null as string | null },
};

export type LegalPage = keyof typeof LEGAL_PAGES;

/** The hosted page's URL, or null while it isn't hosted (the "View online" link is then hidden). */
export function legalUrl(page: LegalPage): string | null {
  return LEGAL_PAGES[page].url || null;
}

/** Changes whenever the effective date of the Terms or Privacy Policy changes. */
export const TERMS_VERSION: string = deriveTermsVersion([
  LEGAL_DOCS.terms.effective,
  LEGAL_DOCS.privacy.effective,
]);
