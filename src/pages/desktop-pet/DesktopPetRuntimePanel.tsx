import { PresetInfo } from './PetReactionFields';
import { bubbleLimit, limitBubble } from '@/domain/petReaction';
import { useI18n } from '@/i18n';
import { useCharacter } from './characters';
import { DesktopPetPluginPanel } from './DesktopPetPluginPanel';
import { DesktopPetDiagnosticsPanel } from './DesktopPetDiagnosticsPanel';
import { PetAppearance } from './PetAppearance';
import { useCallback, useEffect, useRef, useState } from 'react';
import { EyeOff, Play, RotateCcw, Square, X } from 'lucide-react';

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
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const refresh = useCallback(async () => {
    try {
      const nextSnapshot = await getDesktopPetControlSnapshot();
      setSnapshot(nextSnapshot);
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, []);

  useEffect(() => {
    void refresh();
    return () => {
      if (snapshotRef.current?.testSession.mode === 'test') {
        void stopDesktopPetTestSession();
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
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    } finally {
      setBusy(false);
    }
  }

  async function startTest() {
    await startDesktopPetTestSession(phase, bubbleText.trim() || null, durationMs);
  }

  const [manage, setManage] = useState(false);
  const [diagnose, setDiagnose] = useState(false);
  const testMode = snapshot?.testSession.mode === 'test';

  return (
    <div className="space-y-4">
      {snapshot?.rendererMode === 'canvas-procedural' ||
      snapshot?.rendererUnavailableReason === 'renderer-not-installed' ? (
        <PetAppearance />
      ) : null}
      {snapshot?.rendererUnavailableReason &&
      snapshot.rendererUnavailableReason !== 'renderer-not-installed' ? (
        <p className="text-sm text-amber-600">
          {t('pet.pluginOff')} · <code>{snapshot.rendererUnavailableReason}</code>
        </p>
      ) : null}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded-full bg-muted px-2 py-1">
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
        <div className="flex flex-wrap gap-2">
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
          <Button
            type="button"
            variant="outline"
            role="switch"
            aria-checked={!!snapshot?.showOnStartup}
            disabled={!snapshot || busy}
            onClick={() => void run(() => setDesktopPetStartup(!snapshot?.showOnStartup))}
          >
            {t('pet.startup')}
            <span
              aria-hidden="true"
              className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${snapshot?.showOnStartup ? 'bg-primary' : 'bg-input'}`}
            >
              <span
                className={`h-4 w-4 rounded-full bg-background shadow transition-transform motion-reduce:transition-none ${snapshot?.showOnStartup ? 'translate-x-4' : 'translate-x-0'}`}
              />
            </span>
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Label htmlFor="pet-size">{t('pet.size')}</Label>
          <input
            className="w-48 max-w-full cursor-pointer accent-primary"
            type="range"
            id="pet-size"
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
          <output className="text-sm tabular-nums">{sizePreview.value}%</output>
          <Button
            variant="outline"
            size="sm"
            disabled={busy || !snapshot}
            onClick={() => {
              sizePreview.setValue(100);
              void run(() => sizePreview.commit(100));
            }}
          >
            {t('pet.defaultSize')}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t('pet.moveHelp')}</p>
      </section>

      <section className="space-y-3 rounded-xl border p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">{t('pet.aiPreview')}</h3>
          {testMode && <span className="text-xs text-teal-600">{t('pet.playing')}</span>}
        </div>
        <p className="text-xs text-muted-foreground">{t('pet.hint')}</p>
        <PresetInfo phase={phase} />
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_2fr_auto_auto]">
          <label className="grid gap-1 text-xs">
            {t('pet.event')}
            <select
              aria-label={t('pet.event')}
              className="h-9 rounded-lg border bg-background px-2"
              value={phase}
              onChange={(e) => setPhase(e.target.value as MascotPhase)}
            >
              {TEST_PHASES.map((id) => (
                <option key={id} value={id}>
                  {t('pet.phase.' + id)}
                </option>
              ))}
            </select>
          </label>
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
          <label className="grid gap-1 text-xs">
            {t('pet.duration')}
            <select
              aria-label={t('pet.duration')}
              className="h-9 rounded-lg border bg-background px-2"
              value={durationMs}
              onChange={(e) => setDurationMs(Number(e.target.value))}
            >
              {[1, 2, 3, 5, 10, 15].map((n) => (
                <option key={n} value={n * 1000}>
                  {t('pet.seconds', { count: n })}
                </option>
              ))}
            </select>
          </label>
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
      variant={primary ? 'default' : 'outline'}
      aria-label={label}
      title={label}
      disabled={busy || disabled}
      onClick={onClick}
    >
      {icon}
      <span>{label}</span>
    </Button>
  );
}
