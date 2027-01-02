import { useId, useState } from 'react';
import { ArrowLeftRight, Check, RotateCcw, ScanFace, Shrink } from 'lucide-react';
import { useI18n } from '@/i18n';
import { isCalico } from '@/domain/calicoPattern';
import { resolveCalico } from './CalicoMarkings';
import { looks } from './GingerFur';
import { isGingerCoat, type PetCoat } from './petCoat';
import type { Character } from './characters';
import { eyeColors, useEyes, type EyeColor, type EyeSide } from './petEyes';
import { IrisGradient, palettes, silverIris } from './PetIris';

// 与角色共用原生色值，花卷仍按图鉴种子解析，不改变编号。
function original(cat: Character, coat: PetCoat) {
  if (cat === 'calico' && isCalico(coat)) {
    const { c } = resolveCalico(coat);
    return ['#fff0b2', c.iris, c.iris, '#17242a'];
  }
  if (cat === 'ginger' && isGingerCoat(coat)) return looks[coat].eye;
  return cat === 'doudou' ? silverIris : palettes.ice;
}
function Sample({ colors, small = false }: { colors: readonly string[]; small?: boolean }) {
  const id = 'sample' + useId().replace(/:/g, '');
  return (
    <svg
      aria-hidden="true"
      viewBox="-25 -25 50 50"
      className={
        small
          ? 'size-5 shrink-0'
          : 'size-[clamp(32px,4.4vh,43px)] motion-safe:transition-transform motion-safe:group-hover:scale-110'
      }
    >
      <defs>
        <IrisGradient id={id} colors={colors} />
      </defs>
      <circle r="22" stroke="#242932" strokeWidth="2.1" fill={`url(#${id})`} />
      <path stroke={colors[0]} strokeWidth=".85" opacity=".53" d={rays} />
      <ellipse cy="-1.6" rx="10.4" ry="15.6" fill="#121821" />
      <path d="M-17 -9Q-5 -22 13 -12L9 -6Q-1 -10 -15 -5Z" fill="white" opacity=".16" />
      <ellipse cx="-6" cy="-9" rx="4" ry="3" fill="white" />
      <circle cx="-.4" cy="-12" r="1.45" fill="white" />
      <circle cx="6" cy="5" r="1.45" fill="#fbfcff" />
    </svg>
  );
}
const rays = Array.from({ length: 31 }, (_, i) => {
  const a = (i * Math.PI * 2) / 31;
  const point = (r: number) => `${(Math.sin(a) * r).toFixed(1)} ${(Math.cos(a) * r).toFixed(1)}`;
  return `M${point(11 + (i % 4))}L${point(18 + (i % 3))}`;
}).join('');
const selected =
  'rounded-xl border border-transparent bg-muted/60 hover:bg-accent aria-pressed:border-teal-600 aria-pressed:bg-teal-500/10 aria-pressed:font-semibold aria-pressed:text-teal-800 dark:aria-pressed:text-teal-200';
export function EyePicker({
  character,
  coat,
  focus,
  onFocus,
}: {
  character: Character;
  coat: PetCoat;
  focus: boolean;
  onFocus: () => void;
}) {
  const t = useI18n(),
    eyes = useEyes(character),
    { state: p } = eyes;
  const [side, edit] = useState<EyeSide>('left'),
    [error, warn] = useState(false);
  const active = p.split ? p[side] : p.both;
  const palette = (value: EyeColor) =>
    value === 'native' ? original(character, coat) : palettes[value];
  const label = (name: string) => t('pet.eyes.' + name);
  function sideButton(k: EyeSide) {
    return (
      <button
        type="button"
        aria-label={label(k)}
        aria-pressed={side === k}
        onClick={() => edit(k)}
        className={selected + ' flex min-w-0 items-center justify-center gap-1.5 px-1 py-2'}
      >
        <Sample small colors={palette(p[k])} />
        <span className="flex flex-wrap justify-center gap-x-1.5">
          {label(k + 'Short')}
          <b className="font-semibold text-foreground">{label(p[k])}</b>
        </span>
      </button>
    );
  }
  return (
    <section aria-label={label('title')} className="space-y-2.5 border-t pt-3 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <h3 className="mr-1 text-sm font-semibold">{label('title')}</h3>
        <button
          type="button"
          className="flex items-center gap-1 rounded-lg bg-teal-500/10 px-2 py-1.5 text-teal-700 hover:bg-teal-500/20 dark:text-teal-200"
          aria-pressed={focus}
          onClick={onFocus}
        >
          {focus ? <Shrink size={15} /> : <ScanFace size={15} />}
          {label(focus ? 'full' : 'focus')}
        </button>
        <button
          type="button"
          className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1.5 text-muted-foreground hover:bg-muted disabled:opacity-50"
          disabled={p.both === 'native' && !p.used && !p.split}
          onClick={() => {
            warn(!eyes.reset());
            edit('left');
          }}
        >
          <RotateCcw size={15} />
          {label('reset')}
        </button>
      </div>
      <div
        className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1"
        role="group"
        aria-label={label('mode')}
      >
        {[false, true].map((split) => (
          <button
            key={String(split)}
            type="button"
            className="rounded-lg px-1 py-1.5 text-[13px] text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:text-teal-800 aria-pressed:shadow-sm dark:aria-pressed:text-teal-200"
            aria-pressed={p.split === split}
            onClick={() => {
              if (split !== p.split) warn(!eyes.toggle(side));
            }}
          >
            {label(split ? 'split' : 'same')}
          </button>
        ))}
      </div>
      {p.split && (
        <div className="grid grid-cols-[1fr_32px_1fr] items-center gap-1.5">
          {sideButton('left')}
          <button
            type="button"
            className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
            title={label('swap')}
            aria-label={label('swap')}
            onClick={() => warn(!eyes.swap())}
          >
            <ArrowLeftRight size={17} />
          </button>
          {sideButton('right')}
        </div>
      )}
      <div
        className="grid grid-cols-4 gap-2"
        role="group"
        aria-label={label(p.split ? side : 'same')}
      >
        {eyeColors.map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={value === active}
            onClick={() => warn(!eyes.choose(value, p.split ? side : undefined))}
            className={
              selected + ' group relative flex min-w-0 flex-col items-center gap-1 px-0.5 py-2'
            }
          >
            <Sample colors={palette(value)} />
            {label(value)}
            {value === active && (
              <Check
                aria-hidden="true"
                size={15}
                className="absolute right-1 top-1 rounded-full bg-teal-700 p-0.5 text-white"
              />
            )}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="text-muted-foreground">
        {p.split
          ? `${label('editing')} ${label(side)} · ${label(active)}`
          : label(active === 'native' ? 'follow' : 'keep')}
      </p>
      {error && (
        <p role="alert" className="text-destructive">
          {t('pet.saveFailed')}
        </p>
      )}
    </section>
  );
}
