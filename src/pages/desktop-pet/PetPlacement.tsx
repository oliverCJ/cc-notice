import { PetSelect } from './PetControls';
import { useEffect, useRef, useState, type ReactNode, type PointerEvent } from 'react';
import { Monitor, RefreshCw, Move } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getDesktopPetMonitors,
  getDesktopPetHome,
  setDesktopPetHome,
  resetDesktopPetPosition,
  type DesktopPetMonitorView,
  type PetHome,
} from '@/api/desktopPetApi';
import { useI18n } from '@/i18n';
import { useCoat } from './petCoat';
import { useCharacter } from './characters';
import { PetPortrait } from './PetPortrait';
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const corner = (monitorId: string): PetHome => ({ monitorId, x: 1, y: 1 });
export function PetPlacement({
  percent,
  sizeControl,
  disabled = false,
}: {
  percent: number;
  sizeControl?: ReactNode;
  disabled?: boolean;
}) {
  const t = useI18n(),
    [character] = useCharacter(),
    [coat] = useCoat(character);
  const [list, monitors] = useState<DesktopPetMonitorView[]>([]),
    [saved, remember] = useState<PetHome | null>(null),
    [pos, move] = useState<PetHome | null>(null),
    [busy, lock] = useState(false),
    [error, report] = useState(''),
    [revision, reload] = useState(0);
  const drag = useRef<{
    id: number;
    from: PetHome;
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  useEffect(() => {
    let disposed = false;
    lock(true);
    report('');
    Promise.all([getDesktopPetMonitors(), getDesktopPetHome()])
      .then(([screens, home]) => {
        if (disposed) return;
        const usable = screens.filter((m) => m.workArea.width > 0 && m.workArea.height > 0);
        const primary = usable.find((m) => m.primary) ?? usable[0];
        if (!primary) throw new Error('display unavailable');
        monitors(usable);
        remember(home);
        move(
          home && usable.filter((m) => m.id === home.monitorId).length === 1
            ? home
            : corner(primary.id)
        );
      })
      .catch(() => {
        if (!disposed) report('loadError');
      })
      .finally(() => {
        if (!disposed) lock(false);
      });
    return () => {
      disposed = true;
    };
  }, [revision]);
  const main = list.find((m) => m.primary) ?? list[0];
  const screen = list.find((m) => m.id === pos?.monitorId);
  const missing = saved && list.filter((m) => m.id === saved.monitorId).length !== 1;
  const home = saved && !missing ? saved : main ? corner(main.id) : null;
  const dirty =
    pos && home && (pos.monitorId !== home.monitorId || pos.x !== home.x || pos.y !== home.y);
  async function persist(value: PetHome | null) {
    if (!main || busy || disabled) return;
    lock(true);
    report('');
    try {
      await setDesktopPetHome(value);
      remember(value);
      move(value ?? corner(main.id));
      try {
        await resetDesktopPetPosition();
      } catch {
        report('homeApplyError');
      }
    } catch {
      report('homeSaveError');
    } finally {
      lock(false);
    }
  }
  function update(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    move({
      ...d.from,
      x: clamp(d.from.x + (e.clientX - d.x) / d.w),
      y: clamp(d.from.y + (e.clientY - d.y) / d.h),
    });
  }
  function cancel() {
    if (drag.current) move(drag.current.from);
    drag.current = null;
  }
  // 主屏原点附近会有菜单栏/Dock 偏移。优先比较主位移轴，避免把 1× 副屏的起点与 2× 主屏宽度作比较。
  function displayLabel(m: DesktopPetMonitorView) {
    const area = m.workArea;
    const dx = area.x - main.workArea.x,
      dy = area.y - main.workArea.y;
    const direction = m.primary
      ? 'primary'
      : !dx && !dy
        ? 'external'
        : Math.abs(dx) >= Math.abs(dy)
          ? dx < 0
            ? 'left'
            : 'right'
          : dy < 0
            ? 'above'
            : 'below';
    const same = list.filter((item) => item.name === m.name);
    const suffix = same.length > 1 ? ` (${same.indexOf(m) + 1})` : '';
    return `${t('pet.display.' + direction)} · ${m.name}${suffix} · ${area.width} × ${area.height}`;
  }
  const unavailable = disabled || busy;
  const area = screen?.workArea;
  // 与 Rust fit_pet 一致：工作区、窗口宽高均为物理像素，百分比相对于可移动距离。
  const width = area
    ? Math.min(Math.floor((320 * percent) / 100), area.width, Math.floor((area.height * 320) / 368))
    : 0;
  const height = Math.round((width * 368) / 320);
  return (
    <section className="min-w-0 space-y-3 rounded-2xl border bg-card p-3 text-sm">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold">
          <Monitor size={16} className="text-teal-700 dark:text-teal-300" />
          {t('pet.homeTitle')}
        </h3>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={unavailable}
          aria-label={t('pet.refresh')}
          onClick={() => reload((n) => n + 1)}
        >
          <RefreshCw size={15} />
        </Button>
      </div>
      {missing && (
        <p className="text-xs text-amber-700 dark:text-amber-300">{t('pet.homeMissing')}</p>
      )}
      {pos && screen && area && (
        <>
          {list.length > 1 ? (
            <PetSelect
              compact
              label={t('pet.monitor')}
              value={pos.monitorId}
              disabled={unavailable}
              onSelect={(monitorId) => move({ ...pos, monitorId })}
              options={list.map((m) => ({ value: m.id, label: displayLabel(m) }))}
            />
          ) : (
            <p className="truncate text-xs text-muted-foreground">{displayLabel(screen)}</p>
          )}
          <div
            className="relative mx-auto overflow-hidden rounded-xl bg-[radial-gradient(circle_at_76%_22%,#fff9dc_0_7%,transparent_7.5%),linear-gradient(#b8dfd9,#fbe1c7_72%,#efbca0)]"
            style={{
              aspectRatio: `${area.width}/${area.height}`,
              width: `min(100%,${(250 * area.width) / area.height}px)`,
            }}
          >
            <button
              type="button"
              aria-label={t('pet.homeDrag')}
              disabled={unavailable}
              style={{
                width: `${(width * 100) / area.width}%`,
                height: `${(height * 100) / area.height}%`,
                left: `${pos.x * 100}%`,
                top: `${pos.y * 100}%`,
                transform: `translate(-${pos.x * 100}%,-${pos.y * 100}%)`,
              }}
              className="absolute cursor-grab touch-none select-none rounded-lg border border-dashed border-teal-900/60 bg-white/25 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700 active:cursor-grabbing"
              onPointerDown={(e) => {
                if (e.button !== 0 || drag.current) return;
                const el = e.currentTarget,
                  r = el.getBoundingClientRect(),
                  b = el.parentElement!.getBoundingClientRect();
                drag.current = {
                  id: e.pointerId,
                  from: pos,
                  x: e.clientX,
                  y: e.clientY,
                  w: Math.max(1, b.width - r.width),
                  h: Math.max(1, b.height - r.height),
                };
                el.setPointerCapture?.(e.pointerId);
                el.focus();
              }}
              onPointerMove={update}
              onPointerUp={(e) => {
                if (drag.current?.id === e.pointerId) {
                  update(e);
                  drag.current = null;
                }
              }}
              onPointerCancel={cancel}
              onLostPointerCapture={cancel}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  cancel();
                  return;
                }
                if (!e.key.startsWith('Arrow') || drag.current) return;
                e.preventDefault();
                const step = e.shiftKey ? 0.1 : 0.01;
                move({
                  ...pos,
                  x: clamp(
                    pos.x + step * (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft'))
                  ),
                  y: clamp(
                    pos.y + step * (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp'))
                  ),
                });
              }}
            >
              <PetPortrait character={character} coat={coat} full />
            </button>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <Move size={15} />
            <span className="flex-1">{t('pet.homeHint')}</span>
            <span>
              {Math.round(pos.x * 100)}% · {Math.round(pos.y * 100)}%
            </span>
          </div>
          {sizeControl}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={unavailable || (!dirty && !missing)}
              onClick={() => void persist(pos)}
            >
              {t('pet.homeSave')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={unavailable || !dirty}
              onClick={() => move(home)}
            >
              {t('pet.homeUndo')}
            </Button>
            {saved && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={unavailable}
                onClick={() => void persist(null)}
              >
                {t('pet.homeClear')}
              </Button>
            )}
          </div>
          <p role="status" className="text-xs text-muted-foreground">
            {t(dirty ? 'pet.homeDraft' : 'pet.homeUsage')}
          </p>
        </>
      )}
      {!area && sizeControl}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {t('pet.' + error)}
        </p>
      )}
    </section>
  );
}
