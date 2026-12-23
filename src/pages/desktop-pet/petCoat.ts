import { useEffect, useState } from 'react';
import { coats, coatKey, savedCoat, type Coat } from './RedPanda';
import type { Character } from './characters';

const gingerKey = 'cc-notice.pet.coat.ginger';
const changeEvent = 'pet-coat';
const gingerCoats = ['orangeWhite', 'orangeTabby'] as const;
export type GingerCoat = (typeof gingerCoats)[number];
export type PetCoat = Coat | GingerCoat;
export function isGingerCoat(value: string | null): value is GingerCoat {
  return value === 'orangeWhite' || value === 'orangeTabby';
}
const pandaCoats = Object.keys(coats) as Coat[];
export function coatOptions(character: Character): readonly PetCoat[] {
  return character === 'ginger' ? gingerCoats : character === 'panda' ? pandaCoats : [];
}
function savedGinger(): GingerCoat {
  try {
    const value = localStorage.getItem(gingerKey);
    if (isGingerCoat(value)) return value;
  } catch {
    // 禁用本地存储时仍可在当前视图切换。
  }
  return 'orangeWhite';
}

// 保留小熊猫原有存储键；两份偏好同步更新，换角色不出现上一只的毛色。
export function useCoat(character: Character) {
  const [panda, setPanda] = useState(savedCoat);
  const [ginger, setGinger] = useState(savedGinger);
  useEffect(() => {
    const sync = (event: Event) => {
      const key = event instanceof StorageEvent ? event.key : (event as CustomEvent<string>).detail;
      if (!key || key === coatKey) setPanda(savedCoat());
      if (!key || key === gingerKey) setGinger(savedGinger());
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
    const key = isGingerCoat(value) ? gingerKey : coatKey;
    if (isGingerCoat(value)) setGinger(value);
    else setPanda(value);
    try {
      localStorage.setItem(key, value);
      window.dispatchEvent(new CustomEvent(changeEvent, { detail: key }));
    } catch {
      console.warn('Could not save pet appearance');
    }
  }
  return [character === 'ginger' ? ginger : panda, select] as const;
}
