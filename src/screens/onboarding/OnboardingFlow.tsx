import { usePickerBack } from '../../components/usePickerBack';
import { warn } from '../../domain/releaseLog';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import { Camera } from 'expo-camera';
import { ScreenTime } from '../../../modules/screen-time';
import { getAppState, setAppState } from '../../data/appStateRepository';
import { loadConsentGate } from '../../data/legalConsentRepository';
import { loadSettingsData } from '../../data/settingsRepository';
import {
  getRequiredPermissionStatus,
  type RequiredPermissionStatus,
} from '../../domain/onboardingState';
import { colors } from '../../theme/tokens';
import { CONSENT_TITLE_FIRST } from '../../domain/legalConsent';
import { isAwayTrackingSupported } from '../../domain/awayPlatform';
import {
  AWAY_TRACKING_PROMPTED_KEY,
  isAwayTrackingOptedIn,
  setAwayTrackingEnabled,
} from '../../domain/awayTime';
import { AppsStep } from './AppsStep';
import { DoneStep } from './DoneStep';
import { ConsentScreen } from './ConsentStep';
import { IosAppsStep } from './IosAppsStep';
import {
  PermissionsHub,
  type PermissionKind,
} from './PermissionsHub';
import { PermissionStep } from './PermissionStep';
import { WelcomeStep } from './WelcomeStep';

type OnboardingFlowProps = {
  mode: 'onboarding' | 'gate';
  initialStatus?: RequiredPermissionStatus | null;
  onComplete?: () => void;
  onPermissionsReady?: () => void;
  /** Called once the user agrees to the Terms and Privacy Policy on the consent step. */
  onConsentAccepted?: () => void;
};

const ONBOARDING_STEP_KEY = 'onboarding_step';
type OnboardingStep = 'welcome' | 'consent' | 'apps' | 'permissions' | 'done';

// Apple's app picker only opens once Screen Time is approved, so iPhone asks
// for permissions before apps. Android picks apps first.
const steps: readonly OnboardingStep[] =
  Platform.OS === 'ios'
    ? ['welcome', 'consent', 'permissions', 'apps', 'done']
    : ['welcome', 'consent', 'apps', 'permissions', 'done'];

function isOnboardingStep(value: string | null): value is OnboardingStep {
  return steps.includes(value as OnboardingStep);
}

function stepIndex(step: OnboardingStep) {
  return steps.indexOf(step);
}

function stepAfter(step: OnboardingStep): OnboardingStep {
  return steps[stepIndex(step) + 1] ?? 'done';
}

async function flaggedAppCount() {
  if (Platform.OS === 'ios') {
    return ScreenTime.getStatus()?.flaggedAppCount ?? 0;
  }
  const settingsData = await loadSettingsData();
  return settingsData.flaggedApps.length;
}

