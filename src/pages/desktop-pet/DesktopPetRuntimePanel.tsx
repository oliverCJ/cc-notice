import { PetSelect, PetRange } from './PetControls';
import { PresetInfo } from './PetReactionFields';
import { bubbleLimit, limitBubble } from '@/domain/petReaction';
import { useI18n } from '@/i18n';
import { useCharacter } from './characters';
import { DesktopPetPluginPanel } from './DesktopPetPluginPanel';
import { DesktopPetDiagnosticsPanel } from './DesktopPetDiagnosticsPanel';
import { PetPlacement } from './PetPlacement';
import { PetAppearance } from './PetAppearance';
import { useCallback, useEffect, useRef, useState } from 'react';
import { EyeOff, Play, RotateCcw, Square, X, Power, Scaling } from 'lucide-react';

import {
  getDesktopPetControlSnapshot,
  hideDesktopPet,
  openDesktopPetWindow,
  resetDesktopPetPosition,
  setDesktopPetSize,
  previewDesktopPetSize,
  setDesktopPetStartup,
  shutdownDesktopPet,
  startDesktopPetTestSession,
  stopDesktopPetTestSession,
  type DesktopPetControlSnapshot,
} from '@/api/desktopPetApi';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { usePetSizePreview } from './usePetSizePreview';
import type { MascotPhase } from '@/domain/mascotEvent';

const TEST_PHASES: MascotPhase[] = [
  'idle',
  'queued',
  'thinking',
  'tool',
  'waiting',
  'asking',
  'helper',
  'done',
  'failed',
];

