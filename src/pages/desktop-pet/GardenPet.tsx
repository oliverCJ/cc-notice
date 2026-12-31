import type { CalicoChoice } from '@/domain/calicoPattern';
import { CalicoPet } from './CalicoPet';
import { GingerPet } from './GingerPet';
import { defaultGingerCoat, type GingerCoat } from './petCoat';

export function GardenPet({
  breed,
  calico,
  shoulder,
  body,
  coat = defaultGingerCoat,
}: {
  shoulder?: boolean;
  breed: 'calico' | 'ginger';
  body: React.Ref<SVGPathElement>;
  coat?: GingerCoat;
  calico?: CalicoChoice;
}) {
  return breed === 'calico' ? (
    <CalicoPet coat={calico} shoulder={shoulder} body={body} />
  ) : (
    <GingerPet shoulder={shoulder} body={body} coat={coat} />
  );
}
