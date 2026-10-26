import { Platform } from 'react-native';

import { TERMS_VERSION } from '../config/legal';
import {
  evaluateConsentGate,
  LEGAL_CONSENT_KEY,
  parseConsentRecord,
  serializeConsentRecord,
  type ConsentGate,
} from '../domain/legalConsent';
import { getAppState, setAppState } from './appStateRepository';

/** Stored only in the local app state; never sent anywhere. */
export async function loadConsentGate(): Promise<ConsentGate> {
  return evaluateConsentGate(await getAppState(LEGAL_CONSENT_KEY), TERMS_VERSION);
}

export async function loadConsentRecord() {
  return parseConsentRecord(await getAppState(LEGAL_CONSENT_KEY));
}

export async function saveConsent(): Promise<void> {
  await setAppState(LEGAL_CONSENT_KEY, serializeConsentRecord(TERMS_VERSION, new Date(), Platform.OS));
}
