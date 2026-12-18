import { describe, expect, test } from 'vitest';

import { createDesktopPetGazeState, stepDesktopPetGaze } from './desktopPetGazeController';

describe('desktop pet gaze controller', () => {
  test('responds smoothly on both axes and stays within the eye ellipse', () => {
    let state = createDesktopPetGazeState();
    for (let frame = 0; frame < 30; frame += 1) {
      state = stepDesktopPetGaze(state, { x: 1, y: -1 }, 16);
    }

    expect(state.x).toBeGreaterThan(0.25);
    expect(state.y).toBeLessThan(-0.2);
    expect((state.x / 1) ** 2 + (state.y / 0.75) ** 2).toBeLessThanOrEqual(1.001);
  });

  test('uses a center dead zone and does not jitter for identical targets', () => {
    let state = createDesktopPetGazeState();
    for (let frame = 0; frame < 120; frame += 1) {
      state = stepDesktopPetGaze(state, { x: 0.01, y: -0.01 }, 16);
    }
    expect(state.x).toBeCloseTo(0, 3);
    expect(state.y).toBeCloseTo(0, 3);

    const settled = state;
    state = stepDesktopPetGaze(state, { x: 0.01, y: -0.01 }, 16);
    expect(Math.abs(state.x - settled.x)).toBeLessThan(0.001);
    expect(Math.abs(state.y - settled.y)).toBeLessThan(0.001);
  });

  test('returns smoothly to center when input is unavailable', () => {
    let state = { ...createDesktopPetGazeState(), x: 0.8, y: 0.4 };
    const first = stepDesktopPetGaze(state, null, 16);
    expect(first.x).toBeLessThan(0.8);
    expect(first.x).toBeGreaterThan(0);

    state = first;
    for (let frame = 0; frame < 180; frame += 1) {
      state = stepDesktopPetGaze(state, null, 16);
    }
    expect(state.x).toBeCloseTo(0, 2);
    expect(state.y).toBeCloseTo(0, 2);
  });
});

test('same elapsed time gives the same gaze across 30, 60 and 120 Hz', () => {
  const at = (hz: number) => {
    let s = createDesktopPetGazeState();
    for (let i = 0; i < hz / 5; i++) s = stepDesktopPetGaze(s, { x: 0.9, y: -0.15 }, 1000 / hz);
    return s.x;
  };
  expect(at(30)).toBeCloseTo(at(120), 3);
  expect(at(60)).toBeCloseTo(at(120), 3);
});
