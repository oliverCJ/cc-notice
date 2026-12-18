import { render, screen } from '@testing-library/react';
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
  rerender(view('en-US'));
  expect(screen.getByText('Action preview')).toBeInTheDocument();
  expect(screen.getAllByText('Wag tail')).toHaveLength(2);
  expect(screen.getByLabelText('Bubble text')).toHaveValue('完成啦');
  expect(screen.getByRole('button', { name: /Red panda/ })).toBeInTheDocument();
});
