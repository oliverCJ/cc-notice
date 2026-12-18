import { act, renderHook } from '@testing-library/react';
import { vi, test, expect } from 'vitest';
import { usePetSizePreview } from './usePetSizePreview';

test('throttles size preview to the newest value', async () => {
  vi.useFakeTimers();
  const save = vi.fn().mockResolvedValue(undefined);
  const { result } = renderHook(() =>
    usePetSizePreview({ initialValue: 100, disabled: false, save })
  );
  act(() => {
    result.current.setValue(110);
    result.current.setValue(120);
    result.current.setValue(135);
  });
  expect(result.current.value).toBe(135);
  expect(save).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(60));
  await act(async () => {});
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith(135);
  vi.useRealTimers();
});
test('commit flushes immediately and cancel prevents pending save', async () => {
  vi.useFakeTimers();
  const save = vi.fn().mockResolvedValue(undefined);
  const { result, unmount } = renderHook(() =>
    usePetSizePreview({ initialValue: 100, disabled: false, save })
  );
  act(() => result.current.setValue(120));
  await act(async () => result.current.commit(140));
  expect(save).toHaveBeenCalledWith(140);
  act(() => result.current.setValue(150));
  act(() => result.current.cancel());
  act(() => vi.advanceTimersByTime(100));
  expect(save).toHaveBeenCalledTimes(1);
  unmount();
  vi.useRealTimers();
});
test('disabled hook updates preview without saving', async () => {
  const save = vi.fn();
  const { result } = renderHook(() =>
    usePetSizePreview({ initialValue: 100, disabled: true, save })
  );
  act(() => result.current.setValue(140));
  expect(result.current.value).toBe(140);
  await act(async () => result.current.commit());
  expect(save).not.toHaveBeenCalled();
});

test('a delayed preview cannot overtake a committed size', async () => {
  vi.useFakeTimers();
  try {
    let finish!: () => void;
    const preview = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        })
    );
    const save = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      usePetSizePreview({ initialValue: 100, disabled: false, save, preview })
    );
    act(() => result.current.setValue(125));
    await act(async () => vi.advanceTimersByTimeAsync(60));
    expect(preview).toHaveBeenCalledWith(125);
    act(() => result.current.setValue(130));
    await act(async () => vi.advanceTimersByTimeAsync(60));
    expect(preview).toHaveBeenCalledTimes(1);
    let commit!: Promise<void>;
    act(() => {
      commit = result.current.commit(145);
    });
    expect(save).not.toHaveBeenCalled();
    await act(async () => {
      finish();
      await commit;
    });
    expect(save).toHaveBeenCalledWith(145);
    expect(preview).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
