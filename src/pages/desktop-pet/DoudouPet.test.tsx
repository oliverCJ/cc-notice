import { render, fireEvent, screen } from '@testing-library/react';
import { I18nProvider } from '@/i18n';
import { PetAppearance } from './PetAppearance';
import { savedCharacter } from './characters';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';
import { createDesktopPetRuntime } from '@/domain/desktopPet';

const key = 'cc-notice.pet.character';
test('选择银渐层后保存豆豆，切换语言不改变角色', () => {
  const old = localStorage.getItem(key);
  const view = (language: 'zh-CN' | 'en-US') => (
    <I18nProvider language={language}>
      <PetAppearance />
    </I18nProvider>
  );
  const { rerender, unmount } = render(view('zh-CN'));
  try {
    const button = screen.queryByRole('button', { name: /银渐层.*豆豆/ });
    expect(button).not.toBeNull();
    fireEvent.click(button!);
    expect(savedCharacter()).toBe('doudou');
    rerender(view('en-US'));
    expect(screen.getByRole('button', { name: /Silver shaded.*Doudou/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  } finally {
    unmount();
    if (old === null) localStorage.removeItem(key);
    else localStorage.setItem(key, old);
  }
});

test('豆豆独立绘制黑眼线和瞳孔，双实例剪裁与渐变互不引用', () => {
  const old = localStorage.getItem(key);
  localStorage.setItem(key, 'doudou');
  const { container, unmount } = render(
    <>
      {[1, 2].map((i) => (
        <DesktopPetCanvasRenderer key={i} runtime={createDesktopPetRuntime()} preview />
      ))}
    </>
  );
  try {
    const instances = container.querySelectorAll('[data-character=doudou]');
    expect(instances).toHaveLength(2);
    const ids = Array.from(container.querySelectorAll('svg [id]'), (n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const svg of instances) {
      for (const name of ['openEye', 'pupil', 'closedEye', 'eyeliner'])
        expect(svg.querySelectorAll(`[data-part=${name}]`)).toHaveLength(2);
      expect(svg.querySelector('[data-part=pupil] [data-part=eyeliner]')).toBeNull();
      expect(svg.querySelector('[data-part=keyboard]')).not.toBeNull();
      const local = new Set(Array.from(svg.querySelectorAll('[id]'), (n) => n.id));
      for (const m of svg.innerHTML.matchAll(/(?:url\(#|href="#)([^)"]+)/g))
        expect(local.has(m[1])).toBe(true);
    }
  } finally {
    unmount();
    if (old === null) localStorage.removeItem(key);
    else localStorage.setItem(key, old);
  }
});
