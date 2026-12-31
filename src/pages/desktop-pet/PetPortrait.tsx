import { memo } from 'react';
import { CalicoPet } from './CalicoPet';
import { RedPanda, type Coat } from './RedPanda';
import { GingerPet } from './GingerPet';
import { DoudouPet } from './DoudouPet';
import { DengpaoPet } from './DengpaoPet';
import { isCalico } from '@/domain/calicoPattern';
import { defaultGingerCoat, isGingerCoat, isDengpaoCoat, type PetCoat } from './petCoat';
import type { Character } from './characters';
// 头像只用静态造型，不创建动画时钟，也不注册输入监听。
export const PetPortrait = memo(function PetPortrait({
  character,
  coat,
  full = false,
}: {
  character: Character;
  coat: PetCoat;
  full?: boolean;
}) {
  return (
    <svg
      aria-hidden="true"
      className="block size-full pointer-events-none"
      data-pet-avatar={character}
      viewBox={full ? '0 -68 320 368' : character === 'panda' ? '42 25 223 178' : '50 -7 220 169'}
    >
      {character === 'calico' ? (
        <CalicoPet body={null} portrait={!full} coat={isCalico(coat) ? coat : 'native'} />
      ) : character === 'doudou' ? (
        <DoudouPet body={null} />
      ) : character === 'ginger' ? (
        <GingerPet body={null} coat={isGingerCoat(coat) ? coat : defaultGingerCoat} />
      ) : character === 'dengpao' ? (
        <DengpaoPet body={null} coat={isDengpaoCoat(coat) ? coat : 'lynx'} />
      ) : (
        <RedPanda body={null} coat={coat as Coat} />
      )}
    </svg>
  );
});
