import { useEffect, useState } from 'react';
import { coats, coatKey, savedCoat, type Coat } from './RedPanda';
import type { Character } from './characters';

const gingerKey = 'cc-notice.pet.coat.ginger';
const dengpaoKey = 'cc-notice.pet.coat.dengpao';
const changeEvent = 'pet-coat';
const gingerCoats = ['orangeWhite', 'orangeTabby'] as const;
export type GingerCoat = (typeof gingerCoats)[number];
const dengpaoCoats = ['lynx', 'bicolor'] as const;
export type DengpaoCoat = (typeof dengpaoCoats)[number];
export type PetCoat = Coat | GingerCoat | DengpaoCoat;
export function isDengpaoCoat(value: string | null): value is DengpaoCoat {
  return value === 'lynx' || value === 'bicolor';
}
export function isGingerCoat(value: string | null): value is GingerCoat {
  return value === 'orangeWhite' || value === 'orangeTabby';
}
const pandaCoats = Object.keys(coats) as Coat[];
export function coatOptions(character: Character): readonly PetCoat[] {
  if (character === 'dengpao') return dengpaoCoats;
  return character === 'ginger' ? gingerCoats : character === 'panda' ? pandaCoats : [];
}
function savedCatCoat<T extends string>(key: string, options: readonly T[]): T {
  try {
    const saved = localStorage.getItem(key);
    return options.find((value) => value === saved) ?? options[0];
  } catch {
    return options[0];
  }
}

// 不迁移小熊猫的原键；各角色独立保存，切换角色不串色。
export function useCoat(character: Character) {
  const [panda, setPanda] = useState(savedCoat);
  const [ginger, setGinger] = useState(() => savedCatCoat(gingerKey, gingerCoats));
  const [dengpao, setDengpao] = useState(() => savedCatCoat(dengpaoKey, dengpaoCoats));
  useEffect(() => {
    const sync = (event: Event) => {
      const key = event instanceof StorageEvent ? event.key : (event as CustomEvent<string>).detail;
      if (!key || key === coatKey) setPanda(savedCoat());
      if (!key || key === gingerKey) setGinger(savedCatCoat(gingerKey, gingerCoats));
      if (!key || key === dengpaoKey) setDengpao(savedCatCoat(dengpaoKey, dengpaoCoats));
    };
    window.addEventListener('storage', sync);
    window.addEventListener(changeEvent, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(changeEvent, sync);
    };
  }, []);
  function select(value: PetCoat) {
    if (!coatOptions(character).includes(value)) return;
    const key = isDengpaoCoat(value) ? dengpaoKey : isGingerCoat(value) ? gingerKey : coatKey;
    if (isGingerCoat(value)) setGinger(value);
    else if (isDengpaoCoat(value)) setDengpao(value);
    else setPanda(value);
    try {
      localStorage.setItem(key, value);
      window.dispatchEvent(new CustomEvent(changeEvent, { detail: key }));
    } catch {
      console.warn('Could not save pet appearance');
    }
  }
  return [
    character === 'dengpao' ? dengpao : character === 'ginger' ? ginger : panda,
    select,
  ] as const;
}
