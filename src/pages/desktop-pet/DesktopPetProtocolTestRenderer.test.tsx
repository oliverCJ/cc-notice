import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import { createDesktopPetRuntime, reduceDesktopPetRuntime } from '@/domain/desktopPet';
import { DesktopPetProtocolTestRenderer } from './DesktopPetProtocolTestRenderer';

function runtime() {
  let state = reduceDesktopPetRuntime(
    createDesktopPetRuntime(),
    { type: 'start' },
    '2026-11-16T06:00:00Z'
  );
  state = reduceDesktopPetRuntime(
    state,
    { type: 'reaction', reactionId: 'test', phase: 'thinking', durationMs: 10_000 },
    '2026-11-16T06:00:01Z'
  );
  state = reduceDesktopPetRuntime(
    state,
    { type: 'bubble', text: '协议气泡', durationMs: 10_000 },
    '2026-11-16T06:00:01Z'
  );
  return reduceDesktopPetRuntime(state, { type: 'gaze', x: 0.5, y: -0.25 }, '2026-11-16T06:00:01Z');
}

describe('DesktopPetProtocolTestRenderer', () => {
  test('renders an unmistakable diagnostic surface without character assets', () => {
    render(<DesktopPetProtocolTestRenderer runtime={runtime()} />);

    expect(screen.getByText('协议测试')).toBeInTheDocument();
    expect(screen.getByTestId('protocol-test-phase')).toHaveTextContent('thinking');
    expect(screen.getByText('协议气泡')).toBeInTheDocument();
    expect(screen.getByTestId('protocol-test-gaze')).toHaveStyle({
      left: '75%',
      top: '37.5%',
    });
    expect(screen.queryByTestId('desktop-mascot-gif')).not.toBeInTheDocument();
    expect(screen.queryByTestId('dotlottie')).not.toBeInTheDocument();
  });
});
