import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { PetOutputFields } from './PetReactionFields';
import { createDefaultOutputForType } from '../rules/rule-profile-utils/outputOptions';
import type { PetReaction } from '@/domain/petReaction';
test('new completion is smart, old cheer is not migrated and changes are reversible', () => {
  expect(createDefaultOutputForType('desktop-pet', 'agent.completed').petReaction?.mode).toBe(
    'smart'
  );
  const old = { action: 'cheer', expression: 'smile', bubbleText: '原文' } as const;
  const change = vi.fn();
  const duration = vi.fn();
  function Form() {
    const [v, set] = useState<PetReaction>(old);
    return (
      <PetOutputFields
        value={v}
        change={(next) => {
          change(next);
          set(next);
        }}
        duration={2500}
        onDuration={duration}
        internalEvent="agent.failed"
      />
    );
  }
  const v = render(<Form />);
  expect(screen.getByLabelText('播放方式')).toHaveValue('repeat');
  expect(change).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '指定意图' }));
  fireEvent.change(screen.getByLabelText('表达意图'), { target: { value: 'help' } });
  fireEvent.change(screen.getByLabelText('回应程度'), { target: { value: 'warm' } });
  expect(change).toHaveBeenLastCalledWith(
    expect.objectContaining({ mode: 'intent', intent: 'help', level: 'warm', bubbleText: '原文' })
  );
  fireEvent.click(screen.getByLabelText('显示文字'));
  expect(screen.getByLabelText('气泡内容')).toHaveValue('原文');
  expect(screen.getByLabelText('气泡内容')).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '智能回应' }));
  expect(change).toHaveBeenLastCalledWith(
    expect.objectContaining({ mode: 'smart', action: 'auto', bubbleText: '原文', showText: false })
  );
  expect(duration).not.toHaveBeenCalled();
  v.unmount();
  render(<Form />);
  expect(screen.getByLabelText('动作')).toHaveValue('cheer');
  expect(screen.getByLabelText('气泡内容')).toHaveValue('原文');
  expect(screen.getByLabelText('播放时长')).toHaveValue('2500');
});
