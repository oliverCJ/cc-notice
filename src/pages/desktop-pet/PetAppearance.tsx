import { EyePicker } from './EyePicker';
import { hasEyes } from './petEyes';
import { CalicoGallery } from './CalicoGallery';
import { isCalico } from '@/domain/calicoPattern';
import { useI18n } from '@/i18n';
import { availableCharacters, useCharacter, type Character } from './characters';
import { interactionKey, readInteraction, type PetReaction } from '@/domain/petReaction';
import { ReactionFields } from './PetReactionFields';
import { useState, type ReactNode } from 'react';
import { Hand, Palette, MessagesSquare, Monitor, ShieldCheck, Check } from 'lucide-react';
import { PetPortrait } from './PetPortrait';
import { DesktopPetInputPrivacyPanel } from './DesktopPetInputPrivacyPanel';
import { coats } from './RedPanda';
import { coatOptions, isGingerCoat, isDengpaoCoat, useCoat, type PetCoat } from './petCoat';
import {
  useStudio,
  PetStudioStage,
  StudioActions,
  StudioMessages,
  TouchControls,
} from './PetStudioStage';

function swatch(value: PetCoat) {
  if (value === 'mist') return 'linear-gradient(135deg,#bcb1a7 50%,#faf9f6 50%)';
  if (isDengpaoCoat(value))
    return value === 'lynx'
      ? 'linear-gradient(135deg,#725849 50%,#dfc9ad 50%)'
      : 'linear-gradient(135deg,#453b43 50%,#fffaf1 50%)';
  if (value === 'golden') return 'linear-gradient(135deg,#885532,#e4ac66 48%,#fff1d8)';
  if (isGingerCoat(value))
    return value === 'orangeWhite' ? 'linear-gradient(135deg,#eb9949 50%,#fff5dc 50%)' : '#e48d38';
  if (isCalico(value)) return 'linear-gradient(120deg,#443538 33%,#fff6e5 33% 66%,#db8548 66%)';
  return coats[value][1];
}
export function CoatPicker({
  character,
  coat,
  select,
  portraits = false,
}: {
  character: Character;
  coat: PetCoat;
  select: (value: PetCoat) => void;
  portraits?: boolean;
}) {
  const t = useI18n();
  if (portraits)
    return (
      <div
        aria-label={t('pet.colors')}
        className={
          character === 'ginger' || character === 'dengpao'
            ? 'grid grid-cols-3 gap-3'
            : 'grid grid-cols-2 gap-3'
        }
      >
        {coatOptions(character).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={coat === value}
            onClick={() => select(value)}
            className="relative flex min-w-0 flex-col items-center gap-1 rounded-xl border border-transparent bg-muted/60 px-1 py-2 text-[13px] font-medium transition-colors hover:bg-accent aria-pressed:border-teal-600 aria-pressed:bg-teal-500/10"
          >
            <span className="block h-[clamp(58px,8vh,84px)] w-full">
              <PetPortrait character={character} coat={value} />
            </span>
            {t('pet.coat.' + value)}
            {coat === value && (
              <Check
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 size-4 rounded-full bg-teal-700 p-0.5 text-white"
              />
            )}
          </button>
        ))}
      </div>
    );
  return (
    <div className="flex flex-wrap gap-1" aria-label={t('pet.colors')}>
      {coatOptions(character).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={coat === value}
          className="flex items-center gap-1 rounded-full border border-transparent px-1.5 py-1 text-[11px] hover:bg-slate-400/20 aria-pressed:border-current"
          onClick={() => select(value)}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{
              background: swatch(value),
            }}
          />
          {t('pet.coat.' + value)}
        </button>
      ))}
    </div>
  );
}

