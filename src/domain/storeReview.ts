import * as StoreReview from 'expo-store-review';

import { warn } from './releaseLog';

/**
 * Shows the store's own rating card. The store decides whether it actually appears and never says,
 * so nothing here waits on it, and the app asks no question of its own first.
 */
export async function requestStoreReview(): Promise<void> {
  try {
    if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview();
  } catch (error) {
    warn('Failed to ask for a store review:', error);
  }
}
