import { useSyncExternalStore } from 'react';
const key = 'cc-notice.pet.touch.enabled';
const changed = 'pet-touch-changed';
// 只同步开关；每个窗口保留自己的局部接触状态。
function read() {
  try {
    return localStorage.getItem(key) !== 'false';
  } catch {
    return true;
  }
}
function subscribe(sync: () => void) {
  const storage = (e: StorageEvent) => {
    if (!e.key || e.key === key) sync();
  };
  window.addEventListener('storage', storage);
  window.addEventListener(changed, sync);
  return () => {
    window.removeEventListener('storage', storage);
    window.removeEventListener(changed, sync);
  };
}
export function usePetTouch() {
  return useSyncExternalStore(subscribe, read, () => true);
}
export function setPetTouch(enabled: boolean) {
  try {
    localStorage.setItem(key, String(enabled));
    window.dispatchEvent(new Event(changed));
    return true;
  } catch {
    return false;
  }
}
