use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeProviderAuthorizationMetadata {
    pub provider_id: String,
    pub version: String,
    pub source: String,
    pub architecture: String,
    pub sha256: String,
    pub license: String,
    pub authorization_reference: String,
    pub user_consent_confirmed: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RuntimeProviderAuthorizationCode {
    AuthorizationRequired,
    MetadataInvalid,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalRendererModel {
    pub model_id: String,
    pub version: String,
    pub entry: String,
    pub hit_regions: Vec<String>,
    pub motions: Vec<String>,
    pub expressions: Vec<String>,
    pub asset_license: String,
    pub asset_sha256: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "kebab-case",
    rename_all_fields = "camelCase"
)]
pub enum ExternalRendererCommand {
    LoadModel {
        entry: String,
    },
    PlayMotion {
        motion_id: String,
        loop_motion: bool,
    },
    SetExpression {
        expression_id: String,
    },
    SetGaze {
        x: f32,
        y: f32,
    },
    HitTest {
        x: f32,
        y: f32,
    },
    SnapshotParameters,
    RestoreParameters {
        snapshot: serde_json::Value,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalRendererDiagnostic {
    pub status: String,
    pub provider_id: String,
    pub model_id: Option<String>,
    pub code: Option<String>,
    pub message: Option<String>,
}

pub fn validate_runtime_provider_authorization(
    metadata: &RuntimeProviderAuthorizationMetadata,
) -> Result<(), RuntimeProviderAuthorizationCode> {
    if metadata.authorization_reference.trim().is_empty() || !metadata.user_consent_confirmed {
        return Err(RuntimeProviderAuthorizationCode::AuthorizationRequired);
    }
    if metadata.provider_id.trim().is_empty()
        || metadata.version.trim().is_empty()
        || metadata.source.trim().is_empty()
        || metadata.architecture.trim().is_empty()
        || !valid_sha256(&metadata.sha256)
        || metadata.license.trim().is_empty()
    {
        return Err(RuntimeProviderAuthorizationCode::MetadataInvalid);
    }
    Ok(())
}

fn valid_sha256(value: &str) -> bool {
    value.len() == 64 && value.chars().all(|character| character.is_ascii_hexdigit())
}
