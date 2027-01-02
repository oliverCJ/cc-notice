import { useId } from 'react';
import type { Character } from './characters';
import { useEyes, type EyeColor } from './petEyes';

// 顺序为底部高光、主色、过渡、深色、眼睑阴影；画面左眼始终为 -1，不受组内镜像影响。
export const palettes = {
  ice: ['#c6f3ff', '#87c1e0', '#527d9e', '#2b4861', '#152134'],
  aqua: ['#d0fff3', '#7edcd2', '#349d9f', '#235f69', '#12333c'],
  jade: ['#def9a6', '#8ed188', '#4b995e', '#285d42', '#143326'],
  olive: ['#fff2b2', '#d6cc8e', '#aba36a', '#736e47', '#373631'],
  amber: ['#fff3ac', '#f5cb72', '#ce8c35', '#945121', '#4d2914'],
  copper: ['#ffe4a8', '#ffa666', '#d26129', '#8f3921', '#48201c'],
  silver: ['#f5f7ff', '#c4cdd8', '#8792a3', '#565e70', '#282f40'],
} as const satisfies Record<Exclude<EyeColor, 'native'>, readonly string[]>;
export const silverIris = ['#ebdb99', '#b7b56a', '#818a50', '#413e25'];
export type Tint = readonly string[] | undefined;
export function useIris(cat: Character) {
  const { state } = useEyes(cat);
  return (side: number): Tint => {
    const choice = state.split ? (side < 0 ? state.left : state.right) : state.both;
    return choice === 'native' ? undefined : palettes[choice];
  };
}
export function IrisGradient({ id, colors }: { id: string; colors: readonly string[] }) {
  return (
    <radialGradient id={id} cx=".51" cy=".94" r=".86">
      {colors.map((c, i) => (
        <stop key={i} offset={i / (colors.length - 1)} stopColor={c} />
      ))}
    </radialGradient>
  );
}
// 渐变与眼球局部绑定，原生时继续引用毛色自己的渐变，不替换瞳孔或外部动作节点。
export function IrisDisk({
  tint,
  fill,
  r,
  clipPath,
}: {
  tint: Tint;
  fill: string;
  r: number;
  clipPath?: string;
}) {
  const id = 'iris' + useId().replace(/:/g, '');
  return (
    <>
      {tint && (
        <defs>
          <IrisGradient id={id} colors={tint} />
        </defs>
      )}
      <circle r={r} fill={tint ? `url(#${id})` : fill} clipPath={clipPath} />
    </>
  );
}
