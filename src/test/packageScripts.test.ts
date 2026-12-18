import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test('desktop pet input startup resumes previously consented feature switches', () => {
  const startup = readFileSync(
    join(process.cwd(), 'src-tauri', 'src', 'startup', 'app_startup.rs'),
    'utf8'
  );

  expect(startup).toContain('desktop_pet_input_service.resume_configured()');
});

test('package exposes relay build commands', () => {
  const packageJson = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  };

  expect(packageJson.scripts['build:relay']).toBe(
    'cargo build --manifest-path src-tauri/Cargo.toml --bin cc-notice-relay'
  );
  expect(packageJson.scripts['build:relay:release']).toBe(
    'cargo build --manifest-path src-tauri/Cargo.toml --bin cc-notice-relay --release'
  );
  expect(packageJson.scripts['build:relay:asset']).toBe(
    'npm run build:relay:release && node scripts/sync-relay-asset.mjs'
  );
  expect(packageJson.scripts['build:app']).toBe(
    'npm run build:relay:asset && npm run build'
  );
  expect(packageJson.scripts['firmware:build:sync']).toBe(
    'node scripts/firmware-build-and-sync.mjs'
  );
  expect(packageJson.scripts['clean:rust:debug']).toBe('node scripts/clean-rust-target.mjs debug');
  expect(packageJson.scripts['clean:rust:release']).toBe(
    'node scripts/clean-rust-target.mjs release'
  );
  expect(packageJson.scripts['clean:rust:all']).toBe('node scripts/clean-rust-target.mjs all');
  expect(packageJson.scripts['package:mac:x64']).toBe('node scripts/package-macos.mjs x64');
  expect(packageJson.scripts['package:mac:arm64']).toBe('node scripts/package-macos.mjs arm64');
  expect(packageJson.scripts['package:mac:universal']).toBe(
    'node scripts/package-macos.mjs universal'
  );
  expect(packageJson.scripts['package:mac:all']).toBe('node scripts/package-macos.mjs all');
  expect(packageJson.scripts['package:win']).toBe(
    'npm run build:relay:asset && npx tauri build --bundles nsis'
  );
  expect(packageJson.scripts).not.toHaveProperty('build:firmware');
  expect(packageJson.scripts).not.toHaveProperty('package:firmware');
  expect(packageJson.scripts).not.toHaveProperty('upload:firmware');
  expect(packageJson.scripts).not.toHaveProperty('prepare:firmware');
  expect(packageJson.scripts).not.toHaveProperty('generate:icons');
  expect(packageJson.scripts).not.toHaveProperty('generate:tray-icon');
  expect(packageJson.scripts).not.toHaveProperty('check:icons');
});

test('Rust cleanup uses a fixed cross-platform target scope', () => {
  const packageJson = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  };
  const cargoManifest = readFileSync(join(process.cwd(), 'src-tauri/Cargo.toml'), 'utf8');
  const cleanupScript = readFileSync(join(process.cwd(), 'scripts/clean-rust-target.mjs'), 'utf8');

  expect(cargoManifest).toContain('[profile.dev]');
  expect(cargoManifest).toContain('debug = "line-tables-only"');
  expect(cleanupScript).toContain("new Set(['debug', 'release', 'all'])");
  expect(cleanupScript).toContain("'src-tauri', 'target'");
  expect(cleanupScript).toContain('rmSync');
  expect(cleanupScript).not.toContain('rm -rf');
  expect(cleanupScript).not.toContain('shell: true');
  expect(packageJson.scripts['diagnose:disk']).toBe('node scripts/diagnose-disk.mjs');
});

test('disk diagnosis is read-only and cross-platform', () => {
  const script = readFileSync(join(process.cwd(), 'scripts/diagnose-disk.mjs'), 'utf8');

  expect(script).toContain("from 'node:fs'");
  expect(script).toContain('lstatSync');
  expect(script).toContain('readdirSync');
  expect(script).toContain('spawnSync');
  expect(script).not.toContain("'du'");
  expect(script).not.toContain('rmSync');
  expect(script).not.toContain('shell: true');
  expect(script).not.toContain('readFileSync');
});

test('tauri npm script uses a cross-platform launcher without requiring sh', () => {
  const packageJson = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  };
  const script = readFileSync(join(process.cwd(), 'scripts/tauri-dev.mjs'), 'utf8');

  expect(packageJson.scripts['tauri']).toBe('node scripts/tauri-dev.mjs');
  expect(packageJson.scripts['tauri']).not.toContain('sh ');
  expect(script).toContain("process.platform === 'darwin'");
  expect(script).toContain("process.platform === 'win32'");
  expect(script).toContain('SDKROOT');
  expect(script).toContain('process.execPath');
  expect(script).toContain("'@tauri-apps', 'cli', 'tauri.js'");
  expect(script).not.toContain('npx.cmd');
  expect(script).toContain("spawnSync('cargo', ['--version']");
  expect(script).toContain('Rust/Cargo is required before running Tauri');
  expect(script).toContain('spawn');
});

