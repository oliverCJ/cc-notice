import { eyeColors, hasEyes, useEyes } from './petEyes';
import { QuickCalico } from './CalicoGallery';
import { useI18n } from '@/i18n';
import { availableCharacters, useCharacter } from './characters';
import { isTauri } from '@tauri-apps/api/core';
import { Menu } from '@tauri-apps/api/menu';
import { useCoat, coatOptions } from './petCoat';
import { useEffect, useState } from 'react';
import { EyeOff, RotateCcw, Settings, X } from 'lucide-react';

import type { InstalledMascotPackage } from '@/api/mascotPluginApi';
import { usePetTouch } from './usePetTouch';
import { reportDesktopPetStatus, type MascotPluginHostStatus } from '@/api/desktopPetApi';
import type { DesktopPetRuntimeState } from '@/domain/desktopPet';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';
import { CoatPicker } from './PetAppearance';
import { DesktopPetProtocolTestRenderer } from './DesktopPetProtocolTestRenderer';

export type DesktopPetWindowCommand =
  'show' | 'hide' | 'reset-position' | 'open-settings' | 'set-monitor' | 'shutdown';

type DesktopPetWindowProps = {
  runtime: DesktopPetRuntimeState;
  plugins: InstalledMascotPackage[];
  hostStatus: MascotPluginHostStatus | null;
  rendererMode: 'none' | 'protocol-test' | 'canvas-procedural' | 'plugin-host';
  onCommand: (command: DesktopPetWindowCommand) => void;
  onHitRegion?: (region: 'model-body' | 'transparent') => void;
  onDragStart?: () => void;
  onInteractionState?: (state: 'panel-open' | 'panel-closed') => void;
};

