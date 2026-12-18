import { useI18n } from '@/i18n';
import { useEffect, useState } from 'react';

import {
  getDesktopPetInputSnapshot,
  openDesktopPetInputSystemSettings,
  requestDesktopPetInputPermission,
  saveDesktopPetInputSettings,
  startDesktopPetInput,
  stopDesktopPetInput,
  type DesktopPetInputSnapshot,
} from '@/api/desktopPetInputApi';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION,
  desktopPetInputSettingsWithFeatures,
  type DesktopPetInputSettings,
} from '@/domain/desktopPetInput';

export function DesktopPetInputPrivacyPanel() {
  const t = useI18n();
  const [snapshot, setSnapshot] = useState<DesktopPetInputSnapshot | null>(null);
  const [pendingSettings, setPendingSettings] = useState<DesktopPetInputSettings | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getDesktopPetInputSnapshot()
      .then(setSnapshot)
      .catch((nextError) => setError(String(nextError)));
  }, []);

  function closeConfirmation() {
    setConfirmOpen(false);
    setPendingSettings(null);
  }

  async function confirmFirstFeature() {
    if (!pendingSettings) return;
    setBusy(true);
    setError(null);
    try {
      const selected = {
        ...pendingSettings,
        consentVersion: CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION,
      };
      setSnapshot(await saveDesktopPetInputSettings(selected));
      const permission = await requestDesktopPetInputPermission();
      setSnapshot(permission);
      if (permission.permissionStatus === 'authorized') {
        setSnapshot(await startDesktopPetInput());
      }
      closeConfirmation();
    } catch (nextError) {
      setError(String(nextError));
    } finally {
      setBusy(false);
    }
  }

  async function applyFeatureSettings(nextSettings: DesktopPetInputSettings) {
    setBusy(true);
    setError(null);
    try {
      let next = await saveDesktopPetInputSettings(nextSettings);
      setSnapshot(next);
      if (!nextSettings.enabled) {
        next = await stopDesktopPetInput();
        setSnapshot(next);
        return;
      }
      if (next.permissionStatus !== 'authorized') {
        next = await requestDesktopPetInputPermission();
        setSnapshot(next);
      }
      if (next.permissionStatus === 'authorized' && !next.running) {
        setSnapshot(await startDesktopPetInput());
      }
    } catch (nextError) {
      setError(String(nextError));
    } finally {
      setBusy(false);
    }
  }

  function toggleFeature(feature: 'mouse' | 'keyboard', checked: boolean) {
    if (!snapshot) return;
    const nextSettings = desktopPetInputSettingsWithFeatures(
      snapshot.settings,
      feature === 'mouse' ? checked : snapshot.settings.mouseGazeEnabled,
      feature === 'keyboard' ? checked : snapshot.settings.keyboardActivityEnabled
    );
    const hasCurrentConsent =
      snapshot.settings.consentVersion === CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION;
    if (checked && !hasCurrentConsent) {
      setPendingSettings(nextSettings);
      setConfirmOpen(true);
      return;
    }
    void applyFeatureSettings(nextSettings);
  }

  if (!snapshot && error) return <p role="alert">{t('pet.loadError')}</p>;
  if (snapshot?.supported === false || snapshot?.permissionStatus === 'unavailable')
    return (
      <p role="status" className="rounded-xl border p-4 text-sm text-muted-foreground">
        {t('pet.unsupported')}
      </p>
    );
  if (!snapshot) {
    return <p className="text-sm text-muted-foreground">{t('pet.loading')}</p>;
  }

  const regionsAvailable = snapshot.supportsRegions !== false;
  const basic = !regionsAvailable || !!snapshot.usesActivityClock;
  const status = {
    disabled: t('pet.disabled'),
    checking: t('pet.checking'),
    authorized: t('pet.authorized'),
    denied: t('pet.denied'),
    unavailable: t('pet.unavailable'),
    error: t('pet.error'),
  }[snapshot.permissionStatus];
  const paused =
    snapshot.settings.enabled && snapshot.permissionStatus === 'authorized' && !snapshot.running;
  const showSystemSettings =
    !basic && (snapshot.permissionStatus === 'denied' || snapshot.permissionStatus === 'error');

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">{t('pet.input')}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('pet.permission', { status })} ·{' '}
              {snapshot.running ? t('pet.running') : paused ? t('pet.paused') : t('pet.stopped')}
            </p>
          </div>
          {showSystemSettings ? (
            <Button variant="outline" onClick={() => void openDesktopPetInputSystemSettings()}>
              {t('pet.system')}
            </Button>
          ) : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FeatureSwitch
            id="desktop-pet-mouse-gaze"
            label={t('pet.mouse')}
            checked={snapshot.settings.mouseGazeEnabled}
            disabled={busy}
            onChange={(checked) => toggleFeature('mouse', checked)}
          />
          <FeatureSwitch
            id="desktop-pet-keyboard-activity"
            label={t(basic ? 'pet.activity' : 'pet.keyboard')}
            checked={snapshot.settings.keyboardActivityEnabled}
            disabled={busy}
            onChange={(checked) => toggleFeature('keyboard', checked)}
          />
        </div>
        {basic && !snapshot.settings.keyboardGridEnabled && (
          <p className="text-xs text-muted-foreground">{t('pet.activityHint')}</p>
        )}
        {regionsAvailable && snapshot.settings.keyboardActivityEnabled && (
          <div className="space-y-1">
            <FeatureSwitch
              id="desktop-pet-keyboard-regions"
              label={t('pet.regions')}
              checked={!!snapshot.settings.keyboardGridEnabled}
              disabled={busy}
              onChange={(checked) =>
                void applyFeatureSettings({ ...snapshot.settings, keyboardGridEnabled: checked })
              }
            />
            <p className="text-xs text-muted-foreground">{t('pet.gridHint')}</p>
          </div>
        )}
        {snapshot.lastErrorCode === 'SETTINGS_PERSIST_FAILED' ? (
          <p className="text-xs text-amber-500">{t('pet.temporary')}</p>
        ) : null}
        {error ? <p className="break-all text-sm text-destructive">{error}</p> : null}
      </section>

      <details className="rounded-xl border p-3 text-sm">
        <summary className="cursor-pointer font-medium">{t('pet.local')}</summary>
        <div className="mt-3">
          <PrivacyScope
            basic={basic}
            regions={regionsAvailable}
            grid={regionsAvailable && !!snapshot.settings.keyboardGridEnabled}
          />
        </div>
      </details>

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open) closeConfirmation();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('pet.confirm')}</DialogTitle>
            <DialogDescription>{t(basic ? 'pet.activityScope' : 'pet.scope')}</DialogDescription>
          </DialogHeader>
          <PrivacyScope
            basic={basic}
            regions={regionsAvailable}
            grid={regionsAvailable && !!snapshot.settings.keyboardGridEnabled}
          />
          <DialogFooter>
            <Button variant="outline" onClick={closeConfirmation}>
              {t('pet.cancel')}
            </Button>
            <Button disabled={busy} onClick={() => void confirmFirstFeature()}>
              {t(basic ? 'pet.enable' : 'pet.continue')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PrivacyScope({
  basic,
  regions,
  grid,
}: {
  basic: boolean;
  regions: boolean;
  grid: boolean;
}) {
  const t = useI18n();
  return (
    <section className="grid gap-4 rounded-md border p-4 text-sm md:grid-cols-3">
      <div>
        <h4 className="font-semibold">{t('pet.listens')}</h4>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>{t('pet.pointerInfo')}</li>
          {!grid && <li>{t(basic ? 'pet.activityInfo' : 'pet.keyInfo')}</li>}
          {regions && (basic || grid) && <li>{t('pet.zoneScope')}</li>}
          {!grid && <li>{t('pet.timeInfo')}</li>}
        </ul>
      </div>
      <div>
        <h4 className="font-semibold">{t('pet.excluded')}</h4>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>{t('pet.codes')}</li>
          <li>{t('pet.content')}</li>
          <li>{t('pet.history')}</li>
        </ul>
      </div>
      <div>
        <h4 className="font-semibold">{t('pet.processing')}</h4>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>{t('pet.memory')}</li>
          <li>{t('pet.sharing')}</li>
          <li>{t('pet.clear')}</li>
        </ul>
      </div>
    </section>
  );
}

function FeatureSwitch({
  id,
  label,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-md border px-3 py-2">
      <Label htmlFor={id}>{label}</Label>
      <Switch
        id={id}
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </div>
  );
}
