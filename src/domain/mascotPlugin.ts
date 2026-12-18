export const MASCOT_PLUGIN_PROTOCOL_VERSION = 'mascot-plugin/v1';

export type MascotPluginCapability =
  | 'renderer'
  | 'hit-test'
  | 'gaze'
  | 'mascot-events'
  | 'surface'
  | 'settings'
  | 'diagnostics'
  | 'audio'
  | 'network'
  | 'filesystem'
  | 'process'
  | 'system-notifications';

export type MascotPluginPermission =
  | 'network'
  | 'filesystem'
  | 'process'
  | 'system-notifications';

export type MascotPluginRuntimeProvider = {
  id: string;
  version: string;
  source: string;
  sha256: string;
  architectures: string[];
  license: string;
  userConsentRequired: boolean;
};

export type MascotPluginAssetDependency = {
  id: string;
  version: string;
  license: string;
  source: 'bundled' | 'local' | 'remote';
  sha256: string;
};

export type MascotPluginManifest = {
  id: string;
  name: string;
  version: string;
  apiVersion: string;
  author: string;
  license: string;
  entry: string;
  capabilities: MascotPluginCapability[];
  permissions: MascotPluginPermission[];
  runtimeProviders: MascotPluginRuntimeProvider[];
  assetDependencies: MascotPluginAssetDependency[];
};

export type MascotPluginState =
  | 'discovered'
  | 'installed'
  | 'enabled'
  | 'running'
  | 'degraded'
  | 'disabled'
  | 'failed'
  | 'uninstalled';

export type MascotPluginValidationCode =
  | 'MASCOT_PLUGIN_ID_INVALID'
  | 'MASCOT_PLUGIN_API_VERSION_UNSUPPORTED'
  | 'MASCOT_PLUGIN_LICENSE_REQUIRED'
  | 'MASCOT_PLUGIN_ENTRY_INVALID'
  | 'MASCOT_PLUGIN_CAPABILITY_UNKNOWN'
  | 'MASCOT_PLUGIN_PERMISSION_REQUIRED'
  | 'MASCOT_PLUGIN_RUNTIME_METADATA_INVALID'
  | 'MASCOT_PLUGIN_ASSET_METADATA_INVALID';

export type MascotPluginStateTransitionCode = 'MASCOT_PLUGIN_INVALID_STATE_TRANSITION';

export type MascotPluginValidationResult =
  | { valid: true }
  | { valid: false; code: MascotPluginValidationCode };

export type MascotPluginStateTransitionResult =
  | { valid: true }
  | { valid: false; code: MascotPluginStateTransitionCode };

const pluginIdPattern = /^[a-z0-9][a-z0-9._-]*$/;
const packagePathPattern = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[A-Za-z0-9._/-]+$/;
const sha256Pattern = /^[a-f0-9]{64}$/;

const privilegedCapabilityPermissions: Partial<
  Record<MascotPluginCapability, MascotPluginPermission>
> = {
  network: 'network',
  filesystem: 'filesystem',
  process: 'process',
  'system-notifications': 'system-notifications'
};

const knownCapabilities = new Set<MascotPluginCapability>([
  'renderer',
  'hit-test',
  'gaze',
  'mascot-events',
  'surface',
  'settings',
  'diagnostics',
  'audio',
  'network',
  'filesystem',
  'process',
  'system-notifications'
]);

function hasValidRuntimeProvider(provider: MascotPluginRuntimeProvider): boolean {
  return (
    provider.id.length > 0 &&
    provider.version.length > 0 &&
    provider.source.length > 0 &&
    sha256Pattern.test(provider.sha256) &&
    provider.architectures.length > 0 &&
    provider.license.trim().length > 0 &&
    provider.userConsentRequired
  );
}

function hasValidAssetDependency(dependency: MascotPluginAssetDependency): boolean {
  return (
    dependency.id.length > 0 &&
    dependency.version.length > 0 &&
    dependency.license.trim().length > 0 &&
    dependency.source.length > 0 &&
    sha256Pattern.test(dependency.sha256)
  );
}

export function validateMascotPluginManifest(
  manifest: MascotPluginManifest
): MascotPluginValidationResult {
  if (!pluginIdPattern.test(manifest.id)) {
    return { valid: false, code: 'MASCOT_PLUGIN_ID_INVALID' };
  }

  if (manifest.apiVersion !== MASCOT_PLUGIN_PROTOCOL_VERSION) {
    return { valid: false, code: 'MASCOT_PLUGIN_API_VERSION_UNSUPPORTED' };
  }

  if (manifest.license.trim().length === 0) {
    return { valid: false, code: 'MASCOT_PLUGIN_LICENSE_REQUIRED' };
  }

  if (!packagePathPattern.test(manifest.entry)) {
    return { valid: false, code: 'MASCOT_PLUGIN_ENTRY_INVALID' };
  }

  for (const capability of manifest.capabilities) {
    if (!knownCapabilities.has(capability)) {
      return { valid: false, code: 'MASCOT_PLUGIN_CAPABILITY_UNKNOWN' };
    }

    const requiredPermission = privilegedCapabilityPermissions[capability];
    if (requiredPermission && !manifest.permissions.includes(requiredPermission)) {
      return { valid: false, code: 'MASCOT_PLUGIN_PERMISSION_REQUIRED' };
    }
  }

  if (manifest.runtimeProviders.some((provider) => !hasValidRuntimeProvider(provider))) {
    return { valid: false, code: 'MASCOT_PLUGIN_RUNTIME_METADATA_INVALID' };
  }

  if (manifest.assetDependencies.some((dependency) => !hasValidAssetDependency(dependency))) {
    return { valid: false, code: 'MASCOT_PLUGIN_ASSET_METADATA_INVALID' };
  }

  return { valid: true };
}

const allowedStateTransitions: Record<MascotPluginState, MascotPluginState[]> = {
  discovered: ['installed', 'failed', 'uninstalled'],
  installed: ['enabled', 'disabled', 'failed', 'uninstalled'],
  enabled: ['running', 'disabled', 'failed'],
  running: ['enabled', 'degraded', 'failed', 'disabled'],
  degraded: ['running', 'enabled', 'failed', 'disabled'],
  disabled: ['enabled', 'uninstalled'],
  failed: ['installed', 'enabled', 'disabled', 'uninstalled'],
  uninstalled: []
};

export function validateMascotPluginStateTransition(
  current: MascotPluginState,
  next: MascotPluginState
): MascotPluginStateTransitionResult {
  if (allowedStateTransitions[current].includes(next)) {
    return { valid: true };
  }

  return { valid: false, code: 'MASCOT_PLUGIN_INVALID_STATE_TRANSITION' };
}