test('macOS package script builds relay for each app architecture', () => {
  const script = readFileSync(join(process.cwd(), 'scripts/package-macos.mjs'), 'utf8');

  expect(script).toContain('x86_64-apple-darwin');
  expect(script).toContain('aarch64-apple-darwin');
  expect(script).toContain('universal-apple-darwin');
  expect(script).toContain('lipo');
  expect(script).toContain('"beforeBuildCommand":"npm run build"');
  expect(script).toContain('cc-notice-relay');
  expect(script).toContain('prepareUniversalRelay();');
  expect(script).toContain('SSH_CONNECTION');
  expect(script).toContain('SSH_TTY');
  expect(script).toContain('--no-bundle');
  expect(script).not.toContain('prepareSingleArchRelay');
});

test('generate icons script keeps conditional safe-area scaling', () => {
  const script = readFileSync(join(process.cwd(), 'scripts/generate-icons.mjs'), 'utf8');

  expect(script).toContain('const safeBoundarySize = 860;');
  expect(script).toContain('if (longestEdge > safeBoundarySize)');
  expect(script).toContain('fs.copyFileSync(sourceIcon, safeSource);');
});

test('generate tray icon script creates a tighter menu-bar asset without touching app icons', () => {
  const script = readFileSync(join(process.cwd(), 'scripts/generate-tray-icon.mjs'), 'utf8');

  expect(script).toContain('src-tauri');
  expect(script).toContain('tray-icon.png');
  expect(script).toContain('--cropToHeightWidth');
  expect(script).toContain('860');
  expect(script).toContain('--resampleHeightWidth');
  expect(script).toContain('64');
});

test('icon checks include dedicated tray icon dimensions', () => {
  const script = readFileSync(join(process.cwd(), 'scripts/check-icon-safe-area.mjs'), 'utf8');

  expect(script).toContain("path.join(iconDir, 'tray-icon.png')");
  expect(script).toContain('assertSquarePng(trayIcon, 64);');
});

test('production typescript build excludes vitest files', () => {
  const tsconfig = JSON.parse(readFileSync(join(process.cwd(), 'tsconfig.json'), 'utf8')) as {
    exclude?: string[];
  };

  expect(tsconfig.exclude).toContain('src/test');
});

test('tauri production build composes relay and frontend build', () => {
  const tauriConfig = JSON.parse(
    readFileSync(join(process.cwd(), 'src-tauri/tauri.conf.json'), 'utf8')
  ) as {
    build: { beforeBuildCommand: string };
    bundle: { resources: string[] };
  };

  expect(tauriConfig.build.beforeBuildCommand).toBe('npm run build:app');
  expect(tauriConfig.bundle.resources).toContain('assets/tools/**/*');
  expect(tauriConfig.bundle.resources).toContain('assets/sounds/**/*');
  expect(tauriConfig.bundle.resources).toContain('icons/tray-icon.png');
});

test('desktop pet windows have explicit global cursor permissions', () => {
  const capability = JSON.parse(
    readFileSync(join(process.cwd(), 'src-tauri/capabilities/desktop-pet.json'), 'utf8')
  ) as { windows: string[]; permissions: string[] };

  expect(capability.windows).toEqual(['desktop-pet', 'desktop-pet-protocol-test']);
  expect(capability.permissions).toContain('core:window:allow-cursor-position');
  expect(capability.permissions).toContain('core:window:allow-outer-position');
  expect(capability.permissions).toContain('core:window:allow-inner-size');
  expect(capability.permissions).toContain('core:window:allow-start-dragging');
});

test('desktop pet applies persisted bounds as physical size and position', () => {
  const source = readFileSync(join(process.cwd(), 'src-tauri/src/commands/desktop_pet.rs'), 'utf8');

  expect(source).toContain('set_size(PhysicalSize::new(bounds.width, bounds.height))');
  expect(source).toContain('set_position(PhysicalPosition::new(bounds.x, bounds.y))');
});

