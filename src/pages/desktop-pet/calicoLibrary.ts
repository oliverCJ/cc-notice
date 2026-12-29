import { useEffect, useState } from 'react';
import { batch, code, isCalico, parseCode, type CalicoChoice } from '@/domain/calicoPattern';
const currentKey = 'cc-notice.pet.coat.calico',
  favoritesKey = 'cc-notice.pet.calico.favorites.v1';
const change = 'pet-calico-change';
type Data = { current: CalicoChoice; favorites: CalicoChoice[] };
function read(): Data {
  let current: CalicoChoice = 'native';
  try {
    const raw = localStorage.getItem(currentKey);
    if (isCalico(raw)) current = raw;
    const values: unknown = JSON.parse(localStorage.getItem(favoritesKey) ?? '[]');
    return {
      current,
      favorites: Array.isArray(values) ? [...new Set(values.filter(isCalico))] : [],
    };
  } catch {
    return { current, favorites: [] };
  }
}
// 同一窗口直接传递新值，即使本机存储不可写也不回滚到旧毛色。跨窗口以实际保存结果为准。
type Update = { patch: Partial<Data>; temporary: boolean };
export function useCalicoLibrary() {
  const [data, set] = useState(read),
    [recent, remember] = useState<CalicoChoice[]>([]),
    [history, track] = useState<CalicoChoice[]>([]);
  const [temporary, warn] = useState(false);
  useEffect(() => {
    function sync(event: Event) {
      if (event instanceof StorageEvent) {
        if (event.key !== null && event.key !== currentKey && event.key !== favoritesKey) return;
        const fresh = read();
        set((old) =>
          event.key === favoritesKey
            ? { ...old, favorites: fresh.favorites }
            : event.key === currentKey
              ? { ...old, current: fresh.current }
              : fresh
        );
        if (event.key !== favoritesKey) track([]);
        return;
      }
      const { patch, temporary } = (event as CustomEvent<Update>).detail;
      set((old) => ({ ...old, ...patch }));
      warn(temporary);
    }
    window.addEventListener('storage', sync);
    window.addEventListener(change, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(change, sync);
    };
  }, []);
  function write(patch: Partial<Data>) {
    let failed = false;
    try {
      if (patch.current) localStorage.setItem(currentKey, patch.current);
      if (patch.favorites) localStorage.setItem(favoritesKey, JSON.stringify(patch.favorites));
    } catch {
      failed = true;
    }
    window.dispatchEvent(new CustomEvent<Update>(change, { detail: { patch, temporary: failed } }));
  }
  function select(value: CalicoChoice, back = false) {
    if (!isCalico(value) || value === data.current) return;
    if (!back) track((old) => [data.current, ...old].slice(0, 60));
    remember((old) => [value, ...old.filter((n) => n !== value)].slice(0, 60));
    write({ current: value });
  }
  function previous() {
    if (history.length) {
      track(history.slice(1));
      select(history[0], true);
    }
  }
  function draw(count: number) {
    return batch(
      count,
      [data.current, ...recent].map(parseCode).filter((n): n is number => n !== null)
    ).map(code);
  }
  function random() {
    select(draw(1)[0]);
  }
  const saved = data.favorites.includes(data.current);
  function toggle() {
    write({
      favorites: saved
        ? data.favorites.filter((c) => c !== data.current)
        : [data.current, ...data.favorites],
    });
  }
  return {
    ...data,
    select,
    draw,
    random,
    previous,
    canGoBack: history.length > 0,
    recent,
    saved,
    toggle,
    temporary,
  };
}
export type CalicoLibrary = ReturnType<typeof useCalicoLibrary>;