export function DesktopPetRuntimePanel() {
  const t = useI18n();
  const [character] = useCharacter();
  const [snapshot, setSnapshot] = useState<DesktopPetControlSnapshot | null>(null);
  const [phase, setPhase] = useState<MascotPhase>('thinking');
  const [bubbleText, setBubbleText] = useState('');
  const [durationMs, setDurationMs] = useState(3000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sizePreview = usePetSizePreview({
    initialValue: snapshot?.sizePercent ?? 100,
    preview: previewDesktopPetSize,
    onError: (reason) => setError(String(reason)),
    disabled: !snapshot || busy,
    save: setDesktopPetSize,
  });
  const mounted = useRef(false);
  const testStarted = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const nextSnapshot = await getDesktopPetControlSnapshot();
      if (!mounted.current) return;
      testStarted.current = nextSnapshot.testSession.mode === 'test';
      setSnapshot(nextSnapshot);
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => {
      mounted.current = false;
      if (testStarted.current) {
        void stopDesktopPetTestSession().catch(() => console.warn('Unable to end pet test'));
      }
    };
  }, [refresh]);

  useEffect(() => {
    if (snapshot?.testSession.mode !== 'test' || !snapshot.testSession.expiresAt) return;
    const ms = Date.parse(snapshot.testSession.expiresAt) - Date.now();
    if (ms <= 0) return;
    const timer = window.setTimeout(() => void refresh(), ms + 100);
    return () => window.clearTimeout(timer);
  }, [snapshot, refresh]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      if (mounted.current) await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    } finally {
      setBusy(false);
    }
  }

  async function startTest() {
    const result = await startDesktopPetTestSession(phase, bubbleText.trim() || null, durationMs);
    // 用户可能在原生命令返回前离开，此时还没有可供卸载回调检查的会话快照。
    if (result.mode === 'test') {
      if (!mounted.current) await stopDesktopPetTestSession();
      else testStarted.current = true;
    }
  }

  const [manage, setManage] = useState(false);
  const [diagnose, setDiagnose] = useState(false);
  const testMode = snapshot?.testSession.mode === 'test';

  const builtin =
    !snapshot ||
    snapshot.rendererMode === 'canvas-procedural' ||
    snapshot.rendererUnavailableReason === 'renderer-not-installed';
  const sizeControl = (
    <PetRange
      icon={Scaling}
      label={t('pet.size')}
      display={`${sizePreview.value}%`}
      resetLabel={t('pet.defaultSize')}
      onReset={() => {
        sizePreview.setValue(100);
        void run(() => sizePreview.commit(100));
      }}
      min={60}
      max={160}
      step={5}
      value={sizePreview.value}
      disabled={!snapshot || busy}
      onChange={(e) => sizePreview.setValue(Number(e.target.value))}
      onPointerUp={(e) => void run(() => sizePreview.commit(Number(e.currentTarget.value)))}
      onKeyUp={(e) => {
        if (
          [
            'Enter',
            ' ',
            'ArrowUp',
            'ArrowDown',
            'ArrowLeft',
            'ArrowRight',
            'PageUp',
            'PageDown',
            'Home',
            'End',
          ].includes(e.key)
        )
          void run(() => sizePreview.commit(sizePreview.value));
      }}
    />
  );
  const desktop = (
    <div className="space-y-4">
      {snapshot?.rendererUnavailableReason &&
      snapshot.rendererUnavailableReason !== 'renderer-not-installed' ? (
        <p className="text-sm text-amber-600">
          {t('pet.pluginOff')} · <code>{snapshot.rendererUnavailableReason}</code>
        </p>
      ) : null}
      <section className="space-y-3">
        <div className="space-y-2 rounded-2xl bg-muted/50 p-3">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              {snapshot?.rendererMode === 'plugin-host'
                ? t('pet.external')
                : snapshot?.rendererMode === 'protocol-test'
                  ? t('pet.protocolPreview')
                  : t('pet.builtin', { species: t('pet.species.' + character) })}
            </span>
            <span data-testid="desktop-pet-current-phase">
              {t('pet.phase.' + (snapshot?.target.phase ?? 'idle'))}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <IconCommand
              primary
              label={t('pet.show')}
              icon={<Play size={16} />}
              busy={busy}
              disabled={
                busy ||
                (snapshot?.rendererMode === 'none' &&
                  (snapshot.host !== null ||
                    snapshot.rendererUnavailableReason !== 'renderer-not-installed'))
              }
              onClick={() => void run(openDesktopPetWindow)}
            />
            <IconCommand
              label={t('pet.hide')}
              icon={<EyeOff size={16} />}
              busy={busy}
              onClick={() => void run(hideDesktopPet)}
            />
            <IconCommand
              label={t('pet.reset')}
              icon={<RotateCcw size={16} />}
              busy={busy}
              onClick={() => void run(resetDesktopPetPosition)}
            />
            <IconCommand
              label={t('pet.close')}
              icon={<X size={16} />}
              busy={busy}
              onClick={() => void run(shutdownDesktopPet)}
            />
          </div>
        </div>
        <PetPlacement
          percent={sizePreview.value}
          disabled={busy || !snapshot}
          sizeControl={sizeControl}
        />
        <div className="flex items-center gap-3 rounded-2xl border bg-muted/30 p-3">
          <Power className="size-4 shrink-0 text-teal-700 dark:text-teal-300" />
          <Label htmlFor="pet-startup" className="flex-1 cursor-pointer text-sm leading-snug">
            {t('pet.startup')}
          </Label>
          <Switch
            id="pet-startup"
            aria-label={t('pet.startup')}
            checked={!!snapshot?.showOnStartup}
            disabled={!snapshot || busy}
            onCheckedChange={(v) => void run(() => setDesktopPetStartup(v))}
          />
        </div>
      </section>

      {(snapshot?.rendererMode === 'plugin-host' ||
        snapshot?.host ||
        snapshot?.rendererUnavailableReason?.startsWith('plugin-')) && (
        <details
          onToggle={(e) => setManage(e.currentTarget.open)}
          className="rounded-xl border p-3"
        >
          <summary>{t('pet.manage')}</summary>
          {manage && <DesktopPetPluginPanel />}
        </details>
      )}
      {(error || snapshot?.host?.errorCode) && (
        <details
          onToggle={(e) => setDiagnose(e.currentTarget.open)}
          className="rounded-xl border p-3"
        >
          <summary>{t('pet.details')}</summary>
          {diagnose && <DesktopPetDiagnosticsPanel />}
        </details>
      )}
      {error ? <p className="break-words text-sm text-destructive">{error}</p> : null}
    </div>
  );
  const test = (
    <div className="space-y-2">
      <h3 className="font-medium">{t('pet.studio.real')}</h3>
      {error && (
        <p role="alert" className="break-words text-sm text-destructive">
          {error}
        </p>
      )}
      <section className="space-y-3 rounded-xl border p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{t('pet.aiPreview')}</h3>
          {testMode && <span className="text-xs text-teal-600">{t('pet.playing')}</span>}
        </div>
        <p className="text-xs text-muted-foreground">{t('pet.hint')}</p>
        <PresetInfo phase={phase} />
        <div className="grid items-end gap-3 grid-cols-1">
          <PetSelect
            label={t('pet.event')}
            value={phase}
            onSelect={setPhase}
            options={TEST_PHASES.map((value) => ({ value, label: t('pet.phase.' + value) }))}
          />
          <label className="grid gap-1 text-xs">
            <span>
              {t('pet.bubble')} · {Array.from(bubbleText).length}/{bubbleLimit}
            </span>
            <Input
              aria-label={t('pet.bubble')}

              value={bubbleText}
              placeholder={t('pet.blank')}
              onChange={(e) => setBubbleText(limitBubble(e.target.value))}
            />
          </label>
          <PetSelect
            label={t('pet.duration')}
            value={String(durationMs)}
            onSelect={(v) => setDurationMs(Number(v))}
            options={[1, 2, 3, 5, 10, 15].map((n) => ({
              value: String(n * 1000),
              label: t('pet.seconds', { count: n }),
            }))}
          />
          {testMode ? (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void run(stopDesktopPetTestSession)}
            >
              <Square size={15} />
              {t('pet.end')}
            </Button>
          ) : (
            <Button disabled={busy || !snapshot} onClick={() => void run(startTest)}>
              <Play size={15} />
              {t('pet.try')}
            </Button>
          )}
        </div>
      </section>
    </div>
  );
  return <PetAppearance desktop={desktop} test={test} builtin={builtin} testing={testMode} />;
}

function IconCommand({
  primary = false,
  label,
  icon,
  busy,
  disabled = false,
  onClick,
}: {
  primary?: boolean;
  label: string;
  icon: React.ReactNode;
  busy: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      className="h-auto min-w-0 flex-col gap-1 rounded-xl px-1 py-2 text-[11px]"
      variant={primary ? 'default' : 'outline'}
      aria-label={label}
      title={label}
      disabled={busy || disabled}
      onClick={onClick}
    >
      {icon}
      <span className="max-w-full truncate">{label}</span>
    </Button>
  );
}
