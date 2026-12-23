import { CalicoPet } from './CalicoPet';
import { GingerPet } from './GingerPet';
import type { GingerCoat } from './petCoat';

export function GardenPet({
  breed,
  body,
  coat = 'orangeWhite',
}: {
  breed: 'calico' | 'ginger';
  body: React.Ref<SVGPathElement>;
  coat?: GingerCoat;
}) {
  return breed === 'calico' ? <CalicoPet body={body} /> : <GingerPet body={body} coat={coat} />;
}
