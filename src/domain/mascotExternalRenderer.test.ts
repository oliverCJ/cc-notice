import {
  createMascotExternalRendererContract,
  validateRuntimeProviderAuthorization,
  type MascotExternalRendererProvider,
  type MascotExternalRendererModel
} from './mascotExternalRenderer';

const model: MascotExternalRendererModel = {
  modelId: 'cc-notice-character',
  version: '1.0.0',
  entry: 'model/model.json',
  hitRegions: ['body', 'head', 'tail'],
  motions: ['idle', 'thinking', 'tool'],
  expressions: ['neutral', 'happy'],
  assetLicense: 'CC Notice Character License',
  assetSha256: 'a'.repeat(64)
};

class FakeProvider implements MascotExternalRendererProvider {
  readonly id = 'fake-renderer-provider';
  readonly version = '1.0.0';
  private snapshot: { parameters: Record<string, number> } = {
    parameters: { angleX: 0, angleY: 0 }
  };

  async loadModel() {
    return model;
  }

  async playMotion(motionId: string) {
    if (!model.motions.includes(motionId)) throw new Error('motion not found');
    return { motionId, loop: false };
  }

  async setExpression(expressionId: string) {
    if (!model.expressions.includes(expressionId)) throw new Error('expression not found');
  }

  async setGaze(x: number, y: number) {
    this.snapshot.parameters.angleX = x;
    this.snapshot.parameters.angleY = y;
  }

  hitTest(x: number, y: number) {
    return x >= 0 && y >= 0 ? 'body' : 'transparent';
  }

  snapshotParameters() {
    return structuredClone(this.snapshot);
  }

  restoreParameters(snapshot: { parameters: Record<string, number> }) {
    this.snapshot = structuredClone(snapshot);
  }

  diagnostics() {
    return { status: 'ok' as const, providerId: this.id, modelId: model.modelId };
  }
}

describe('external renderer contract', () => {
  test('validates authorized runtime provider metadata independently', () => {
    expect(
      validateRuntimeProviderAuthorization({
        providerId: 'example-core',
        version: '5.0.0',
        source: 'https://vendor.example/core.js',
        architecture: 'aarch64-apple-darwin',
        sha256: 'b'.repeat(64),
        license: 'Vendor runtime license',
        authorizationReference: 'contract-2026-001',
        userConsentConfirmed: true
      })
    ).toEqual({ valid: true });
  });

  test('rejects runtime metadata without explicit authorization reference or consent', () => {
    expect(
      validateRuntimeProviderAuthorization({
        providerId: 'example-core',
        version: '5.0.0',
        source: 'https://vendor.example/core.js',
        architecture: 'aarch64-apple-darwin',
        sha256: 'invalid',
        license: 'Vendor runtime license',
        authorizationReference: '',
        userConsentConfirmed: false
      })
    ).toEqual({ valid: false, code: 'RUNTIME_PROVIDER_AUTHORIZATION_REQUIRED' });
  });

  test('exposes model motion, expression, gaze, hit-test and snapshot operations', async () => {
    const provider = new FakeProvider();
    const contract = createMascotExternalRendererContract(provider);

    await expect(contract.loadModel()).resolves.toEqual(model);
    await expect(contract.playMotion('thinking')).resolves.toMatchObject({
      motionId: 'thinking'
    });
    await contract.setExpression('happy');
    await contract.setGaze(1.5, -0.5);
    expect(contract.hitTest(0.2, 0.4)).toBe('body');
    expect(contract.hitTest(-0.2, 0.4)).toBe('transparent');

    const snapshot = contract.snapshotParameters();
    await contract.setGaze(-1, -1);
    contract.restoreParameters(snapshot);
    expect(contract.snapshotParameters()).toEqual(snapshot);
    expect(contract.diagnostics()).toMatchObject({ status: 'ok', modelId: model.modelId });
  });

  test('keeps provider-specific implementation outside shared contract', () => {
    const provider = new FakeProvider();
    const contract = createMascotExternalRendererContract(provider);

    expect(contract).not.toHaveProperty('vendorRuntime');
    expect(contract).not.toHaveProperty('pixi');
    expect(contract).not.toHaveProperty('modelBinary');
  });
});
