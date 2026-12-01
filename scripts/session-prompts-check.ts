/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { promptAfterSession } from '../src/domain/sessionPrompts';

const asked = (paid: boolean) =>
  Array.from({ length: 15 }, (_, i) => i + 1)
    .map(count => [count, promptAfterSession(count, paid)])
    .filter(([, prompt]) => prompt !== null)
    .map(([count, prompt]) => count + ':' + prompt)
    .join(' ');

assert.equal(asked(false), '2:rating 5:upgrade 8:rating 11:upgrade 14:rating');
assert.equal(asked(true), '2:rating 8:rating 14:rating', 'Pro users are never asked to upgrade');
assert.equal(promptAfterSession(0, false), null);

const home = readFileSync('src/screens/HomeScreen.tsx', 'utf8');
assert(/onContinue=\{\(\) => \{[\s\S]{0,400}promptAfterSession\(/.test(home), 'asked only once the session summary is closed');
assert(home.includes("requestStoreReview()") && home.includes("paywall.show('coach')"), 'both prompts are wired');
assert(readFileSync('src/domain/storeReview.ts', 'utf8').includes('StoreReview.requestReview()'), 'rating uses the store card');
console.log('PASS after-session prompts: sessions 2, 5, 8…, one at a time, no upgrade ask for Pro');
