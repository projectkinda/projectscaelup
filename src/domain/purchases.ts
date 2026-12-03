import { Alert, Platform } from 'react-native';
import type { CustomerInfo, PurchasesPackage } from 'react-native-purchases';

import { setStoreEntitlement } from './paywall';
import { warn } from './releaseLog';

// Pro is sold through Google Play Billing (and later the App Store) via RevenueCat.
// RevenueCat holds no secrets in the app: these are its public SDK keys, set as
// EXPO_PUBLIC_ env vars (.env.local for local builds, EAS env vars for store builds).
// With no key the SDK is never loaded and the app makes no network requests. The
// Privacy Policy's Purchases section describes what RevenueCat receives once it is.
// The entitlement identifier RevenueCat created for the project (Product catalog > Entitlements).
export const PRO_ENTITLEMENT = 'project_scaleup_pro';

export type ProPlan = { id: string; period: 'month' | 'year'; priceString: string; pkg: PurchasesPackage };

type PurchasesModule = typeof import('react-native-purchases').default;
let purchases: PurchasesModule | null = null;
let configuring: Promise<boolean> | null = null;

export function revenueCatApiKey(platform: string = Platform.OS, dev: boolean = typeof __DEV__ !== 'undefined' && __DEV__): string | null {
  // RevenueCat's Test Store key crashes a release build on purpose, so it is debug-only.
  if (dev && process.env.EXPO_PUBLIC_REVENUECAT_TEST_STORE_KEY) return process.env.EXPO_PUBLIC_REVENUECAT_TEST_STORE_KEY;
  if (platform === 'android') return process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || null;
  if (platform === 'ios') return process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || null;
  return null;
}

function applyCustomerInfo(info: CustomerInfo): boolean {
  const active = typeof info.entitlements.active[PRO_ENTITLEMENT] !== 'undefined';
  setStoreEntitlement(active);
  return active;
}

/** Configures RevenueCat once and loads the cached entitlement. Safe to call repeatedly. */
export function initPurchases(): Promise<boolean> {
  if (configuring) return configuring;
  configuring = (async () => {
    const apiKey = revenueCatApiKey();
    if (!apiKey) return false;
    try {
      const module = (await import('react-native-purchases')).default;
      module.configure({ apiKey });
      module.addCustomerInfoUpdateListener(applyCustomerInfo);
      purchases = module;
      applyCustomerInfo(await module.getCustomerInfo());
      return true;
    } catch (error) {
      warn('Failed to start purchases:', error);
      return purchases !== null;
    }
  })();
  return configuring;
}

export function purchasesAvailable(): boolean {
  return purchases !== null;
}

/** Monthly and yearly Pro plans from the current RevenueCat offering, yearly first. */
export async function loadProPlans(): Promise<ProPlan[]> {
  if (!(await initPurchases()) || !purchases) return [];
  try {
    const offering = (await purchases.getOfferings()).current;
    const plans: ProPlan[] = [];
    for (const pkg of offering?.availablePackages ?? []) {
      const period = pkg.packageType === 'ANNUAL' ? 'year' : pkg.packageType === 'MONTHLY' ? 'month' : null;
      if (period) plans.push({ id: pkg.identifier, period, priceString: pkg.product.priceString, pkg });
    }
    return plans.sort((a, b) => (a.period === 'year' ? 0 : 1) - (b.period === 'year' ? 0 : 1));
  } catch (error) {
    warn('Failed to load Pro plans:', error);
    return [];
  }
}

function isCancelled(error: unknown): boolean {
  const e = error as { userCancelled?: boolean | null; code?: string } | null;
  return e?.userCancelled === true || e?.code === '1'; // PURCHASE_CANCELLED_ERROR
}

/** The single purchase entry point. Resolves true when Pro is active afterwards. */
export async function beginProPurchase(plan?: ProPlan): Promise<boolean> {
  if (!plan || !purchases) {
    Alert.alert("Pro isn't available yet", "Purchases open soon. We'll let you know when Pro launches.", [{ text: 'OK' }]);
    return false;
  }
  try {
    const { customerInfo } = await purchases.purchasePackage(plan.pkg);
    return applyCustomerInfo(customerInfo);
  } catch (error) {
    if (isCancelled(error)) return false;
    warn('Purchase failed:', error);
    Alert.alert("Purchase didn't go through", "You haven't been charged. Please try again in a moment.");
    return false;
  }
}

/** Shared by Settings and the paywall. */
export async function restorePurchases(): Promise<boolean> {
  if (!(await initPurchases()) || !purchases) {
    Alert.alert('Restore purchases', "Purchases aren't available in this version yet.");
    return false;
  }
  try {
    const active = applyCustomerInfo(await purchases.restorePurchases());
    Alert.alert(active ? 'Pro restored' : 'No purchases found',
      active ? 'Pro is active on this device.' : `We couldn't find a Pro subscription for the ${Platform.OS === 'ios' ? 'Apple ID' : 'Google account'} on this device.`);
    return active;
  } catch (error) {
    warn('Restore failed:', error);
    Alert.alert("Couldn't restore purchases", 'Check your connection and try again.');
    return false;
  }
}
