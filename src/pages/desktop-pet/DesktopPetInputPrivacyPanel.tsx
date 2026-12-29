import {
  ShieldCheck,
  Activity,
  MousePointer2,
  Keyboard,
  Grid2X2,
  RefreshCw,
  LockKeyhole,
  CheckCircle2,
  EyeOff,
  Monitor,
  type LucideIcon,
} from 'lucide-react';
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

  const [revision, reload] = useState(0);
  const refresh = () => reload((n) => n + 1);
  // 打开/刷新面板只读取状态，不向系统请求授权。
  useEffect(() => {
    let disposed = false;
    setBusy(true);
    setError(null);
    void getDesktopPetInputSnapshot()
      .then((value) => {
        if (!disposed) setSnapshot(value);
      })
      .catch((reason) => {
        if (!disposed) setError(String(reason));
      })
      .finally(() => {
        if (!disposed) setBusy(false);
      });
    return () => {
      disposed = true;
    };
  }, [revision]);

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

  if (!snapshot && error)
    return (
      <div className="space-y-3 rounded-xl border p-4">
        <p role="alert">{t('pet.loadError')}</p>
        <Button variant="outline" onClick={refresh}>
          {t('pet.inputUI.retry')}
        </Button>
      </div>
    );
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
    <div className="space-y-4">
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">{t('pet.input')}</h3>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t('pet.refresh')}
            disabled={busy}
            onClick={refresh}
          >
            <RefreshCw className="size-4" />
          </Button>
        </div>
        <div aria-live="polite" className="grid grid-cols-2 gap-2">
          <div
            role="group"
            aria-label={t('pet.inputUI.permission')}
            className="rounded-2xl border border-teal-600/15 bg-teal-500/5 p-3"
          >
            <ShieldCheck className="mb-2 size-5 text-teal-700 dark:text-teal-300" />
            <p className="text-xs font-medium leading-relaxed">{t('pet.permission', { status })}</p>
          </div>
          <div
            role="group"
            aria-label={t('pet.inputUI.runtime')}
            className="rounded-2xl border bg-muted/50 p-3"
          >
            <Activity className="mb-2 size-5 text-muted-foreground" />
            <p className="text-xs font-medium leading-relaxed">
              {snapshot.running ? t('pet.running') : paused ? t('pet.paused') : t('pet.stopped')}
            </p>
          </div>
        </div>
        {showSystemSettings && (
          <div className="space-y-2 rounded-xl bg-amber-500/10 p-3 text-xs">
            <p>{t('pet.inputUI.denied')}</p>
            <Button
              size="sm"
              disabled={busy}
              variant="outline"
              onClick={async () => {
                try {
                  await openDesktopPetInputSystemSettings();
                } catch (e) {
                  setError(String(e));
                }
              }}
            >
              {t('pet.system')}
            </Button>
          </div>
        )}
        <div className="divide-y rounded-2xl border px-3">
          <FeatureSwitch
            id="desktop-pet-mouse-gaze"
            icon={MousePointer2}
            label={t('pet.mouse')}
            hint={t('pet.inputUI.mouse')}
            checked={snapshot.settings.mouseGazeEnabled}
            disabled={busy}
            onChange={(checked) => toggleFeature('mouse', checked)}
          />
          <FeatureSwitch
            id="desktop-pet-keyboard-activity"
            icon={Keyboard}
            label={t(basic ? 'pet.activity' : 'pet.keyboard')}
            hint={
              basic && !snapshot.settings.keyboardGridEnabled
                ? t('pet.activityHint')
                : t('pet.inputUI.keyboard')
            }
            checked={snapshot.settings.keyboardActivityEnabled}
            disabled={busy}
            onChange={(checked) => toggleFeature('keyboard', checked)}
          />
          {regionsAvailable && snapshot.settings.keyboardActivityEnabled && (
            <div className="pb-3 pl-3">
              <FeatureSwitch
                id="desktop-pet-keyboard-regions"
                icon={Grid2X2}
                label={t('pet.regions')}
                hint={t('pet.gridHint')}
                risk
                checked={!!snapshot.settings.keyboardGridEnabled}
                disabled={busy}
                onChange={(checked) =>
                  void applyFeatureSettings({ ...snapshot.settings, keyboardGridEnabled: checked })
                }
              />
            </div>
          )}
        </div>
        {snapshot.lastErrorCode === 'SETTINGS_PERSIST_FAILED' && (
          <p
            role="status"
            className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200"
          >
            {t('pet.temporary')}
          </p>
        )}
        {error && !confirmOpen && (
          <p role="alert" className="break-words text-sm text-destructive">
            {t('pet.inputUI.failure')} · {error}
          </p>
        )}
      </section>

      <details className="rounded-2xl bg-muted/50 p-4 text-sm">
        <summary className="cursor-pointer font-medium">
          <LockKeyhole className="mr-2 inline size-4 text-teal-600" />
          {t('pet.local')}
        </summary>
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
          if (!open && !busy) closeConfirmation();
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl sm:rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-teal-600" />
              {t('pet.confirm')}
            </DialogTitle>
            <DialogDescription>{t(basic ? 'pet.activityScope' : 'pet.scope')}</DialogDescription>
          </DialogHeader>
          <PrivacyScope
            basic={basic}
            regions={regionsAvailable}
            grid={regionsAvailable && !!snapshot.settings.keyboardGridEnabled}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t('pet.inputUI.failure')} · {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={closeConfirmation}>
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
    <section className="grid gap-3 text-xs leading-relaxed">
      <div className="rounded-xl border bg-background p-3">
        <h4 className="flex items-center gap-2 text-sm font-semibold">
          <Monitor className="size-4 text-teal-600" />
          {t('pet.listens')}
        </h4>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>{t('pet.pointerInfo')}</li>
          {!grid && <li>{t(basic ? 'pet.activityInfo' : 'pet.keyInfo')}</li>}
          {regions && (basic || grid) && <li>{t('pet.zoneScope')}</li>}
          {!grid && <li>{t('pet.timeInfo')}</li>}
        </ul>
      </div>
      <div className="rounded-xl border bg-background p-3">
        <h4 className="flex items-center gap-2 text-sm font-semibold">
          <EyeOff className="size-4 text-teal-600" />
          {t('pet.excluded')}
        </h4>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>{t('pet.codes')}</li>
          <li>{t('pet.content')}</li>
          <li>{t('pet.history')}</li>
        </ul>
      </div>
      <div className="rounded-xl border bg-background p-3">
        <h4 className="flex items-center gap-2 text-sm font-semibold">
          <CheckCircle2 className="size-4 text-teal-600" />
          {t('pet.processing')}
        </h4>
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted-foreground">
          <li>{t('pet.memory')}</li>
          <li>{t('pet.sharing')}</li>
          <li>{t('pet.clear')}</li>
        </ul>
      </div>
    </section>
  );
}

function FeatureSwitch({
  icon: Icon,
  hint,
  risk = false,
  id,
  label,
  checked,
  disabled,
  onChange,
}: {
  icon: LucideIcon;
  hint: string;
  risk?: boolean;
  id: string;
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 py-4">
      <Icon className="size-4 text-teal-700 dark:text-teal-300" />
      <Label className="cursor-pointer leading-snug" htmlFor={id}>
        {label}
      </Label>
      <Switch
        aria-describedby={id + '-hint'}
        id={id}
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
      <p
        id={id + '-hint'}
        className={
          'col-span-2 col-start-2 text-xs leading-relaxed ' +
          (risk
            ? 'mt-1 rounded-lg bg-amber-500/10 p-2 text-amber-800 dark:text-amber-200'
            : 'text-muted-foreground')
        }
      >
        {hint}
      </p>
    </div>
  );
}