const tabs = ['look', 'interact', 'message', 'desktop', 'privacy'] as const;
const icons = [Palette, Hand, MessagesSquare, Monitor, ShieldCheck];
export function PetAppearance({
  desktop,
  test,
  builtin = true,
  testing = false,
}: {
  desktop?: ReactNode;
  test?: ReactNode;
  builtin?: boolean;
  testing?: boolean;
}) {
  const [tab, open] = useState<(typeof tabs)[number]>('look');
  const active = !builtin && (tab === 'look' || tab === 'interact') ? 'desktop' : tab;
  const t = useI18n();
  const [character, choose] = useCharacter();
  const [coat, select, library, colors] = useCoat(character);
  const [touch, setTouch] = useState(() => {
    const v = readInteraction();
    return v.action === 'auto'
      ? { ...v, action: 'wave' as const, expression: 'smile' as const }
      : v;
  });
  const studio = useStudio(character);
  const [focus, setFocus] = useState(false);
  const detail = focus && active === 'look' && hasEyes(character);
  const [applied, setApplied] = useState(false);
  const [warning, setWarning] = useState(false);
  function change(next: PetReaction) {
    setTouch(next);
    studio.play(next.action, next);
    setApplied(false);
  }
  function apply() {
    try {
      localStorage.setItem(interactionKey, JSON.stringify(touch));
      setWarning(false);
      setApplied(true);
    } catch {
      setWarning(true);
    }
  }
  return (
    <section className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.52fr)_minmax(360px,1fr)] lg:h-[clamp(640px,calc(100dvh-144px),980px)]">
      <div className="flex min-w-0 flex-col gap-3 lg:h-full lg:min-h-0">
        {builtin ? (
          <>
            <PetStudioStage focus={detail} studio={studio} coat={coat} touch={touch} />
            <section className="rounded-2xl border bg-card p-3">
              <div className="mb-2 flex items-baseline justify-between">
                <h2 className="font-semibold">{t('pet.studio.pets')}</h2>
                <small className="text-xs text-muted-foreground">{t('pet.studio.keep')}</small>
              </div>
              <div className="grid grid-cols-5 gap-2" aria-label={t('pet.choose')}>
                {availableCharacters.map((id) => (
                  <button
                    type="button"
                    key={id}
                    aria-pressed={character === id}
                    onClick={() => {
                      setFocus(false);
                      choose(id);
                      studio.play('idle');
                    }}
                    className="relative flex min-w-0 flex-col items-center gap-1 rounded-xl border border-transparent bg-muted/60 py-2 text-xs hover:bg-accent aria-pressed:border-teal-600 aria-pressed:bg-teal-500/10"
                  >
                    <div className="h-[clamp(48px,7vh,82px)] w-full">
                      <PetPortrait character={id} coat={colors[id]} />
                    </div>
                    <span className="sr-only">{t('pet.species.' + id)} · </span>
                    <b>{t('pet.name.' + id)}</b>
                    {character === id && (
                      <Check
                        size={14}
                        className="absolute right-1 top-1 rounded-full bg-teal-700 text-white"
                      />
                    )}
                  </button>
                ))}
              </div>
            </section>
          </>
        ) : (
          <div className="rounded-2xl border p-5">{t('pet.studio.disabled')}</div>
        )}
      </div>
      <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border bg-card lg:h-full">
        <div
          role="tablist"
          aria-label={t('nav.petCenter')}
          className="flex shrink-0 gap-1 overflow-x-auto border-b p-2"
        >
          {tabs.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                type="button"
                key={name}
                role="tab"
                aria-selected={active === name}
                disabled={!builtin && i < 2}
                onClick={() => {
                  setFocus(false);
                  open(name);
                }}
                className="flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1 py-2 text-xs disabled:opacity-40 hover:bg-muted aria-selected:bg-teal-500/15 aria-selected:font-semibold aria-selected:text-teal-800 dark:aria-selected:text-teal-200"
              >
                <Icon size={15} />
                {t('pet.studio.' + name)}
              </button>
            );
          })}
        </div>
        {testing && active !== 'message' && (
          <button
            type="button"
            className="bg-amber-100 p-2 text-sm text-amber-950"
            onClick={() => open('message')}
          >
            {t('pet.playing')} · {t('pet.studio.real')}
          </button>
        )}
        <div role="tabpanel" className="min-w-0 space-y-4 overflow-y-auto p-4">
          {builtin && (
            <div hidden={active !== 'look'} className="space-y-3">
              <h2 className="font-semibold">
                {t('pet.name.' + character)}{' '}
                <small className="font-normal text-muted-foreground">
                  {t('pet.species.' + character)}
                </small>
              </h2>
              {character === 'calico' ? (
                <CalicoGallery library={library} />
              ) : coatOptions(character).length > 0 ? (
                <>
                  <h3 className="text-sm font-semibold">{t('pet.eyes.coat')}</h3>
                  <CoatPicker portraits character={character} coat={coat} select={select} />
                </>
              ) : (
                <div className="flex items-center gap-3 rounded-xl bg-teal-500/10 px-3 py-1.5 text-sm text-teal-700 dark:text-teal-200">
                  <div className="h-12 w-16">
                    <PetPortrait character={character} coat={coat} />
                  </div>
                  {t('pet.species.' + character)}
                  <Check className="ml-auto" size={15} />
                </div>
              )}
              {hasEyes(character) && (
                <EyePicker
                  key={character}
                  character={character}
                  coat={coat}
                  focus={detail}
                  onFocus={() => setFocus(!detail)}
                />
              )}
            </div>
          )}
          {active === 'interact' && (
            <div className="space-y-1.5 rounded-xl bg-background/80 p-3 text-foreground">
              <TouchControls studio={studio} />
              <StudioActions studio={studio} />
              <ReactionFields value={touch} change={change} />
              <button
                type="button"
                className="text-xs text-teal-700 dark:text-teal-300"
                onClick={apply}
              >
                {applied ? t('pet.applied') : t('pet.apply')}
              </button>
              {warning && <span role="alert">{t('pet.saveFailed')}</span>}
            </div>
          )}
          {active === 'message' && (
            <>
              {builtin && <StudioMessages studio={studio} />}
              {test}
            </>
          )}
          {active === 'desktop' && desktop}
          {active === 'privacy' && <DesktopPetInputPrivacyPanel />}
        </div>
      </section>
    </section>
  );
}
