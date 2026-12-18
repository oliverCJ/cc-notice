import { useCallback, useEffect, useRef, useState } from 'react';

type Args = {
  initialValue: number;
  disabled: boolean;
  save: (value: number) => Promise<void>;
  preview?: (value: number) => Promise<void>;
  onError?: (error: unknown) => void;
};

export function usePetSizePreview({ initialValue, disabled, save, preview = save, onError }: Args) {
  const [value, setValueState] = useState(initialValue);
  const timer = useRef<number>();
  const latest = useRef(initialValue);
  const running = useRef<Promise<void>>();
  const generation = useRef(0);
  const cancel = useCallback(() => {
    generation.current++;
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }, []);

  // 设置快照只用于初始化，不反向触发原生缩放。
  useEffect(() => {
    cancel();
    latest.current = initialValue;
    setValueState(initialValue);
  }, [initialValue, cancel]);
  useEffect(() => cancel, [cancel, disabled]);

  const setValue = useCallback(
    (next: number) => {
      latest.current = next;
      setValueState(next);
      if (disabled || timer.current !== undefined) return;
      const token = generation.current;
      const flush = () => {
        if (running.current) {
          timer.current = window.setTimeout(flush, 60);
          return;
        }
        timer.current = undefined;
        running.current = Promise.resolve()
          .then(() => {
            if (token === generation.current) return preview(latest.current);
          })
          .catch((error) => {
            if (token === generation.current) onError?.(error);
          })
          .finally(() => {
            running.current = undefined;
          });
      };
      timer.current = window.setTimeout(flush, 60);
    },
    [disabled, preview, onError]
  );

  const commit = useCallback(
    async (next = latest.current) => {
      cancel();
      if (disabled) return;
      latest.current = next;
      setValueState(next);
      // 已发出的窗口操作不可撤销，先等它结束，再应用最终值。
      if (running.current) await running.current;
      await save(next);
    },
    [cancel, disabled, save]
  );
  return { value, setValue, commit, cancel };
}
