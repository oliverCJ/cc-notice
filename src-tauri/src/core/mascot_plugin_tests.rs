use super::mascot_plugin::{
    validate_mascot_plugin_manifest, validate_mascot_plugin_state_transition,
    MascotPluginAssetDependency, MascotPluginAssetSource, MascotPluginCapability,
    MascotPluginManifest, MascotPluginRuntimeProvider, MascotPluginState,
    MascotPluginValidationCode, MASCOT_PLUGIN_PROTOCOL_VERSION,
};

fn valid_manifest() -> MascotPluginManifest {
    MascotPluginManifest {
        id: "cc-notice.example-renderer".to_string(),
        name: "CC Notice Example Renderer".to_string(),
        version: "1.0.0".to_string(),
        api_version: MASCOT_PLUGIN_PROTOCOL_VERSION.to_string(),
        author: "CC Notice".to_string(),
        license: "MIT".to_string(),
        entry: "plugin/entry.js".to_string(),
        capabilities: vec![
            MascotPluginCapability::Renderer,
            MascotPluginCapability::HitTest,
            MascotPluginCapability::MascotEvents,
            MascotPluginCapability::Diagnostics,
        ],
        permissions: Vec::new(),
        runtime_providers: vec![MascotPluginRuntimeProvider {
            id: "example-core".to_string(),
            version: "5.0.0".to_string(),
            source: "https://example.com/example-core.js".to_string(),
            sha256: "a".repeat(64),
            architectures: vec![
                "aarch64-apple-darwin".to_string(),
                "x86_64-pc-windows-msvc".to_string(),
            ],
            license: "Example Runtime License".to_string(),
            user_consent_required: true,
        }],
        asset_dependencies: vec![MascotPluginAssetDependency {
            id: "cc-notice-character".to_string(),
            version: "1.0.0".to_string(),
            license: "CC Notice Asset License".to_string(),
            source: MascotPluginAssetSource::Bundled,
            sha256: "b".repeat(64),
        }],
    }
}

#[test]
fn accepts_manifest_with_independent_license_metadata() {
    assert_eq!(validate_mascot_plugin_manifest(&valid_manifest()), Ok(()));
}

#[test]
fn rejects_privileged_capability_without_permission() {
    let mut manifest = valid_manifest();
    manifest.capabilities.push(MascotPluginCapability::Network);

    assert_eq!(
        validate_mascot_plugin_manifest(&manifest),
        Err(MascotPluginValidationCode::PermissionRequired)
    );
}

#[test]
fn rejects_runtime_provider_without_source_hash_license_or_consent() {
    let mut manifest = valid_manifest();
    manifest.runtime_providers[0].source.clear();
    manifest.runtime_providers[0].sha256 = "invalid".to_string();
    manifest.runtime_providers[0].architectures.clear();
    manifest.runtime_providers[0].license.clear();
    manifest.runtime_providers[0].user_consent_required = false;

    assert_eq!(
        validate_mascot_plugin_manifest(&manifest),
        Err(MascotPluginValidationCode::RuntimeMetadataInvalid)
    );
}

#[test]
fn rejects_incompatible_protocol_version() {
    let mut manifest = valid_manifest();
    manifest.api_version = "mascot-plugin/v99".to_string();

    assert_eq!(
        validate_mascot_plugin_manifest(&manifest),
        Err(MascotPluginValidationCode::ApiVersionUnsupported)
    );
}

#[test]
fn allows_only_legal_lifecycle_transitions() {
    assert_eq!(
        validate_mascot_plugin_state_transition(
            MascotPluginState::Installed,
            MascotPluginState::Enabled
        ),
        Ok(())
    );
    assert_eq!(
        validate_mascot_plugin_state_transition(
            MascotPluginState::Running,
            MascotPluginState::Failed
        ),
        Ok(())
    );
    assert_eq!(
        validate_mascot_plugin_state_transition(
            MascotPluginState::Uninstalled,
            MascotPluginState::Running
        ),
        Err(MascotPluginValidationCode::InvalidStateTransition)
    );
}
