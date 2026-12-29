import { useId } from 'react';
// 保持渐变与引用同属角色实例，换毛色时只更新颜色，不重建关节。
export function ShoulderBloom({ color }: { color: string }) {
  const id = useId().replace(/:/g, '') + 'shoulder';
  return (
    <>
      <defs>
        <radialGradient id={id}>
          <stop offset=".37" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse data-part="shoulderBloom" rx="34" ry="29" fill={`url(#${id})`} opacity="0" />
    </>
  );
}
