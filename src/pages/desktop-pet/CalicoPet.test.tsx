import { render } from '@testing-library/react';
import { test, expect } from 'vitest';
import { GardenPet } from './GardenPet';

test('花卷预览和桌面同屏时各自使用独立的渐变、裁切和动作层', () => {
  const { container } = render(
    <>
      {[0, 1].map((i) => (
        <svg key={i}>
          <GardenPet breed="calico" body={null} />
        </svg>
      ))}
      <svg>
        <GardenPet breed="ginger" body={null} />
      </svg>
    </>
  );
  const ids = Array.from(container.querySelectorAll('[id]'), (n) => n.id);
  expect(new Set(ids).size).toBe(ids.length);
  const [a, b, ginger] = Array.from(container.querySelectorAll('svg'));
  for (const svg of [a, b]) {
    expect(svg.querySelectorAll('[data-part=profile],[data-part=farLimb]')).toHaveLength(0);
    expect(
      svg.querySelector('[data-part=head]')?.parentElement?.getAttribute('transform')
    ).toContain('scale(0.95)');
    const tail = svg.querySelector('[data-part=tail]')!;
    expect(tail.querySelectorAll('path[data-part=tailSpine]')).toHaveLength(1);
    const bands = tail.querySelector('use[stroke-dasharray]')!;
    expect(bands.getAttribute('href')).toBe('#' + tail.querySelector('path')!.id);
    expect(Number(bands.getAttribute('stroke-width'))).toBeLessThan(
      Number(tail.querySelector('use')!.getAttribute('stroke-width'))
    );
    expect(bands).toHaveAttribute('stroke-linecap', 'butt');
    const local = new Set(Array.from(svg.querySelectorAll('[id]'), (n) => n.id));
    for (const match of svg.innerHTML.matchAll(/(?:url\(#|href="#)([^)"]+)/g))
      expect(local.has(match[1])).toBe(true);
    for (const part of ['pupil', 'openEye', 'closedEye'])
      expect(svg.querySelectorAll(`[data-part=${part}]`)).toHaveLength(2);
    for (const part of [
      'loaf',
      'chestTuft',
      'leftArm',
      'arm',
      'mouth',
      'smile',
      'blush',
      'concern',
      'wonder',
      'mark',
      'keyboard',
    ])
      expect(svg.querySelectorAll(`[data-part=${part}]`)).toHaveLength(1);
  }
  expect(ginger.querySelector('[data-part=loaf]')).toHaveAttribute('visibility', 'hidden');
  const rings = ginger.querySelector('[data-part=tail] use[stroke-dasharray]')!;
  expect(rings).toHaveAttribute('stroke', '#603319');
  expect(ginger.querySelector('[data-part=gingerTip]')).toHaveAttribute('stroke', '#4d352a');
  expect(rings.getAttribute('href')).toBe(
    ginger.querySelector('[data-part=tail] use')!.getAttribute('href')
  );
});

test('后踝至少有前腿四分之三宽，爪尖仍落在原脚底', () => {
  const { container } = render(
    <svg>
      <GardenPet breed="calico" body={null} />
    </svg>
  );
  const paws = container.querySelectorAll('[data-part=hindPaw] path:first-child');
  expect(paws).toHaveLength(2);
  for (const paw of paws) {
    const points = paw
      .getAttribute('d')!
      .match(/-?[\d.]+/g)!
      .map(Number);
    const xs = points.filter((_, i) => i % 2 === 0);
    expect(xs[xs.length - 1] - xs[0]).toBeGreaterThanOrEqual(26);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(36);
    expect(Math.max(...points.filter((_, i) => i % 2 === 1))).toBeLessThanOrEqual(9);
  }
});
