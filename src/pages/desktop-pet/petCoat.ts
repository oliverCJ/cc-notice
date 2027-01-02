import { lampKey as dengpaoKey, migrateLamp } from './petEyes';
import { isCalico, calicoPresets, type CalicoChoice } from '@/domain/calicoPattern';
import { useCalicoLibrary } from './calicoLibrary';
import { useEffect, useState } from 'react';
import { coats, coatKey, savedCoat, type Coat } from './RedPanda';
import type { Character } from './characters';

const gingerKey = 'cc-notice.pet.coat.ginger';

const changeEvent = 'pet-coat';
// 存储缺失或无效时与静态头像、动态画布共用第一个选项，不改写旧偏好。
const gingerCoats = ['golden', 'orangeWhite', 'orangeTabby'] as const;
export const defaultGingerCoat = gingerCoats[0];
export type GingerCoat = (typeof gingerCoats)[number];
const dengpaoCoats = ['lynx', 'bicolor', 'mist'] as const;
export type DengpaoCoat = (typeof dengpaoCoats)[number];
export type PetCoat = Coat | GingerCoat | DengpaoCoat | CalicoChoice;
export function isDengpaoCoat(value: string | null): value is DengpaoCoat {
  return dengpaoCoats.some((coat) => coat === value);
}
export function isGingerCoat(value: string | null): value is GingerCoat {
  return gingerCoats.some((coat) => coat === value);
}
const pandaCoats = Object.keys(coats) as Coat[];
export function coatOptions(character: Character): readonly PetCoat[] {
  if (character === 'calico') return calicoPresets;
  if (character === 'dengpao') return dengpaoCoats;
  return character === 'ginger' ? gingerCoats : character === 'panda' ? pandaCoats : [];
}
function savedCatCoat<T extends string>(key: string, options: readonly T[]): T {
  try {
    const raw = localStorage.getItem(key);
    const saved = key === dengpaoKey && (raw === 'mistBlue' || raw === 'mistGold') ? 'mist' : raw;
    return options.find((value) => value === saved) ?? options[0];
  } catch {
    return options[0];
  }
}

// 不迁移小熊猫的原键；各角色独立保存，切换角色不串色。
export function useCoat(character: Character) {
  const library = useCalicoLibrary();
  const [panda, setPanda] = useState(savedCoat);
  const [ginger, setGinger] = useState(() => savedCatCoat(gingerKey, gingerCoats));
  const [dengpao, setDengpao] = useState(() => savedCatCoat(dengpaoKey, dengpaoCoats));
  useEffect(() => {
    migrateLamp();
    const sync = (event: Event) => {
      const key = event instanceof StorageEvent ? event.key : (event as CustomEvent<string>).detail;
      if (!key || key === coatKey) setPanda(savedCoat());
      if (!key || key === gingerKey) setGinger(savedCatCoat(gingerKey, gingerCoats));
      if (!key || key === dengpaoKey) {
        migrateLamp();
        setDengpao(savedCatCoat(dengpaoKey, dengpaoCoats));
      }
    };
    window.addEventListener('storage', sync);
    window.addEventListener(changeEvent, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(changeEvent, sync);
    };
  }, []);
  function select(value: PetCoat) {
    if (isCalico(value)) {
      if (character === 'calico') library.select(value);
      return;
    }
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
    character === 'calico'
      ? library.current
      : character === 'dengpao'
        ? dengpao
        : character === 'ginger'
          ? ginger
          : panda,
    select,
    library,
    {
      panda,
      ginger,
      dengpao,
      calico: library.current,
      doudou: panda,
      corgi: panda,
      yellowDog: panda,
    },
  ] as const;
}
