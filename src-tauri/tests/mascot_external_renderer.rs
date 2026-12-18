use cc_notice::core::mascot_external_renderer::{
    validate_runtime_provider_authorization, ExternalRendererCommand, ExternalRendererDiagnostic,
    ExternalRendererModel, RuntimeProviderAuthorizationCode, RuntimeProviderAuthorizationMetadata,
};

#[test]
fn accepts_authorized_runtime_provider_metadata() {
    let metadata = RuntimeProviderAuthorizationMetadata {
        provider_id: "example-core".to_string(),
        version: "5.0.0".to_string(),
        source: "https://vendor.example/core.js".to_string(),
        architecture: "aarch64-apple-darwin".to_string(),
        sha256: "a".repeat(64),
        license: "Vendor runtime license".to_string(),
        authorization_reference: "contract-2026-001".to_string(),
        user_consent_confirmed: true,
    };

    assert_eq!(Ok(()), validate_runtime_provider_authorization(&metadata));
}

#[test]
fn rejects_runtime_provider_without_authorization_or_valid_hash() {
    let metadata = RuntimeProviderAuthorizationMetadata {
        provider_id: "example-core".to_string(),
        version: "5.0.0".to_string(),
        source: "https://vendor.example/core.js".to_string(),
        architecture: "aarch64-apple-darwin".to_string(),
        sha256: "invalid".to_string(),
        license: "Vendor runtime license".to_string(),
        authorization_reference: String::new(),
        user_consent_confirmed: false,
    };

    assert_eq!(
        Err(RuntimeProviderAuthorizationCode::AuthorizationRequired),
        validate_runtime_provider_authorization(&metadata)
    );
}

#[test]
fn serializes_renderer_neutral_model_and_commands() {
    let model = ExternalRendererModel {
        model_id: "cc-notice-character".to_string(),
        version: "1.0.0".to_string(),
        entry: "model/model.json".to_string(),
        hit_regions: vec!["body".to_string(), "head".to_string()],
        motions: vec!["idle".to_string(), "thinking".to_string()],
        expressions: vec!["neutral".to_string(), "happy".to_string()],
        asset_license: "CC Notice Character License".to_string(),
        asset_sha256: "b".repeat(64),
    };
    let command = ExternalRendererCommand::PlayMotion {
        motion_id: "thinking".to_string(),
        loop_motion: false,
    };

    let model_value = serde_json::to_value(model).unwrap();
    let command_value = serde_json::to_value(command).unwrap();
    assert_eq!("cc-notice-character", model_value["modelId"]);
    assert_eq!("thinking", command_value["motionId"]);
    assert!(command_value.get("moc3").is_none());
}

#[test]
fn diagnostic_has_stable_provider_and_model_identity() {
    let diagnostic = ExternalRendererDiagnostic {
        status: "degraded".to_string(),
        provider_id: "fake-provider".to_string(),
        model_id: Some("model-1".to_string()),
        code: Some("MODEL_ASSET_MISSING".to_string()),
        message: Some("model entry is missing".to_string()),
    };

    let value = serde_json::to_value(diagnostic).unwrap();
    assert_eq!("degraded", value["status"]);
    assert_eq!("fake-provider", value["providerId"]);
    assert_eq!("MODEL_ASSET_MISSING", value["code"]);
}
