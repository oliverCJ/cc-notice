use serde::{Deserialize, Serialize};

pub const MASCOT_PLUGIN_PROTOCOL_VERSION: &str = "mascot-plugin/v1";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MascotPluginCapability {
    Renderer,
    HitTest,
    Gaze,
    MascotEvents,
    Surface,
    Settings,
    Diagnostics,
    Audio,
    Network,
    Filesystem,
    Process,
    SystemNotifications,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MascotPluginPermission {
    Network,
    Filesystem,
    Process,
    SystemNotifications,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPluginRuntimeProvider {
    pub id: String,
    pub version: String,
    pub source: String,
    pub sha256: String,
    pub architectures: Vec<String>,
    pub license: String,
    pub user_consent_required: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MascotPluginAssetSource {
    Bundled,
    Local,
    Remote,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPluginAssetDependency {
    pub id: String,
    pub version: String,
    pub license: String,
    pub source: MascotPluginAssetSource,
    pub sha256: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPluginManifest {
    pub id: String,
    pub name: String,
    pub version: String,
    pub api_version: String,
    pub author: String,
    pub license: String,
    pub entry: String,
    pub capabilities: Vec<MascotPluginCapability>,
    pub permissions: Vec<MascotPluginPermission>,
    pub runtime_providers: Vec<MascotPluginRuntimeProvider>,
    pub asset_dependencies: Vec<MascotPluginAssetDependency>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MascotPluginValidationCode {
    IdInvalid,
    ApiVersionUnsupported,
    LicenseRequired,
    EntryInvalid,
    PermissionRequired,
    RuntimeMetadataInvalid,
    AssetMetadataInvalid,
    InvalidStateTransition,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MascotPluginState {
    Discovered,
    Installed,
    Enabled,
    Running,
    Degraded,
    Disabled,
    Failed,
    Uninstalled,
}

fn valid_id(value: &str) -> bool {
    !value.is_empty()
        && value.chars().all(|character| {
            character.is_ascii_lowercase()
                || character.is_ascii_digit()
                || ".-_".contains(character)
        })
        && value
            .chars()
            .next()
            .is_some_and(|character| character.is_ascii_lowercase() || character.is_ascii_digit())
}

fn valid_sha256(value: &str) -> bool {
    value.len() == 64 && value.chars().all(|character| character.is_ascii_hexdigit())
}

fn valid_package_path(value: &str) -> bool {
    !value.is_empty()
        && !value.starts_with('/')
        && !value.split('/').any(|segment| segment == "..")
        && value
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || ".-_/".contains(character))
}

fn required_permission(capability: MascotPluginCapability) -> Option<MascotPluginPermission> {
    match capability {
        MascotPluginCapability::Network => Some(MascotPluginPermission::Network),
        MascotPluginCapability::Filesystem => Some(MascotPluginPermission::Filesystem),
        MascotPluginCapability::Process => Some(MascotPluginPermission::Process),
        MascotPluginCapability::SystemNotifications => {
            Some(MascotPluginPermission::SystemNotifications)
        }
        _ => None,
    }
}

fn valid_runtime_provider(provider: &MascotPluginRuntimeProvider) -> bool {
    !provider.id.is_empty()
        && !provider.version.is_empty()
        && !provider.source.is_empty()
        && valid_sha256(&provider.sha256)
        && !provider.architectures.is_empty()
        && !provider.license.trim().is_empty()
        && provider.user_consent_required
}

fn valid_asset_dependency(dependency: &MascotPluginAssetDependency) -> bool {
    !dependency.id.is_empty()
        && !dependency.version.is_empty()
        && !dependency.license.trim().is_empty()
        && valid_sha256(&dependency.sha256)
}

pub fn validate_mascot_plugin_manifest(
    manifest: &MascotPluginManifest,
) -> Result<(), MascotPluginValidationCode> {
    if !valid_id(&manifest.id) {
        return Err(MascotPluginValidationCode::IdInvalid);
    }
    if manifest.api_version != MASCOT_PLUGIN_PROTOCOL_VERSION {
        return Err(MascotPluginValidationCode::ApiVersionUnsupported);
    }
    if manifest.license.trim().is_empty() {
        return Err(MascotPluginValidationCode::LicenseRequired);
    }
    if !valid_package_path(&manifest.entry) {
        return Err(MascotPluginValidationCode::EntryInvalid);
    }

    for capability in &manifest.capabilities {
        if let Some(permission) = required_permission(*capability) {
            if !manifest.permissions.contains(&permission) {
                return Err(MascotPluginValidationCode::PermissionRequired);
            }
        }
    }

    if manifest
        .runtime_providers
        .iter()
        .any(|provider| !valid_runtime_provider(provider))
    {
        return Err(MascotPluginValidationCode::RuntimeMetadataInvalid);
    }
    if manifest
        .asset_dependencies
        .iter()
        .any(|dependency| !valid_asset_dependency(dependency))
    {
        return Err(MascotPluginValidationCode::AssetMetadataInvalid);
    }

    Ok(())
}

pub fn validate_mascot_plugin_state_transition(
    current: MascotPluginState,
    next: MascotPluginState,
) -> Result<(), MascotPluginValidationCode> {
    let allowed = match current {
        MascotPluginState::Discovered => matches!(
            next,
            MascotPluginState::Installed
                | MascotPluginState::Failed
                | MascotPluginState::Uninstalled
        ),
        MascotPluginState::Installed => matches!(
            next,
            MascotPluginState::Enabled
                | MascotPluginState::Disabled
                | MascotPluginState::Failed
                | MascotPluginState::Uninstalled
        ),
        MascotPluginState::Enabled => matches!(
            next,
            MascotPluginState::Running | MascotPluginState::Disabled | MascotPluginState::Failed
        ),
        MascotPluginState::Running => matches!(
            next,
            MascotPluginState::Enabled
                | MascotPluginState::Degraded
                | MascotPluginState::Failed
                | MascotPluginState::Disabled
        ),
        MascotPluginState::Degraded => matches!(
            next,
            MascotPluginState::Running
                | MascotPluginState::Enabled
                | MascotPluginState::Failed
                | MascotPluginState::Disabled
        ),
        MascotPluginState::Disabled => {
            matches!(
                next,
                MascotPluginState::Enabled | MascotPluginState::Uninstalled
            )
        }
        MascotPluginState::Failed => matches!(
            next,
            MascotPluginState::Installed
                | MascotPluginState::Enabled
                | MascotPluginState::Disabled
                | MascotPluginState::Uninstalled
        ),
        MascotPluginState::Uninstalled => false,
    };

    if allowed {
        Ok(())
    } else {
        Err(MascotPluginValidationCode::InvalidStateTransition)
    }
}
