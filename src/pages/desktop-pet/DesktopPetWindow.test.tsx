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

import { act, waitFor } from '@testing-library/react';
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => {}) }));
vi.mock('@/api/desktopPetApi', () => ({ reportDesktopPetStatus: vi.fn(async () => {}) }));
const nativeMode = vi.hoisted(() => vi.fn(() => false));
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  isTauri: nativeMode,
}));
import { Menu } from '@tauri-apps/api/menu';
test.each([true, false])('花卷菜单切换精选、随机并收藏，原生菜单 %s', async (native) => {
  localStorage.setItem('cc-notice.pet.character', 'calico');
  const close = vi.fn();
  const menu = vi
    .spyOn(Menu, 'new')
    .mockResolvedValue({ popup: vi.fn(), close } as unknown as Menu);
  nativeMode.mockReturnValue(native);
  const view = render(
    <DesktopPetWindow
      runtime={runtime()}
      plugins={[]}
      hostStatus={null}
      rendererMode="canvas-procedural"
      onCommand={vi.fn()}
    />
  );
  try {
    const use = async (name: string) => {
      if (native || !screen.queryByLabelText('桌宠状态'))
        fireEvent.contextMenu(screen.getByTestId('desktop-pet-window'));
      if (!native) {
        fireEvent.click(screen.getByText(name));
        return;
      }
      await waitFor(() => expect(close).toHaveBeenCalledTimes(menu.mock.calls.length));
      type Item = { text: string; action?: () => void; items?: Item[] };
      const items = menu.mock.calls[menu.mock.calls.length - 1][0]!.items as Item[];
      const item = items.flatMap((i) => [i, ...(i.items ?? [])]).find((i) => i.text === name);
      expect(item?.action).toBeDefined();
      act(() => item!.action!());
    };
    const iris = () =>
      ['eyeL', 'eyeR'].map((part) => {
        const id = view.container
          .querySelector(`[data-part=${part}] circle`)!
          .getAttribute('fill')!
          .slice(5, -1);
        return document.getElementById(id)!.children[1].getAttribute('stop-color');
      });
    await use('冰蓝');
    expect(iris()).toEqual(['#87c1e0', '#87c1e0']);
    const pref = 'cc-notice.pet.eyes.calico';
    localStorage.setItem(
      pref,
      JSON.stringify({ split: false, both: 'ice', left: 'ice', right: 'amber', used: true })
    );
    fireEvent(window, new StorageEvent('storage', { key: pref }));
    await use('启用异瞳');
    expect(iris()).toEqual(['#87c1e0', '#f5cb72']);
    await use('交换左右眼');
    expect(iris()).toEqual(['#f5cb72', '#87c1e0']);
    await use('经典三花');
    expect(localStorage.getItem('cc-notice.pet.coat.calico')).toBe('classic');
    await use('换一只');
    const selected = localStorage.getItem('cc-notice.pet.coat.calico')!;
    expect(selected).toMatch(/^HJ1-/);
    await use('收藏');
    expect(JSON.parse(localStorage.getItem('cc-notice.pet.calico.favorites.v1')!)).toContain(
      selected
    );
  } finally {
    view.unmount();
    localStorage.clear();
    nativeMode.mockReturnValue(false);
    vi.restoreAllMocks();
  }
});

test('后台局部跟踪由可见内置窗口注册，开关与隐藏不会重复注册', async () => {
  const api = await import('@/api/desktopPetApi');
  const report = vi.mocked(api.reportDesktopPetStatus).mockClear();
  nativeMode.mockReturnValue(true);
  const key = 'cc-notice.pet.touch.enabled';
  localStorage.removeItem(key);
  const properties = {
    plugins: [],
    hostStatus: null,
    onCommand: vi.fn(),
    rendererMode: 'canvas-procedural' as const,
  };
  const v = render(<DesktopPetWindow {...properties} runtime={runtime()} />);
  try {
    expect(report).toHaveBeenLastCalledWith('local-hover', true);
    fireEvent(window, new Event('blur'));
    expect(report).toHaveBeenCalledTimes(1);
    localStorage.setItem(key, 'false');
    fireEvent(window, new StorageEvent('storage', { key }));
    expect(report).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenLastCalledWith('local-hover', false);
    localStorage.removeItem(key);
    fireEvent(window, new StorageEvent('storage', { key }));
    expect(report).toHaveBeenLastCalledWith('local-hover', true);
    v.rerender(
      <DesktopPetWindow {...properties} runtime={{ ...runtime(), visibility: 'hidden-by-user' }} />
    );
    expect(report).toHaveBeenLastCalledWith('local-hover', false);
    expect(report).toHaveBeenCalledTimes(4);
  } finally {
    v.unmount();
    nativeMode.mockReturnValue(false);
    vi.restoreAllMocks();
    localStorage.removeItem(key);
  }
});
