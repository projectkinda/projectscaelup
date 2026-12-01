// Pure rules for the Terms/Privacy agreement (no database, no React), so they can be tested alone.
export const LEGAL_CONSENT_KEY = 'legal_consent';
export const CONSENT_TITLE_FIRST = 'Before we start';
export const CONSENT_TITLE_UPDATED = "We've updated our terms";

export type ConsentRecord = { version: string; acceptedAt: string; platform: string };

/** An effective date is a version only once it is a real YYYY-MM-DD; a placeholder stays 'unreleased'. */
export function deriveTermsVersion(effectiveDates: readonly string[]): string {
  const valid = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date);
  if (!effectiveDates.length || !effectiveDates.every(valid)) return 'unreleased';
  return [...effectiveDates].sort()[effectiveDates.length - 1];
}

export function serializeConsentRecord(version: string, now: Date, platform: string): string {
  const record: ConsentRecord = { version, acceptedAt: now.toISOString(), platform };
  return JSON.stringify(record);
}

/** A record only counts if it is well formed; anything else is the same as no record. */
export function parseConsentRecord(raw: string | null): ConsentRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ConsentRecord>;
    if (
      typeof parsed.version === 'string' && parsed.version &&
      typeof parsed.acceptedAt === 'string' && !Number.isNaN(Date.parse(parsed.acceptedAt)) &&
      typeof parsed.platform === 'string'
    ) {
      return { version: parsed.version, acceptedAt: parsed.acceptedAt, platform: parsed.platform };
    }
  } catch {
    // fall through: unreadable means not agreed
  }
  return null;
}

export type ConsentGate = { allowed: true } | { allowed: false; title: string; updated: boolean };

export function evaluateConsentGate(raw: string | null, termsVersion: string): ConsentGate {
  const record = parseConsentRecord(raw);
  if (record && record.version === termsVersion) return { allowed: true };
  return record
    ? { allowed: false, title: CONSENT_TITLE_UPDATED, updated: true }
    : { allowed: false, title: CONSENT_TITLE_FIRST, updated: false };
}

export type ConsentUiState = 'review' | 'declined' | 'agreed';
export type ConsentEvent = 'agree' | 'decline' | 'reviewAgain' | 'back';
export type ConsentEffect = 'save' | 'none';

/**
 * The consent screen's state machine. Only 'agree' from the review screen saves anything;
 * decline persists nothing, and back can only step out of the decline notice into review.
 * Back never reaches 'agreed'.
 */
export function consentTransition(
  state: ConsentUiState,
  event: ConsentEvent,
): { state: ConsentUiState; effect: ConsentEffect } {
  if (state === 'agreed') return { state, effect: 'none' };
  if (state === 'review') {
    if (event === 'agree') return { state: 'agreed', effect: 'save' };
    if (event === 'decline') return { state: 'declined', effect: 'none' };
    return { state, effect: 'none' };
  }
  if (event === 'reviewAgain' || event === 'back') return { state: 'review', effect: 'none' };
  return { state, effect: 'none' };
}

/** True once the last line is on screen. Unmeasured boxes never count as read. */
export function hasScrolledToEnd(offsetY: number, boxHeight: number, contentHeight: number, slack = 24): boolean {
  return boxHeight > 0 && contentHeight > 0 && offsetY + boxHeight >= contentHeight - slack;
}
