import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

vi.mock('./DesktopPetRuntimePanel', () => ({
  DesktopPetRuntimePanel: () => <div data-testid="pet-runtime-panel">runtime</div>,
}));
vi.mock('./DesktopPetPluginPanel', () => ({
  DesktopPetPluginPanel: () => <div data-testid="pet-plugin-panel">plugins</div>,
}));
vi.mock('./DesktopPetInputPrivacyPanel', () => ({
  DesktopPetInputPrivacyPanel: () => <div data-testid="pet-input-panel">input</div>,
}));
vi.mock('./DesktopPetDiagnosticsPanel', () => ({
  DesktopPetDiagnosticsPanel: () => <div data-testid="pet-diagnostics-panel">diagnostics</div>,
}));

import { DesktopPetSettingsPage } from './DesktopPetSettingsPage';

describe('DesktopPetSettingsPage', () => {
  test('defaults to runtime and appearance and mounts one view at a time', () => {
    render(<DesktopPetSettingsPage />);

    expect(screen.getByTestId('pet-runtime-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('pet-plugin-panel')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pet-diagnostics-panel')).not.toBeInTheDocument();
  });

  test('桌宠中心是独立页，保留桌面控制面板', () => {
    render(<DesktopPetSettingsPage />);
    expect(screen.getByRole('heading', { name: '桌宠中心' })).toBeInTheDocument();
    expect(screen.getByTestId('pet-runtime-panel')).toBeInTheDocument();
  });
});
