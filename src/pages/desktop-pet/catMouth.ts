import { smoothStep } from './calicoMotion';

type SetPart = (name: string, key: string, value: string) => void;

// 从 W 中点向下展开，过渡被打断时从上一帧的开度继续。
export function lipScale(lipY: number, amount: number) {
  return `translate(0 ${lipY}) scale(1 ${amount}) translate(0 ${-lipY})`;
}
export function createCatMouth(lipY: number) {
  let smile = 0,
    wonder = 0,
    concern = 0;
  return (
    attr: SetPart,
    expression: 'smile' | 'wonder' | 'concern' | 'neutral',
    dt: number,
    still: boolean
  ) => {
    const step = (value: number, target: boolean) =>
      still
        ? Number(target)
        : target
          ? Math.min(1, value + dt / 160)
          : Math.max(0, value - dt / 160);
    smile = step(smile, expression === 'smile');
    wonder = step(wonder, expression === 'wonder');
    concern = step(concern, expression === 'concern');
    const open = smoothStep(smile + wonder);
    attr('mouth', 'opacity', String(1 - smoothStep(concern)));
    attr('concern', 'opacity', String(smoothStep(concern)));
    attr('smile', 'opacity', String(smoothStep(smile)));
    attr('wonder', 'opacity', String(smoothStep(wonder)));
    const scale = lipScale(lipY, open);
    attr('smile', 'transform', scale);
    attr('wonder', 'transform', scale);
  };
}
