import { fireEvent, render, screen } from '@testing-library/react';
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

  test('only shows two everyday tabs', () => {
    render(<DesktopPetSettingsPage />);
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    fireEvent.mouseDown(screen.getByRole('tab', { name: '输入与隐私' }), { button: 0 });
    expect(screen.getByTestId('pet-input-panel')).toBeInTheDocument();
    expect(screen.queryByTestId('pet-runtime-panel')).toBeNull();
  });

  test('keeps secondary controls stable in narrow containers', () => {
    render(<DesktopPetSettingsPage />);

    expect(screen.getByRole('tablist')).toHaveClass('overflow-x-auto');
    for (const tab of screen.getAllByRole('tab')) {
      expect(tab).toHaveClass('shrink-0');
    }
  });
});