test('ci and release keep integration tests without the retired asset scanner', () => {
  const packageJson = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
    scripts: Record<string, string>;
  };
  const ciWorkflow = readFileSync(join(process.cwd(), '.github/workflows/ci.yml'), 'utf8');
  const releaseWorkflow = readFileSync(
    join(process.cwd(), '.github/workflows/release.yml'),
    'utf8'
  );

  expect(packageJson.scripts).not.toHaveProperty('check:core-artifacts');
  expect(ciWorkflow).not.toContain('check:core-artifacts');
  expect(ciWorkflow).toContain('--test mascot_external_renderer');
  expect(ciWorkflow).toContain('--test mascot_package_service');
  expect(releaseWorkflow).not.toContain('check:core-artifacts');
  expect(releaseWorkflow).toContain('--test desktop_pet_hook_reaction');
  expect(releaseWorkflow).toContain('THIRD_PARTY_NOTICES.md');
});

test('ci app checks run on macOS and Windows only', () => {
  const ciWorkflow = readFileSync(join(process.cwd(), '.github/workflows/ci.yml'), 'utf8');

  expect(ciWorkflow).toContain('- macos-latest');
  expect(ciWorkflow).toContain('- windows-latest');
  expect(ciWorkflow).not.toContain('- ubuntu-latest');
  expect(ciWorkflow).not.toContain('Install Linux Tauri dependencies');
  expect(ciWorkflow).not.toContain("runner.os == 'Linux'");
});

test('app tests do not depend on firmware source outside the app checkout', () => {
  const firmwareSourceTest = readFileSync(
    join(process.cwd(), 'src/test/firmwareSource.test.ts'),
    'utf8'
  );

  expect(firmwareSourceTest).not.toContain("resolve(appRoot, '..'");
  expect(firmwareSourceTest).not.toContain('readWorkspaceFile');
  expect(
    readFileSync(
      join(process.cwd(), 'src/domain/display/generated/displayFaceContract.generated.ts'),
      'utf8'
    )
  ).toContain('generated by firmware/tools/generate-display-face-contract.mjs');
  expect(
    readFileSync(
      join(process.cwd(), 'src/domain/display/generated/displayFaceGolden.generated.ts'),
      'utf8'
    )
  ).toContain('generated by firmware/tools/export-display-face-app-fixtures.mjs');
  expect(
    JSON.stringify(JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')))
  ).not.toContain('../firmware');
});

test('windows release defaults to nsis installer with install mode selection', () => {
  const windowsConfig = JSON.parse(
    readFileSync(join(process.cwd(), 'src-tauri/tauri.windows.conf.json'), 'utf8')
  ) as {
    bundle: {
      targets: string[];
      windows: { nsis: { installMode: string } };
    };
  };
  const releaseWorkflow = readFileSync(
    join(process.cwd(), '.github/workflows/release.yml'),
    'utf8'
  );

  expect(windowsConfig.bundle.targets).toEqual(['nsis']);
  expect(windowsConfig.bundle.windows.nsis.installMode).toBe('both');
  expect(releaseWorkflow).toContain('npx tauri build --bundles nsis');
  expect(releaseWorkflow).not.toContain('**/*.msi');
});

test('release workflow temporarily publishes macOS and Windows packages only', () => {
  const releaseWorkflow = readFileSync(
    join(process.cwd(), '.github/workflows/release.yml'),
    'utf8'
  );

  expect(releaseWorkflow).toContain('workflow_dispatch:');
  expect(releaseWorkflow).toContain('target:');
  expect(releaseWorkflow).toContain('default: all');
  expect(releaseWorkflow).toContain('- windows');
  expect(releaseWorkflow).toContain('- macos');
  expect(releaseWorkflow).toContain("inputs.target == 'windows'");
  expect(releaseWorkflow).toContain("inputs.target == 'macos'");
  expect(releaseWorkflow).toContain('fromJSON');
  expect(releaseWorkflow).toContain('cc-notice-windows');
  expect(releaseWorkflow).toContain('cc-notice-macos-intel');
  expect(releaseWorkflow).toContain('cc-notice-macos-apple-silicon');
  expect(releaseWorkflow).not.toContain('- linux');
  expect(releaseWorkflow).not.toContain("inputs.target == 'linux'");
  expect(releaseWorkflow).not.toContain('ubuntu-latest');
  expect(releaseWorkflow).not.toContain('cc-notice-linux');
  expect(releaseWorkflow).not.toContain('bundle/**/*.AppImage');
  expect(releaseWorkflow).not.toContain('bundle/**/*.deb');
  expect(releaseWorkflow).not.toContain('bundle/**/*.rpm');
});

test('leaving the pet must not disable native pointer reentry',()=>{
 const source=readFileSync(join(process.cwd(),'src-tauri/src/commands/desktop_pet.rs'),'utf8');
 expect(source.slice(source.indexOf('"hit-test" =>'),source.indexOf('"bounds-changed" =>'))).not.toContain('set_ignore_cursor_events');
});
