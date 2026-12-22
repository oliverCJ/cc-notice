import { useEffect, useState } from 'react';
import type { PetMotionMap } from '@/domain/petReaction';

export const characters = {
  panda: { kind: 'animal' },
  corgi: { kind: 'animal' },
  yellowDog: { kind: 'animal' },
  calico: { kind: 'animal' },
  ginger: { kind: 'animal' },
  doudou: { kind: 'animal' },
} as const satisfies Record<string, PetMotionMap>;
export type Character = keyof typeof characters;
const key = 'cc-notice.pet.character';
export function savedCharacter(): Character {
  try {
    const id = localStorage.getItem(key);
    return id && Object.prototype.hasOwnProperty.call(characters, id) ? (id as Character) : 'panda';
  } catch {
    return 'panda';
  }
}
export function useCharacter() {
  const [character, set] = useState(savedCharacter);
  useEffect(() => {
    const sync = () => set(savedCharacter());
    window.addEventListener('storage', sync);
    window.addEventListener('pet-character', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pet-character', sync);
    };
  }, []);
  function choose(id: Character) {
    set(id);
    try {
      localStorage.setItem(key, id);
      window.dispatchEvent(new Event('pet-character'));
    } catch {
      console.warn('Could not save pet selection');
    }
  }
  return [character, choose] as const;
}
