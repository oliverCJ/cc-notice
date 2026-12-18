import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(process.cwd(), 'src');
const targets = [join(root, 'pages', 'desktop-pet'), join(root, 'domain', 'desktopPet.ts')];
const forbidden = [
  'g7-buddy',
  'MascotStageRenderer',
  '/assets/desktop-mascots/',
  '@/pages/desktop-notice/MascotStageRenderer',
];

function sourceFiles(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).flatMap((name) => sourceFiles(join(path, name)));
}

describe('desktop pet renderer boundary', () => {
  test('uses no WebView mousemove or cursor polling as a gaze source', () => {
    const app = readFileSync(join(root, 'App.tsx'), 'utf8');
    const windowSource = readFileSync(
      join(root, 'pages', 'desktop-pet', 'DesktopPetWindow.tsx'),
      'utf8'
    );
    const renderer = readFileSync(
      join(root, 'pages', 'desktop-pet', 'DesktopPetCanvasRenderer.tsx'),
      'utf8'
    );

    expect(app).not.toContain('cursorPosition(');
    expect(windowSource).not.toContain('onMouseMove');
    expect(renderer).not.toContain('onMouseMove');
  });

  test('does not reuse desktop notice characters or renderer components', () => {
    const violations = targets
      .flatMap(sourceFiles)
      .filter((path) => /\.(ts|tsx)$/.test(path))
      .flatMap((path) => {
        const content = readFileSync(path, 'utf8');
        return forbidden
          .filter((token) => content.includes(token))
          .map((token) => `${relative(process.cwd(), path)}: ${token}`);
      });

    expect(violations).toEqual([]);
  });
});
