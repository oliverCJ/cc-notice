import { useI18n } from '@/i18n';
import { characters, useCharacter, type Character } from './characters';
import { interactionKey, readInteraction, type PetReaction } from '@/domain/petReaction';
import { ReactionFields } from './PetReactionFields';
import { useEffect, useState } from 'react';
import { coats, coatKey, savedCoat, type Coat } from './RedPanda';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';
import { createDesktopPetRuntime } from '@/domain/desktopPet';

// 同源窗口共享外观，预览不连接输入服务或改动真实会话。
export function useCoat() {
  const [coat, setCoat] = useState(savedCoat);
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === coatKey) setCoat(savedCoat());
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, []);
  function select(value: Coat) {
    setCoat(value);
    try {
      localStorage.setItem(coatKey, value);
    } catch {
      console.warn('Could not save pet appearance');
    }
  }
  return [coat, select] as const;
}
export function CoatPicker({ coat, select }: { coat: Coat; select: (value: Coat) => void }) {
  const t = useI18n();
  return (
    <div className="flex flex-wrap gap-1" aria-label={t('pet.colors')}>
      {(Object.keys(coats) as Coat[]).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={coat === value}
          className="flex items-center gap-1 rounded-full border border-transparent px-1.5 py-1 text-[11px] hover:bg-slate-400/20 aria-pressed:border-current"
          onClick={() => select(value)}
        >
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: coats[value][1] }} />
          {t('pet.coat.' + value)}
        </button>
      ))}
    </div>
  );
}
const idle = createDesktopPetRuntime();
export function PetAppearance() {
  const t = useI18n();
  const [coat, select] = useCoat();
  const [character, choose] = useCharacter();
  const [touch, setTouch] = useState(() => {
    const v = readInteraction();
    return v.action === 'auto'
      ? { ...v, action: 'wave' as const, expression: 'smile' as const }
      : v;
  });
  const [mode, setMode] = useState<'demo' | 'touch'>('demo');
  const [applied, setApplied] = useState(false);
  const [warning, setWarning] = useState(false);
  function change(next: PetReaction) {
    setTouch(next);
    setMode('touch');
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
    <section className="grid items-center gap-4 rounded-2xl border bg-gradient-to-br from-amber-50 via-orange-50 to-teal-50 p-4 text-stone-800 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950 dark:text-stone-100 sm:grid-cols-[40%_1fr]">
      <div className="relative mx-auto aspect-square w-full max-w-60">
        <DesktopPetCanvasRenderer
          runtime={idle}
          preview
          coat={coat}
          reaction={mode === 'touch' ? touch : undefined}
        />
      </div>
      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="text-lg font-bold">
            {t('pet.name.' + character)}{' '}
            <span className="text-xs font-normal opacity-70">{t('pet.species.' + character)}</span>
          </h3>
          <button
            type="button"
            className="text-xs underline underline-offset-4"
            onClick={() => setMode('demo')}
          >
            {t('pet.demo')}
          </button>
        </div>
        <div className="flex flex-wrap gap-2" aria-label={t('pet.choose')}>
          {(Object.keys(characters) as Character[]).map((id) => (
            <button
              type="button"
              key={id}
              aria-pressed={character === id}
              className="rounded-xl border bg-background/70 px-3 py-2 text-xs text-foreground aria-pressed:border-teal-600 aria-pressed:bg-teal-600 aria-pressed:text-white"
              onClick={() => choose(id)}
            >
              {t('pet.species.' + id)} · {t('pet.name.' + id)}
            </button>
          ))}
        </div>
        {character === 'panda' && <CoatPicker coat={coat} select={select} />}
        <div className="space-y-1.5 rounded-xl bg-background/80 p-3 text-foreground">
          <h4 className="text-sm font-semibold">{t('pet.preview')}</h4>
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
      </div>
    </section>
  );
}
