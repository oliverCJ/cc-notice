import { useI18n } from '@/i18n';
import { useEffect, useState } from 'react';

import { getDesktopPetControlSnapshot, type DesktopPetControlSnapshot } from '@/api/desktopPetApi';
import { getMascotPluginDiagnostics, type MascotPluginDiagnostic } from '@/api/mascotPluginApi';

export function DesktopPetDiagnosticsPanel() {
  const t = useI18n();
  const [snapshot, setSnapshot] = useState<DesktopPetControlSnapshot | null>(null);
  const [diagnostics, setDiagnostics] = useState<MascotPluginDiagnostic[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    void Promise.all([getDesktopPetControlSnapshot(), getMascotPluginDiagnostics()])
      .then(([nextSnapshot, nextDiagnostics]) => {
        if (disposed) return;
        setSnapshot(nextSnapshot);
        setDiagnostics(nextDiagnostics);
      })
      .catch((nextError) => {
        if (!disposed) setError(nextError instanceof Error ? nextError.message : String(nextError));
      });
    return () => {
      disposed = true;
    };
  }, []);

  return (
    <div className="space-y-5">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <DiagnosticValue label="Renderer" value={snapshot?.rendererMode ?? 'unknown'} />
        <DiagnosticValue
          label={t('pet.rendererStatus')}
          value={snapshot?.rendererUnavailableReason ?? 'ready'}
        />
        <DiagnosticValue
          label="Surface"
          value={snapshot?.surface?.visibility ?? t('pet.noWindow')}
        />
        <DiagnosticValue label="Host" value={snapshot?.host?.state ?? t('pet.notStarted')} />
      </section>

      {snapshot?.host?.errorCode ? (
        <section className="space-y-1 border-l-2 border-destructive pl-3 text-sm">
          <p className="break-all font-medium text-destructive">{snapshot.host.errorCode}</p>
          <p className="break-words text-muted-foreground">{snapshot.host.errorMessage}</p>
          <p className="text-xs text-muted-foreground">
            exit={snapshot.host.exitCode ?? '-'} crashes={snapshot.host.crashCount}
          </p>
        </section>
      ) : null}

      {diagnostics.map((diagnostic) => (
        <section
          key={`${diagnostic.pluginId}:${diagnostic.code}`}
          className="space-y-1 border-l-2 border-destructive pl-3 text-sm"
        >
          <p className="break-all font-medium text-destructive">{diagnostic.code}</p>
          <p className="break-words text-muted-foreground">{diagnostic.message}</p>
          <p className="break-all text-xs text-muted-foreground">{diagnostic.pluginId}</p>
        </section>
      ))}
      {error ? <p className="break-words text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

function DiagnosticValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border-l-2 border-border pl-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="break-all text-sm font-medium">{value}</p>
    </div>
  );
}
