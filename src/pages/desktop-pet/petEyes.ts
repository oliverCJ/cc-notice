import { useMemo, useSyncExternalStore } from 'react';
import type { Character } from './characters';

export const eyeColors = [
  'native',
  'ice',
  'aqua',
  'jade',
  'olive',
  'amber',
  'copper',
  'silver',
] as const;
export type EyeColor = (typeof eyeColors)[number];
export type EyeSide = 'left' | 'right';
export type Eyes = {
  split: boolean;
  both: EyeColor;
  left: EyeColor;
  right: EyeColor;
  used: boolean;
};
const initial: Eyes = {
  split: false,
  both: 'native',
  left: 'native',
  right: 'native',
  used: false,
};
export const hasEyes = (id: Character) =>
  id === 'calico' || id === 'ginger' || id === 'doudou' || id === 'dengpao';
export const eyeKey = (id: Character) => `cc-notice.pet.eyes.${id}`;
export const lampKey = 'cc-notice.pet.coat.dengpao';
const change = 'pet-eyes';
// 只订阅一次同窗事件和跨窗存储事件，未变化的快照不触发其他角色重绘。
const listeners = new Set<() => void>();
function notify() {
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  if (!listeners.size) {
    window.addEventListener(change, notify);
    window.addEventListener('storage', notify);
  }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) {
      window.removeEventListener(change, notify);
      window.removeEventListener('storage', notify);
    }
  };
}
function legacy(raw: string | null) {
  return raw === 'mistBlue' ? 'ice' : raw === 'mistGold' ? 'olive' : null;
}
function snapshot(id: Character) {
  if (!hasEyes(id)) return null;
  try {
    const raw = localStorage.getItem(eyeKey(id));
    if (raw !== null || id !== 'dengpao') return raw;
    const both = legacy(localStorage.getItem(lampKey));
    return both ? JSON.stringify({ ...initial, both }) : null;
  } catch {
    return null;
  }
}
function parse(raw: string | null): Eyes {
  if (!raw) return initial;
  try {
    const v = JSON.parse(raw);
    if (
      typeof v?.split === 'boolean' &&
      typeof v.used === 'boolean' &&
      [v.both, v.left, v.right].every((c) => eyeColors.includes(c))
    )
      return v;
  } catch {
    /* 外部编辑的偏好不阻塞启动 */
  }
  return initial;
}
// 先保存眼色再替换旧毛色，避免异常中断丢失旧金眸。已有独立偏好优先。
export function migrateLamp() {
  try {
    const old = localStorage.getItem(lampKey);
    const both = legacy(old);
    if (!both) return;
    const key = eyeKey('dengpao');
    if (localStorage.getItem(key) === null)
      localStorage.setItem(key, JSON.stringify({ ...initial, both }));
    localStorage.setItem(lampKey, 'mist');
    window.dispatchEvent(new Event(change));
  } catch {
    /* 读取时仍能解释旧值 */
  }
}
export function useEyes(id: Character) {
  const raw = useSyncExternalStore(subscribe, () => snapshot(id));
  const state = useMemo(() => parse(raw), [raw]);
  function save(next: Eyes) {
    if (!hasEyes(id)) return false;
    try {
      localStorage.setItem(eyeKey(id), JSON.stringify(next));
      window.dispatchEvent(new Event(change));
      return true;
    } catch {
      return false;
    }
  }
  function choose(color: EyeColor, side?: EyeSide) {
    return save(side ? { ...state, [side]: color } : { ...state, both: color, split: false });
  }
  function toggle(side: EyeSide = 'left') {
    if (state.split) return save({ ...state, split: false, both: state[side] });
    return save(
      state.used
        ? { ...state, split: true }
        : { ...state, split: true, used: true, left: state.both, right: state.both }
    );
  }
  const swap = () => save({ ...state, left: state.right, right: state.left });
  return { state, choose, toggle, swap, reset: () => save(initial) };
}
