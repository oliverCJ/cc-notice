import { memo, useRef, useState } from 'react';
import { ChevronDown, Copy, Heart, RotateCcw, Shuffle } from 'lucide-react';
import { useI18n } from '@/i18n';
import {
  bibIndex,
  bibs,
  calicoPresets,
  code,
  parseCode,
  span,
  type CalicoChoice,
} from '@/domain/calicoPattern';
import { CalicoPet } from './CalicoPet';
import type { CalicoLibrary } from './calicoLibrary';

const chip =
  'inline-flex items-center justify-center gap-1 rounded-lg border border-current/15 bg-background/60 px-2 py-1.5 text-xs hover:bg-teal-500/10 disabled:opacity-40 aria-pressed:bg-teal-700 aria-pressed:text-white';
const tabs = ['featured', 'litter', 'favorites', 'recent'] as const;
const Portrait = memo(function Portrait({ coat }: { coat: CalicoChoice }) {
  return (
    <svg
      aria-hidden="true"
      data-portrait={coat}
      className="mx-auto w-full max-w-24"
      viewBox="52 -7 216 165"
    >
      <CalicoPet portrait body={null} coat={coat} />
    </svg>
  );
});
export function QuickCalico({ library: l }: { library: CalicoLibrary }) {
  const t = useI18n();
  return (
    <div className="my-1 flex flex-wrap gap-1.5">
      <button
        type="button"
        className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs text-white hover:bg-teal-800"
        onClick={l.random}
      >
        <Shuffle size={13} />
        {t('pet.gallery.shuffle')}
      </button>
      <button type="button" className={chip} disabled={!l.canGoBack} onClick={l.previous}>
        <RotateCcw size={13} />
        {t('pet.gallery.back')}
      </button>
      <button type="button" aria-pressed={l.saved} className={chip} onClick={l.toggle}>
        <Heart size={13} fill={l.saved ? 'currentColor' : 'none'} />
        {t(l.saved ? 'pet.gallery.unsave' : 'pet.gallery.save')}
      </button>
      {l.temporary && (
        <span role="alert" className="w-full text-xs text-amber-600">
          {t('pet.saveFailed')}
        </span>
      )}
    </div>
  );
}
export function CalicoGallery({ library: l }: { library: CalicoLibrary }) {
  const t = useI18n();
  const [open, expand] = useState(false),
    [tab, show] = useState<(typeof tabs)[number]>('featured'),
    [pool, replace] = useState<CalicoChoice[]>([]),
    [page, setPage] = useState(0),
    [notice, report] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const seed = parseCode(l.current);
  const label = (id: CalicoChoice) => (parseCode(id) === null ? t('pet.coat.' + id) : id);
  const list =
    tab === 'featured'
      ? calicoPresets
      : tab === 'favorites'
        ? l.favorites
        : tab === 'recent'
          ? l.recent
          : pool;
  const last = Math.max(0, Math.ceil(list.length / 9) - 1),
    pos = Math.min(page, last);
  function lookup() {
    const id = parseCode(input.current!.value);
    if (id === null) {
      report('invalid');
      return;
    }
    l.select(code(id));
    report('');
    input.current!.value = '';
  }
  async function copy() {
    const value = l.current;
    try {
      await navigator.clipboard.writeText(value);
      report('copied');
    } catch {
      if (input.current) {
        input.current.value = value;
        input.current.select();
        report('manual');
      }
    }
  }
  return (
    <section className="rounded-xl border border-teal-700/20 bg-background/60 p-2.5 text-foreground">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => expand(!open)}
        className="flex w-full items-center justify-between gap-2 text-sm font-semibold"
      >
        <span>{t('pet.gallery.title')}</span>
        <span className="ml-auto text-xs font-normal text-teal-700 dark:text-teal-300">
          {label(l.current)}
        </span>
        <ChevronDown size={16} className={open ? 'rotate-180' : ''} />
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <QuickCalico library={l} />
          {seed !== null && (
            <div>
              <div className="mb-1 text-xs font-medium">{t('pet.gallery.bib')}</div>
              <div className="flex flex-wrap gap-1">
                {bibs.map((b, i) => (
                  <button
                    key={b.mid}
                    type="button"
                    className={chip}
                    aria-pressed={bibIndex(seed) === i}
                    onClick={() => l.select(code((seed % span) + i * span))}
                  >
                    <span
                      className="size-3 rounded-full border border-black/10"
                      style={{ background: b.mid }}
                    />
                    {t('pet.bib.' + i)}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-1 border-t pt-2">
            {tabs.map((id) => (
              <button
                type="button"
                key={id}
                className={chip}
                aria-pressed={tab === id}
                onClick={() => {
                  if (id === 'litter' && !pool.length) replace(l.draw(9));
                  show(id);
                  setPage(0);
                }}
              >
                {t('pet.gallery.' + id)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {list.slice(pos * 9, pos * 9 + 9).map((id) => {
              const n = parseCode(id);
              return (
                <button
                  key={id}
                  type="button"
                  title={label(id)}
                  aria-label={label(id)}
                  aria-pressed={l.current === id}
                  onClick={() => l.select(id)}
                  className="min-w-0 rounded-xl border border-transparent bg-stone-200/50 p-1 hover:bg-teal-500/10 aria-pressed:border-teal-600 aria-pressed:bg-teal-500/15 dark:bg-slate-700/60"
                >
                  <Portrait coat={id} />
                  <span className="block truncate text-[11px]">
                    {n === null ? (
                      label(id)
                    ) : (
                      <>
                        <span
                          className="mr-1 inline-block size-2 rounded-full border border-black/10"
                          style={{ background: bibs[bibIndex(n)].mid }}
                        />
                        {id.slice(4)}
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          {!list.length && <p className="text-xs opacity-70">{t('pet.gallery.empty')}</p>}
          {tab === 'litter' && (
            <button type="button" className={chip + ' w-full'} onClick={() => replace(l.draw(9))}>
              {t('pet.gallery.reroll')}
            </button>
          )}
          {last > 0 && (
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                className={chip}
                disabled={!pos}
                onClick={() => setPage(pos - 1)}
              >
                {t('pet.gallery.prev')}
              </button>
              {pos + 1} / {last + 1}
              <button
                type="button"
                className={chip}
                disabled={pos === last}
                onClick={() => setPage(pos + 1)}
              >
                {t('pet.gallery.next')}
              </button>
            </div>
          )}
          <div className="flex flex-wrap gap-1 border-t pt-2">
            <input
              ref={input}
              aria-label={t('pet.gallery.code')}
              className="min-w-0 flex-1 basis-28 rounded-lg border bg-background px-2 py-1 font-mono text-xs"
              placeholder="HJ1-284622-4"
              maxLength={32}
              onChange={() => report('')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  lookup();
                }
              }}
            />
            <button type="button" className={chip} onClick={lookup}>
              {t('pet.gallery.load')}
            </button>
            {seed !== null && (
              <button type="button" className={chip} onClick={copy}>
                <Copy size={12} />
                {t('pet.gallery.copy')}
              </button>
            )}
          </div>
          {notice && (
            <p className="text-xs" role={notice === 'invalid' ? 'alert' : 'status'}>
              {t('pet.gallery.' + notice)}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
