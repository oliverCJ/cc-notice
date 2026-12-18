import {
  MASCOT_PLUGIN_PROTOCOL_VERSION,
  validateMascotPluginManifest,
  validateMascotPluginStateTransition,
  type MascotPluginManifest
} from './mascotPlugin';

const validManifest = (): MascotPluginManifest => ({
  id: 'cc-notice.example-renderer',
  name: 'CC Notice Example Renderer',
  version: '1.0.0',
  apiVersion: MASCOT_PLUGIN_PROTOCOL_VERSION,
  author: 'CC Notice',
  license: 'MIT',
  entry: 'plugin/entry.js',
  capabilities: ['renderer', 'hit-test', 'mascot-events', 'diagnostics'],
  permissions: [],
  runtimeProviders: [
    {
      id: 'example-core',
      version: '5.0.0',
      source: 'https://example.com/example-core.js',
      sha256: 'a'.repeat(64),
      architectures: ['aarch64-apple-darwin', 'x86_64-pc-windows-msvc'],
      license: 'Example Runtime License',
      userConsentRequired: true
    }
  ],
  assetDependencies: [
    {
      id: 'cc-notice-character',
      version: '1.0.0',
      license: 'CC Notice Asset License',
      source: 'bundled',
      sha256: 'b'.repeat(64)
    }
  ]
});

describe('mascotPlugin domain', () => {
  test('accepts a manifest with declared capabilities and independent license metadata', () => {
    expect(validateMascotPluginManifest(validManifest())).toEqual({ valid: true });
  });

  test('rejects a privileged capability without its declared permission', () => {
    const manifest = validManifest();
    manifest.capabilities = ['renderer', 'network'];

    expect(validateMascotPluginManifest(manifest)).toEqual({
      valid: false,
      code: 'MASCOT_PLUGIN_PERMISSION_REQUIRED'
    });
  });

  test('rejects a runtime provider without source, hash, or user consent metadata', () => {
    const manifest = validManifest();
    manifest.runtimeProviders = [
      {
        id: 'example-core',
        version: '5.0.0',
        source: '',
        sha256: 'invalid',
        architectures: [],
        license: '',
        userConsentRequired: false
      }
    ];

    expect(validateMascotPluginManifest(manifest)).toEqual({
      valid: false,
      code: 'MASCOT_PLUGIN_RUNTIME_METADATA_INVALID'
    });
  });

  test('rejects an incompatible protocol version', () => {
    const manifest = validManifest();
    manifest.apiVersion = 'mascot-plugin/v99';

    expect(validateMascotPluginManifest(manifest)).toEqual({
      valid: false,
      code: 'MASCOT_PLUGIN_API_VERSION_UNSUPPORTED'
    });
  });

  test('allows only legal lifecycle transitions', () => {
    expect(validateMascotPluginStateTransition('installed', 'enabled')).toEqual({ valid: true });
    expect(validateMascotPluginStateTransition('running', 'failed')).toEqual({ valid: true });
    expect(validateMascotPluginStateTransition('uninstalled', 'running')).toEqual({
      valid: false,
      code: 'MASCOT_PLUGIN_INVALID_STATE_TRANSITION'
    });
  });
});
