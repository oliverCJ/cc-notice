import { render, screen, fireEvent } from '@testing-library/react';
import { I18nProvider } from '@/i18n';
import { PetAppearance } from './PetAppearance';
import { PetOutputFields } from './PetReactionFields';

test('changing the UI language updates pet labels without translating the bubble', () => {
  const view = (language: 'en-US' | 'zh-CN') => (
    <I18nProvider language={language}>
      <PetAppearance />
      <PetOutputFields
        value={{ action: 'wag', expression: 'smile', bubbleText: '完成啦' }}
        change={() => {}}
        onDuration={() => {}}
      />
    </I18nProvider>
  );
  const { rerender } = render(view('zh-CN'));
  expect(screen.getByText('动作预览')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: '互动' }));
  rerender(view('en-US'));
  expect(screen.getByText('Action preview')).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'Wag tail' })).toBeInTheDocument();
  expect(screen.getByRole('tabpanel').querySelector('button[role=combobox]')).toBeTruthy();
  expect(screen.getByLabelText('Bubble text')).toHaveValue('完成啦');
  expect(screen.getByRole('button', { name: /Red panda/ })).toBeInTheDocument();
});

test('花卷图鉴和胸腹选项中英文切换不丢编号', () => {
  localStorage.setItem('cc-notice.pet.character', 'calico');
  localStorage.setItem('cc-notice.pet.coat.calico', 'HJ1-000017-3');
  const view = (language: 'zh-CN' | 'en-US') => (
    <I18nProvider language={language}>
      <PetAppearance />
    </I18nProvider>
  );
  const { rerender } = render(view('zh-CN'));
  try {
    expect(screen.getByText('三花图鉴')).toBeInTheDocument();
    rerender(view('en-US'));
    expect(screen.getByText('Calico gallery')).toBeInTheDocument();
    expect(screen.getByTestId('desktop-pet-canvas-renderer')).toHaveAttribute(
      'data-coat',
      'HJ1-000017-3'
    );
  } finally {
    localStorage.clear();
  }
});
