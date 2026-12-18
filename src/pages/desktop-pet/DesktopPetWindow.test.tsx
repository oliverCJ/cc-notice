import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { createDesktopPetRuntime, reduceDesktopPetRuntime } from '@/domain/desktopPet';
import { DesktopPetWindow } from './DesktopPetWindow';

function runtime() {
  return reduceDesktopPetRuntime(
    createDesktopPetRuntime(),
    { type: 'start' },
    '2026-11-16T02:00:00Z'
  );
}

describe('DesktopPetWindow', () => {
  test('does not render a character when no renderer is available', () => {
    render(
      <DesktopPetWindow
        runtime={runtime()}
        plugins={[]}
        hostStatus={null}
        rendererMode="none"
        onCommand={vi.fn()}
      />
    );

    expect(screen.getByTestId('desktop-pet-window')).toHaveAttribute('data-renderer-mode', 'none');
    expect(screen.queryByText('协议测试')).not.toBeInTheDocument();
    expect(screen.queryByTestId('desktop-mascot-gif')).not.toBeInTheDocument();
  });

  test('renders the formal Canvas surface in canvas-procedural mode', () => {
    render(
      <DesktopPetWindow
        runtime={runtime()}
        plugins={[]}
        hostStatus={null}
        rendererMode="canvas-procedural"
        onCommand={vi.fn()}
      />
    );

    expect(screen.getByTestId('desktop-pet-canvas-renderer')).toBeInTheDocument();
    expect(screen.queryByText('协议测试')).not.toBeInTheDocument();
    expect(screen.queryByTestId('desktop-mascot-gif')).not.toBeInTheDocument();
  });

  test('renders the diagnostic surface only in protocol-test mode', () => {
    render(
      <DesktopPetWindow
        runtime={runtime()}
        plugins={[]}
        hostStatus={null}
        rendererMode="protocol-test"
        onCommand={vi.fn()}
      />
    );

    expect(screen.getByText('协议测试')).toBeInTheDocument();
    expect(screen.queryByTestId('desktop-mascot-gif')).not.toBeInTheDocument();
  });

  test('shows plugin permission and host diagnostics in its context panel', () => {
    render(
      <DesktopPetWindow
        runtime={runtime()}
        plugins={[
          {
            kind: 'plugin',
            id: 'cc-notice.renderer',
            activeVersion: '1.0.0',
            rollbackVersion: null,
            installedVersions: ['1.0.0'],
            state: 'failed',
            license: 'MIT',
            sha256: 'a'.repeat(64),
            installPath: '/tmp/plugin',
            requestedPermissions: ['network'],
            grantedPermissions: [],
            licenseAccepted: true,
            lastError: 'renderer host failed',
          },
        ]}
        rendererMode="none"
        hostStatus={{
          pluginId: 'cc-notice.renderer',
          pluginVersion: '1.0.0',
          state: 'failed',
          errorCode: 'MASCOT_HOST_EXITED',
          errorMessage: 'renderer host process exited',
          exitCode: 23,
          nextRestartAtMs: null,
          crashCount: 1,
        }}
        onCommand={vi.fn()}
      />
    );

    fireEvent.contextMenu(screen.getByTestId('desktop-pet-window'));

    expect(screen.getByText('cc-notice.renderer')).toBeInTheDocument();
    expect(screen.getByText('network')).toBeInTheDocument();
    expect(screen.getByText('MASCOT_HOST_EXITED')).toBeInTheDocument();
    expect(screen.getByTestId('desktop-pet-window')).toHaveAttribute('data-renderer-mode', 'none');
  });

  test('dispatches explicit window commands from icon controls', () => {
    const onCommand = vi.fn();
    render(
      <DesktopPetWindow
        runtime={runtime()}
        plugins={[]}
        hostStatus={null}
        rendererMode="protocol-test"
        onCommand={onCommand}
      />
    );
    fireEvent.contextMenu(screen.getByTestId('desktop-pet-window'));

    fireEvent.click(screen.getByRole('button', { name: '归位' }));
    fireEvent.click(screen.getByRole('button', { name: '设置' }));
    fireEvent.click(screen.getByRole('button', { name: '隐藏' }));
    fireEvent.click(screen.getByRole('button', { name: '关闭桌宠' }));

    expect(onCommand.mock.calls.map(([command]) => command)).toEqual([
      'reset-position',
      'open-settings',
      'hide',
      'shutdown',
    ]);
  });
});

test('menu has no key display controls', () => {
  render(
    <DesktopPetWindow
      runtime={runtime()}
      plugins={[]}
      hostStatus={null}
      rendererMode="canvas-procedural"
      onCommand={vi.fn()}
    />
  );
  fireEvent.contextMenu(screen.getByTestId('desktop-pet-window'));
  expect(screen.queryByText('显示键名')).toBeNull();
});
test('built-in companion menu fits a compact window and changes coat', () => {
  render(
    <DesktopPetWindow
      runtime={runtime()}
      plugins={[]}
      hostStatus={null}
      rendererMode="canvas-procedural"
      onCommand={vi.fn()}
    />
  );
  fireEvent.contextMenu(screen.getByTestId('desktop-pet-window'));
  expect(screen.queryByText('未安装 renderer')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '蓝莓' }));
  expect(screen.getByTestId('desktop-pet-canvas-renderer')).toHaveAttribute(
    'data-coat',
    'blueberry'
  );
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByLabelText('桌宠状态')).toBeNull();
});
