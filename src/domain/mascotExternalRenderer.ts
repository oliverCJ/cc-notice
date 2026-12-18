export type RuntimeProviderAuthorizationMetadata = {
  providerId: string;
  version: string;
  source: string;
  architecture: string;
  sha256: string;
  license: string;
  authorizationReference: string;
  userConsentConfirmed: boolean;
};

export type RuntimeProviderAuthorizationResult =
  | { valid: true }
  | { valid: false; code: 'RUNTIME_PROVIDER_AUTHORIZATION_REQUIRED' | 'RUNTIME_PROVIDER_METADATA_INVALID' };

export type MascotExternalRendererModel = {
  modelId: string;
  version: string;
  entry: string;
  hitRegions: string[];
  motions: string[];
  expressions: string[];
  assetLicense: string;
  assetSha256: string;
};

export type MascotExternalRendererMotionResult = {
  motionId: string;
  loop: boolean;
};

export type MascotExternalRendererSnapshot = {
  parameters: Record<string, number>;
};

export type MascotExternalRendererDiagnostic = {
  status: 'ok' | 'degraded' | 'failed';
  providerId: string;
  modelId?: string;
  code?: string;
  message?: string;
};

export interface MascotExternalRendererProvider {
  readonly id: string;
  readonly version: string;
  loadModel(): Promise<MascotExternalRendererModel>;
  playMotion(motionId: string): Promise<MascotExternalRendererMotionResult>;
  setExpression(expressionId: string): Promise<void>;
  setGaze(x: number, y: number): Promise<void>;
  hitTest(x: number, y: number): string;
  snapshotParameters(): MascotExternalRendererSnapshot;
  restoreParameters(snapshot: MascotExternalRendererSnapshot): void;
  diagnostics(): MascotExternalRendererDiagnostic;
}

export type MascotExternalRendererContract = {
  loadModel(): Promise<MascotExternalRendererModel>;
  playMotion(motionId: string): Promise<MascotExternalRendererMotionResult>;
  setExpression(expressionId: string): Promise<void>;
  setGaze(x: number, y: number): Promise<void>;
  hitTest(x: number, y: number): string;
  snapshotParameters(): MascotExternalRendererSnapshot;
  restoreParameters(snapshot: MascotExternalRendererSnapshot): void;
  diagnostics(): MascotExternalRendererDiagnostic;
};

const sha256Pattern = /^[a-f0-9]{64}$/;

export function validateRuntimeProviderAuthorization(
  metadata: RuntimeProviderAuthorizationMetadata
): RuntimeProviderAuthorizationResult {
  if (!metadata.authorizationReference.trim() || !metadata.userConsentConfirmed) {
    return { valid: false, code: 'RUNTIME_PROVIDER_AUTHORIZATION_REQUIRED' };
  }
  if (
    !metadata.providerId.trim() ||
    !metadata.version.trim() ||
    !metadata.source.trim() ||
    !metadata.architecture.trim() ||
    !sha256Pattern.test(metadata.sha256) ||
    !metadata.license.trim()
  ) {
    return { valid: false, code: 'RUNTIME_PROVIDER_METADATA_INVALID' };
  }
  return { valid: true };
}

export function createMascotExternalRendererContract(
  provider: MascotExternalRendererProvider
): MascotExternalRendererContract {
  return {
    loadModel: () => provider.loadModel(),
    playMotion: (motionId) => provider.playMotion(motionId),
    setExpression: (expressionId) => provider.setExpression(expressionId),
    setGaze: (x, y) => provider.setGaze(clampUnit(x), clampUnit(y)),
    hitTest: (x, y) => provider.hitTest(x, y),
    snapshotParameters: () => provider.snapshotParameters(),
    restoreParameters: (snapshot) => provider.restoreParameters(snapshot),
    diagnostics: () => provider.diagnostics()
  };
}

function clampUnit(value: number): number {
  return Math.max(-1, Math.min(1, value));
}