export function OnboardingFlow({
  mode,
  initialStatus,
  onComplete,
  onPermissionsReady,
  onConsentAccepted,
}: OnboardingFlowProps) {
  const [currentStep, setCurrentStep] = useState<OnboardingStep>(
    mode === 'gate' ? 'permissions' : 'welcome',
  );
  const [permissionStep, setPermissionStep] = useState<PermissionKind | null>(
    null,
  );
  const [status, setStatus] = useState<RequiredPermissionStatus | null>(
    initialStatus ?? null,
  );
  const [selectedAppIds, setSelectedAppIds] = useState<string[]>([]);
  const [selectionInitialized, setSelectionInitialized] = useState(false);
  const updateSelectedAppIds = useCallback((ids: string[]) => { setSelectedAppIds(ids); setSelectionInitialized(true); }, []);
  const [awayOn, setAwayOn] = useState(false);
  const [awaySaving, setAwaySaving] = useState(false);
  const [awaySaveFailed, setAwaySaveFailed] = useState(false);
  const [isRestoringStep, setIsRestoringStep] = useState(mode === 'onboarding');

  const refreshStatus = useCallback(async () => {
    const next = await getRequiredPermissionStatus();
    setStatus(next);
    if (mode === 'gate' && next.all) {
      onPermissionsReady?.();
    }
    return next;
  }, [mode, onPermissionsReady]);

  const refreshSelectedApps = useCallback(async () => {
    const settingsData = await loadSettingsData();
    setSelectedAppIds(settingsData.flaggedApps.map(app => app.appIdentifier));
    return settingsData.flaggedApps;
  }, []);

  const moveToStep = useCallback(async (step: OnboardingStep) => {
    setPermissionStep(null);
    setCurrentStep(step);
    await setAppState(ONBOARDING_STEP_KEY, step);
  }, []);

  const offerAway = mode === 'onboarding' && isAwayTrackingSupported();

  useEffect(() => {
    if (!offerAway) return;
    isAwayTrackingOptedIn()
      .then(setAwayOn)
      .catch(error => warn('Failed to read away-time choice:', error));
  }, [offerAway]);

  const answerAway = async (enable: boolean): Promise<boolean> => {
    setAwaySaving(true);
    setAwaySaveFailed(false);
    try {
      if (enable) {
        await setAwayTrackingEnabled(true);
        setAwayOn(true);
      }
      await setAppState(AWAY_TRACKING_PROMPTED_KEY, 'true');
      return true;
    } catch (error) {
      warn('Failed to save away-time choice:', error);
      setAwaySaveFailed(true);
      return false;
    } finally {
      setAwaySaving(false);
    }
  };

  // One tap from the camera page to the system pop-up. If the phone will no longer ask, the
  // camera screen takes over and offers Settings.
  const allowCamera = async () => {
    try {
      const result = await Camera.requestCameraPermissionsAsync();
      if (result.status !== 'granted' && !result.canAskAgain) setPermissionStep('camera');
      await refreshStatus();
    } catch (error) {
      warn('Failed to request camera permission:', error);
      setPermissionStep('camera');
    }
  };

  useEffect(() => {
    if (!status) {
      void refreshStatus();
    }
  }, [refreshStatus, status]);

  useEffect(() => {
    if (initialStatus) {
      setStatus(initialStatus);
    }
  }, [initialStatus]);

  useEffect(() => {
    if (mode !== 'onboarding') {
      setIsRestoringStep(false);
      return;
    }

    let cancelled = false;

    async function restoreStep() {
      const [savedStepValue, permissionStatus, flaggedApps, appCount, consentGate] =
        await Promise.all([
          getAppState(ONBOARDING_STEP_KEY),
          getRequiredPermissionStatus(),
          loadSettingsData().then(data => data.flaggedApps),
          flaggedAppCount(),
          loadConsentGate(),
        ]);

      if (cancelled) {
        return;
      }

      setStatus(permissionStatus);
      setSelectedAppIds(flaggedApps.map(app => app.appIdentifier));
      setSelectionInitialized(flaggedApps.length > 0);

      let nextStep: OnboardingStep = isOnboardingStep(savedStepValue)
        ? savedStepValue
        : 'welcome';

      // Resume at the first unfinished step the saved one is past.
      const unfinished = [
        { step: 'consent' as const, done: consentGate.allowed },
        { step: 'apps' as const, done: appCount > 0 },
        { step: 'permissions' as const, done: permissionStatus.all },
      ].sort((a, b) => stepIndex(a.step) - stepIndex(b.step));
      for (const { step, done } of unfinished) {
        if (!done && stepIndex(nextStep) > stepIndex(step)) {
          nextStep = step;
          break;
        }
      }

      setCurrentStep(nextStep);
      setIsRestoringStep(false);
    }

    restoreStep().catch(error => {
      warn('Failed to restore onboarding step:', error);
      if (!cancelled) {
        setCurrentStep('welcome');
        setIsRestoringStep(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [mode]);

  const canGoBack = mode === 'onboarding' && stepIndex(currentStep) > 0;
  const goBack = () => {
    if (!canGoBack) {
      return;
    }
    const previousStep = steps[stepIndex(currentStep) - 1];
    void moveToStep(previousStep);
  };

  usePickerBack('', () => {}, () => {
    if (permissionStep) { setPermissionStep(null); void refreshStatus(); }
    else goBack();
    // Welcome and consent handle Android back themselves.
  }, !(mode === 'onboarding' && ((currentStep === 'apps' && Platform.OS === 'android') || currentStep === 'consent' || currentStep === 'welcome')) && !(currentStep === 'permissions' && !permissionStep));

  if (!status || isRestoringStep) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  if (permissionStep) {
    return (
      <PermissionStep
        permission={permissionStep}
        status={status}
        onBack={() => {
          setPermissionStep(null);
          void refreshStatus().then(next => {
            if (mode === 'onboarding' && next.all && !offerAway) void moveToStep(stepAfter('permissions'));
          });
        }}
        onStatusChange={setStatus}
      />
    );
  }

  if (mode === 'onboarding' && currentStep === 'welcome') {
    return <WelcomeStep onContinue={() => void moveToStep(stepAfter('welcome'))} />;
  }

  if (mode === 'onboarding' && currentStep === 'consent') {
    return (
      <ConsentScreen
        title={CONSENT_TITLE_FIRST}
        onBack={goBack}
        onAgreed={() => {
          onConsentAccepted?.();
          void moveToStep(stepAfter('consent'));
        }}
      />
    );
  }

  if (mode === 'onboarding' && currentStep === 'apps' && Platform.OS === 'ios') {
    return (
      <IosAppsStep
        onBack={goBack}
        onContinue={() => void moveToStep(stepAfter('apps'))}
      />
    );
  }

  if (mode === 'onboarding' && currentStep === 'apps') {
    return (
      <AppsStep
        selectedIds={selectedAppIds}
        selectionInitialized={selectionInitialized}
        onSelectedIdsChange={updateSelectedAppIds}
        onBack={goBack}
        onContinue={() => {
          void (async () => {
            await refreshSelectedApps();
            await moveToStep(stepAfter('apps'));
          })();
        }}
      />
    );
  }

  if (currentStep === 'permissions') {
    return (
      <PermissionsHub
        mode={mode}
        status={status}
        onBack={mode === 'onboarding' ? goBack : undefined}
        onOpenStep={setPermissionStep}
        onAllowCamera={() => void allowCamera()}
        awayOn={awayOn}
        awaySaving={awaySaving}
        awaySaveFailed={awaySaveFailed}
        onAnswerAway={offerAway ? answerAway : undefined}
        onContinue={() => void moveToStep(stepAfter('permissions'))}
      />
    );
  }

  if (mode === 'onboarding' && currentStep === 'done') {
    return (
      <DoneStep
        onBack={goBack}
        onComplete={() => {
          void setAppState(ONBOARDING_STEP_KEY, 'done');
          onComplete?.();
        }}
      />
    );
  }

  return null;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
