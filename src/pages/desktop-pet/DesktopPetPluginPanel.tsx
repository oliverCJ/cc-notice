import { useI18n } from '@/i18n';
import { useCallback, useEffect, useState } from 'react';
import { Check, FileCheck, Play, Power, RefreshCw, ShieldCheck } from 'lucide-react';

import {
  acceptMascotPluginLicense,
  disableMascotPlugin,
  enableMascotPlugin,
  getMascotPlugins,
  grantMascotPluginPermissions,
  selectMascotAsset,
  type InstalledMascotPackage,
} from '@/api/mascotPluginApi';
import { openDesktopPetWindow } from '@/api/desktopPetApi';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function DesktopPetPluginPanel() {
  const t = useI18n();
  const [plugins, setPlugins] = useState<InstalledMascotPackage[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const installed = await getMascotPlugins();
      setPlugins(installed);
      setError(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function togglePlugin(plugin: InstalledMascotPackage) {
    setBusyId(plugin.id);
    try {
      if (plugin.state === 'enabled' || plugin.state === 'running') {
        await disableMascotPlugin(plugin.id);
      } else {
        await enableMascotPlugin(plugin.id);
      }
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    } finally {
      setBusyId(null);
    }
  }

  async function runPluginAction(pluginId: string, action: () => Promise<unknown>) {
    setBusyId(pluginId);
    try {
      await action();
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    } finally {
      setBusyId(null);
    }
  }

  const rendererPlugins = plugins.filter((plugin) => plugin.kind === 'plugin');
  const runtimeProviders = plugins.filter((plugin) => plugin.kind === 'runtime');
  const assetPacks = plugins.filter((plugin) => plugin.kind === 'asset');

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle>{t('pet.plugins')}</CardTitle>
          <CardDescription>{t('pet.pluginHint')}</CardDescription>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t('pet.refreshPlugins')}
            title={t('pet.refresh')}
            onClick={() => void refresh()}
          >
            <RefreshCw size={16} />
          </Button>
          <Button
            type="button"
            size="icon"
            aria-label={t('pet.show')}
            title={t('pet.show')}
            onClick={() => void openDesktopPetWindow()}
          >
            <Play size={16} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {rendererPlugins.length === 0 ? (
          <PluginRow
            id={t('pet.noPlugin')}
            version="-"
            state="not-installed"
            permissions="none"
            onToggle={null}
          />
        ) : (
          rendererPlugins.map((plugin) => (
            <PluginRow
              key={plugin.id}
              id={plugin.id}
              version={plugin.activeVersion}
              state={plugin.state}
              permissions={plugin.requestedPermissions.join(', ') || 'none'}
              onToggle={() => void togglePlugin(plugin)}
              onAcceptLicense={
                plugin.licenseAccepted
                  ? null
                  : () =>
                      void runPluginAction(plugin.id, () => acceptMascotPluginLicense(plugin.id))
              }
              onGrantPermissions={
                plugin.requestedPermissions.every((permission) =>
                  plugin.grantedPermissions.includes(permission)
                )
                  ? null
                  : () =>
                      void runPluginAction(plugin.id, () =>
                        grantMascotPluginPermissions(plugin.id, plugin.requestedPermissions)
                      )
              }
              busy={busyId === plugin.id}
            />
          ))
        )}

        <div className="space-y-2 border-t pt-3 text-sm">
          <p className="text-xs font-medium text-muted-foreground">{t('pet.runtime')}</p>
          {runtimeProviders.length > 0 ? (
            runtimeProviders.map((runtime) => (
              <StatusItem key={runtime.id} id={runtime.id} value={runtime.state} />
            ))
          ) : (
            <StatusItem id={t('pet.noRuntime')} value="none" />
          )}
        </div>

        <div className="space-y-2 border-t pt-3 text-sm">
          <p className="text-xs font-medium text-muted-foreground">{t('pet.assets')}</p>
          {assetPacks.length > 0 ? (
            assetPacks.map((asset) => (
              <div key={asset.id} className="flex items-center justify-between gap-3">
                <StatusItem id={asset.id} value={asset.state} />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`${t('pet.selectAsset')} ${asset.id}`}
                  title={t('pet.selectAsset')}
                  onClick={() => void runPluginAction(asset.id, () => selectMascotAsset(asset.id))}
                >
                  <Check size={16} />
                </Button>
              </div>
            ))
          ) : (
            <StatusItem id={t('pet.noAsset')} value="none" />
          )}
        </div>

        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </CardContent>
    </Card>
  );
}

function StatusItem({ id, value }: { id: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
      <span className="truncate">{id}</span>
      <span className="text-xs text-muted-foreground">{value}</span>
    </div>
  );
}

function PluginRow({
  id,
  version,
  state,
  permissions,
  onToggle,
  onAcceptLicense = null,
  onGrantPermissions = null,
  busy = false,
}: {
  id: string;
  version: string;
  state: string;
  permissions: string;
  onToggle: (() => void) | null;
  onAcceptLicense?: (() => void) | null;
  onGrantPermissions?: (() => void) | null;
  busy?: boolean;
}) {
  const t = useI18n();
  const enabled = state === 'enabled' || state === 'running';
  return (
    <div className="grid items-center gap-3 border-b pb-3 last:border-b-0 sm:grid-cols-[1fr_100px_1fr_auto]">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{id}</p>
        <p className="text-xs text-muted-foreground">{version}</p>
      </div>
      <span className="text-xs text-muted-foreground">{state}</span>
      <span className="truncate text-xs text-muted-foreground">{permissions}</span>
      <div className="flex gap-1">
        {onAcceptLicense ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={busy}
            aria-label={t('pet.acceptId', { id })}
            title={t('pet.license')}
            onClick={onAcceptLicense}
          >
            <FileCheck size={16} />
          </Button>
        ) : null}
        {onGrantPermissions ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={busy}
            aria-label={t('pet.grantId', { id })}
            title={t('pet.grant')}
            onClick={onGrantPermissions}
          >
            <ShieldCheck size={16} />
          </Button>
        ) : null}
        {onToggle ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={busy || Boolean(onAcceptLicense) || Boolean(onGrantPermissions)}
            aria-label={`${enabled ? t('pet.disable') : t('pet.enable')} ${id}`}
            title={enabled ? t('pet.disable') : t('pet.enable')}
            onClick={onToggle}
          >
            <Power size={16} />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