export function DesktopPetWindow({
  runtime,
  plugins,
  hostStatus,
  rendererMode,
  onCommand,
  onHitRegion,
  onDragStart,
  onInteractionState,
}: DesktopPetWindowProps) {
  const t = useI18n();
  const [panelOpen, setPanelOpen] = useState(false);

  const [character, choose] = useCharacter();
  const [coat, select, library] = useCoat(character);
  const colors = coatOptions(character);
  const eyes = useEyes(character);
  const eyeItems = eyeColors.map((value) => ({
    text: t('pet.eyes.' + value),
    checked: !eyes.state.split && eyes.state.both === value,
    action: () => {
      eyes.choose(value);
    },
  }));
  const toggleEyes = {
    text: t('pet.eyes.enable'),
    checked: eyes.state.split,
    action: () => {
      eyes.toggle();
    },
  };
  const swapEyes = {
    text: t('pet.eyes.exchange'),
    enabled: eyes.state.split,
    action: () => {
      eyes.swap();
    },
  };
  const builtin = rendererMode === 'canvas-procedural';
  const touchEnabled = usePetTouch();
  // 只在真实、可见的内置窗口启用局部跟踪；舞台和插件不向原生层订阅。
  const hover = builtin && touchEnabled && runtime.visibility === 'visible' && !panelOpen;
  useEffect(() => {
    if (!isTauri() || !hover) return;
    const update = (value: boolean) =>
      void reportDesktopPetStatus('local-hover', value).catch((error) =>
        console.warn('failed to configure local pet hover', error)
      );
    update(true);
    return () => update(false);
  }, [hover]);
  async function popup() {
    const menu = await Menu.new({
      items: [
        {
          text: t('pet.changePet'),
          items: availableCharacters.map((id) => ({
            text: t('pet.species.' + id) + ' · ' + t('pet.name.' + id),
            checked: id === character,
            action: () => choose(id),
          })),
        },
        {
          enabled: colors.length > 0,
          text: t('pet.changeCoat'),
          items: colors.map((id) => ({
            text: t('pet.coat.' + id),
            checked: id === coat,
            action: () => select(id),
          })),
        },
        ...(hasEyes(character)
          ? [
              {
                text: t('pet.eyes.menu'),
                items: [...eyeItems, { item: 'Separator' as const }, toggleEyes, swapEyes],
              },
            ]
          : []),
        ...(character === 'calico'
          ? [
              { text: t('pet.gallery.shuffle'), action: library.random },
              { text: t('pet.gallery.back'), enabled: library.canGoBack, action: library.previous },
              {
                text: t(library.saved ? 'pet.gallery.unsave' : 'pet.gallery.save'),
                action: library.toggle,
              },
            ]
          : []),
        { text: t('pet.settings'), action: () => onCommand('open-settings') },
        { item: 'Separator' },
        { text: t('pet.reset'), action: () => onCommand('reset-position') },
        { text: t('pet.hide'), action: () => onCommand('hide') },
        { text: t('pet.close'), action: () => onCommand('shutdown') },
      ],
    });
    try {
      await menu.popup();
    } finally {
      await menu.close();
    }
  }
  function closeMenu() {
    setPanelOpen(false);
    onInteractionState?.('panel-closed');
  }
  useEffect(() => {
    if (!panelOpen) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
    };
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [panelOpen, onInteractionState]);
  const activePlugin = plugins.find((plugin) => plugin.kind === 'plugin') ?? null;

  return (
    <main
      data-testid="desktop-pet-window"
      data-renderer-mode={rendererMode}
      data-phase={runtime.phase}
      onMouseDownCapture={(e) => {
        if (panelOpen && !(e.target as Element).closest('section')) closeMenu();
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        if (builtin && isTauri()) {
          void popup().catch(() => setPanelOpen(true));
          return;
        }
        setPanelOpen(true);
        onInteractionState?.('panel-open');
      }}
      className="relative h-screen w-screen overflow-hidden bg-transparent"
    >
      {rendererMode === 'protocol-test' ? (
        <DesktopPetProtocolTestRenderer runtime={runtime} />
      ) : rendererMode === 'canvas-procedural' ? (
        <DesktopPetCanvasRenderer
          runtime={runtime}
          coat={coat}
          onHitRegion={onHitRegion}
          onDragStart={onDragStart}
        />
      ) : null}
      {panelOpen ? (
        <section
          aria-label={t('pet.statusTitle')}
          className="absolute bottom-1 right-1 z-40 w-[244px] max-w-[calc(100%-8px)] max-h-[calc(100%-8px)] overflow-y-auto rounded-md border border-neutral-700 bg-neutral-950/95 text-neutral-100 shadow-xl"
        >
          <header className="flex h-9 items-center justify-between border-b border-neutral-800 px-2.5">
            <strong className="text-xs font-semibold">
              {builtin
                ? `${t('pet.name.' + character)} · ${t('pet.species.' + character)}`
                : (activePlugin?.id ??
                  (rendererMode === 'protocol-test' ? t('pet.protocol') : t('pet.missing')))}
            </strong>
            <button
              type="button"
              aria-label={t('pet.closePanel')}
              title={t('pet.closePanel')}
              onClick={() => {
                setPanelOpen(false);
                onInteractionState?.('panel-closed');
              }}
              className="flex h-7 w-7 items-center justify-center text-neutral-400 hover:text-white"
            >
              <X size={15} />
            </button>
          </header>
          {builtin ? (
            <div className="p-1.5">
              {character === 'calico' && <QuickCalico library={library} />}
              {colors.length > 0 && (
                <CoatPicker character={character} coat={coat} select={select} />
              )}
              {hasEyes(character) && (
                <section
                  aria-label={t('pet.eyes.menu')}
                  className="mt-1 border-t border-neutral-700 pt-1.5 text-[11px]"
                >
                  <strong className="px-1.5 text-neutral-300">{t('pet.eyes.menu')}</strong>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {[...eyeItems, toggleEyes].map((item) => (
                      <button
                        type="button"
                        key={item.text}
                        className="rounded-full border border-transparent px-1.5 py-1 hover:bg-slate-400/20 aria-pressed:border-current"
                        aria-pressed={item.checked}
                        onClick={item.action}
                      >
                        {item.text}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={!swapEyes.enabled}
                      className="rounded-full px-1.5 py-1 hover:bg-slate-400/20 disabled:opacity-40"
                      onClick={swapEyes.action}
                    >
                      {swapEyes.text}
                    </button>
                  </div>
                </section>
              )}
            </div>
          ) : (
            <div className="space-y-2 px-2.5 py-2 text-[11px]">
              <StatusRow label={t('pet.status')} value={activePlugin?.state ?? 'fallback'} />
              <StatusRow
                label={t('pet.permissions')}
                value={activePlugin?.requestedPermissions.join(', ') || 'none'}
              />
              <StatusRow label="Renderer" value={rendererMode} />
              <StatusRow label={t('pet.runtime')} value={hostStatus?.state ?? 'none'} />
              {hostStatus?.errorCode ? (
                <p className="break-all text-red-300">{hostStatus.errorCode}</p>
              ) : null}
              {activePlugin?.lastError ? (
                <p className="break-words text-red-300">{activePlugin.lastError}</p>
              ) : null}
            </div>
          )}
          <footer className="grid grid-cols-4 border-t border-neutral-800">
            <CommandButton
              label={t('pet.center')}
              icon={<RotateCcw size={16} />}
              onClick={() => {
                if (builtin) closeMenu();
                onCommand('reset-position');
              }}
            />
            <CommandButton
              label={t('pet.options')}
              icon={<Settings size={16} />}
              onClick={() => {
                if (builtin) closeMenu();
                onCommand('open-settings');
              }}
            />
            <CommandButton
              label={t('pet.hideShort')}
              icon={<EyeOff size={16} />}
              onClick={() => {
                if (builtin) closeMenu();
                onCommand('hide');
              }}
            />
            <CommandButton
              label={t('pet.close')}
              icon={<X size={16} />}
              onClick={() => {
                if (builtin) closeMenu();
                onCommand('shutdown');
              }}
            />
          </footer>
        </section>
      ) : null}
    </main>
  );
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-neutral-500">{label}</span>
      <span className="min-w-0 break-all text-right text-neutral-200">{value}</span>
    </div>
  );
}

function CommandButton({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex h-10 items-center justify-center border-r border-neutral-800 text-neutral-400 last:border-r-0 hover:bg-neutral-900 hover:text-white"
    >
      {icon}
    </button>
  );
}
