import { caps } from './desktopPetCaps';
import { expect, test } from 'vitest';
import { PetPawContacts } from './petPawContacts';

test('two held ordinary keys retain the earlier contact on partial release', () => {
  const contacts = new PetPawContacts();
  contacts.update(1, 0, 0);
  const first = contacts.get(0, 0);
  expect(first).toBeDefined();
  contacts.update(2, 0, 200);
  expect(contacts.get(0, 300)).toBe(first);
  expect(contacts.get(1, 300)).toBeDefined();
  contacts.update(1, 0, 350);
  expect(contacts.get(0, 400)).toBe(first);
  expect(contacts.get(1, 400)).toBeUndefined();
  contacts.update(0, 0, 500);
  expect(contacts.get(0, 510)).toBeUndefined();
});

test('successive taps move across both lanes and expire', () => {
  const contacts = new PetPawContacts();
  const positions = new Set<number>();
  for (let t = 0; t < 600; t += 120) {
    contacts.update(0, 0, t, true);
    const cap = contacts.get(0, t) ?? contacts.get(1, t);
    expect(cap).toBeDefined();
    positions.add(cap!.x);
    expect(contacts.get(0, t + 100) ?? contacts.get(1, t + 100)).toBeUndefined();
  }
  expect(positions.size).toBeGreaterThan(2);
});

test('physical left maps to screen right, one paw per half, then returns to earlier zone', () => {
  const c = new PetPawContacts();
  c.zones(1, 1, 0);
  const outer = c.get(1, 140)!;
  expect(outer.x).toBeGreaterThan(175);
  expect(c.get(0, 140)).toBeUndefined();
  c.zones(3, 2, 150);
  expect(c.get(1, 300)!.x).toBeLessThan(outer.x);
  expect(c.get(0, 300)).toBeUndefined();
  c.zones(11, 8, 350);
  const opposite = c.get(0, 500)!;
  expect(opposite.x).toBeGreaterThan(caps.find((cap) => cap.name === 'Numpad4')!.x);
  expect(opposite.x).toBeLessThan(caps.find((cap) => cap.name === 'J')!.x);
  c.zones(9, 0, 550);
  expect(c.get(1, 700)).toBe(outer);
  expect(c.get(0, 700)).toBe(opposite);
  c.zones(8, 0, 750);
  expect(c.get(1, 900)).toBeUndefined();
  expect(c.get(0, 900)).toBe(opposite);
  c.zones(0, 0, 950);
  expect(c.get(0, 1000)).toBeUndefined();
});
test('batched taps stay on their own side and expire', () => {
  const c = new PetPawContacts();
  c.zones(0, 1, 0);
  expect(c.get(1, 50)).toBeDefined();
  expect(c.get(0, 50)).toBeUndefined();
  expect(c.get(1, 120)).toBeUndefined();
});

test('function row, keypad and both modifier hands have separate destinations', () => {
  const c = new PetPawContacts();
  const at = (index: number) => {
    c.zones(1 << index, 1 << index, 200 * index);
    return c.get([4, 15, 17, 19].includes(index) ? 1 : 0, 200 * index + 120)!.name;
  };
  expect(at(4)).toMatch(/^F/);
  expect(at(12)).toMatch(/^Numpad/);
  expect([15, 16, 17, 18, 19, 20].map(at)).toEqual([
    'ShiftLeft',
    'ShiftRight',
    'ControlLeft',
    'ControlRight',
    'AltLeft',
    'AltRight',
  ]);
});
test('release returns to most recent surviving zone on the same side', () => {
  const c = new PetPawContacts();
  c.zones(1 << 15, 1 << 15, 0);
  c.zones((1 << 15) | 1, 1, 200);
  c.zones((1 << 15) | 3, 2, 400);
  c.zones((1 << 15) | 1, 0, 600);
  expect(c.get(1, 700)?.name).toBe('A');
});
