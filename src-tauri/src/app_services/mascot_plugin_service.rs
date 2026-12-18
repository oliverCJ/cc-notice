use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::app_services::mascot_package_service::{
    scan_mascot_package_from_dir, MascotPackageDependency, MascotPackageDiagnostic,
    MascotPackageKind,
};
use crate::core::mascot_plugin::{MascotPluginPermission, MascotPluginState};
use crate::infrastructure::file_config;

const REGISTRY_FILE_NAME: &str = "registry.json";
const PACKAGES_DIR_NAME: &str = "packages";
const STAGING_DIR_NAME: &str = ".staging";

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledMascotPackage {
    pub kind: MascotPackageKind,
    pub id: String,
    pub active_version: String,
    pub rollback_version: Option<String>,
    pub installed_versions: Vec<String>,
    pub state: MascotPluginState,
    pub license: String,
    pub sha256: String,
    pub install_path: String,
    pub requested_permissions: Vec<MascotPluginPermission>,
    pub granted_permissions: Vec<MascotPluginPermission>,
    pub license_accepted: bool,
    pub last_error: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum MascotPluginServiceErrorCode {
    PackageInvalid,
    PackageAlreadyInstalled,
    PackageNotFound,
    PackageDependencyMissing,
    LicenseAcceptanceRequired,
    PermissionRequired,
    PermissionNotRequested,
    InvalidStateTransition,
    RollbackUnavailable,
    StorageFailed,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPluginServiceError {
    pub code: MascotPluginServiceErrorCode,
    pub message: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPluginDiagnostic {
    pub plugin_id: String,
    pub state: MascotPluginState,
    pub code: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct MascotPluginRegistry {
    #[serde(default)]
    packages: Vec<StoredPackage>,
    #[serde(default)]
    settings: HashMap<String, HashMap<String, serde_json::Value>>,
    #[serde(default)]
    selected_asset_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StoredPackage {
    kind: MascotPackageKind,
    id: String,
    active_version: String,
    rollback_version: Option<String>,
    installed_versions: Vec<String>,
    state: MascotPluginState,
    license: String,
    sha256: String,
    requested_permissions: Vec<MascotPluginPermission>,
    granted_permissions: Vec<MascotPluginPermission>,
    #[serde(default)]
    license_accepted: bool,
    dependencies: Vec<MascotPackageDependency>,
    last_error: Option<String>,
}

pub struct MascotPluginService {
    root: PathBuf,
    registry: MascotPluginRegistry,
}

impl MascotPluginService {
    pub fn from_app_home(app_home: &Path) -> Result<Self, String> {
        Self::from_root(app_home.join("plugins"))
    }

    pub fn from_root(root: PathBuf) -> Result<Self, String> {
        fs::create_dir_all(root.join(PACKAGES_DIR_NAME)).map_err(|error| error.to_string())?;
        fs::create_dir_all(root.join(STAGING_DIR_NAME)).map_err(|error| error.to_string())?;
        let registry_path = root.join(REGISTRY_FILE_NAME);
        let registry = if registry_path.exists() {
            let content = fs::read(&registry_path).map_err(|error| error.to_string())?;
            serde_json::from_slice(&content).map_err(|error| error.to_string())?
        } else {
            MascotPluginRegistry::default()
        };
        Ok(Self { root, registry })
    }

    pub fn list(&self) -> Vec<InstalledMascotPackage> {
        let mut packages = self
            .registry
            .packages
            .iter()
            .map(|package| self.view(package))
            .collect::<Vec<_>>();
        packages.sort_by(|left, right| left.id.cmp(&right.id));
        packages
    }

    pub fn selected_asset_id(&self) -> Option<&str> {
        self.registry.selected_asset_id.as_deref()
    }

    pub fn diagnostics(&self) -> Vec<MascotPluginDiagnostic> {
        self.registry
            .packages
            .iter()
            .filter_map(|package| {
                package
                    .last_error
                    .as_ref()
                    .map(|message| MascotPluginDiagnostic {
                        plugin_id: package.id.clone(),
                        state: package.state,
                        code: "MASCOT_PLUGIN_RUNTIME_FAILED".to_string(),
                        message: message.clone(),
                    })
            })
            .collect()
    }

    pub fn install_local(
        &mut self,
        source_dir: &Path,
    ) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
        let package = scan_mascot_package_from_dir(source_dir).map_err(package_error)?;
        self.validate_dependencies(&package.dependencies)?;
        let destination = self.package_version_dir(package.kind, &package.id, &package.version);
        if destination.exists() {
            return Err(error(
                MascotPluginServiceErrorCode::PackageAlreadyInstalled,
                "package version is already installed",
            ));
        }

        let staging = self.root.join(STAGING_DIR_NAME).join(format!(
            "{}-{}-{}",
            kind_name(package.kind),
            package.id,
            package.version
        ));
        if staging.exists() {
            fs::remove_dir_all(&staging).map_err(storage_error)?;
        }
        copy_directory(source_dir, &staging).map_err(storage_error)?;
        let staged = scan_mascot_package_from_dir(&staging).map_err(package_error)?;
        if staged.sha256 != package.sha256 {
            let _ = fs::remove_dir_all(&staging);
            return Err(error(
                MascotPluginServiceErrorCode::PackageInvalid,
                "staged package content changed during installation",
            ));
        }
        if let Some(parent) = destination.parent() {
            fs::create_dir_all(parent).map_err(storage_error)?;
        }
        fs::rename(&staging, &destination).map_err(storage_error)?;

        let existing = self
            .registry
            .packages
            .iter_mut()
            .find(|item| item.kind == package.kind && item.id == package.id);
        if let Some(existing) = existing {
            let previous = existing.active_version.clone();
            existing.active_version = package.version.clone();
            existing.rollback_version = Some(previous);
            existing.installed_versions.push(package.version.clone());
            existing.installed_versions.sort();
            existing.installed_versions.dedup();
            existing.state = MascotPluginState::Installed;
            existing.license = package.license;
            existing.sha256 = package.sha256;
            existing
                .granted_permissions
                .retain(|permission| package.permissions.contains(permission));
            existing.requested_permissions = package.permissions;
            existing.license_accepted = false;
            existing.dependencies = package.dependencies;
            existing.last_error = None;
        } else {
            self.registry.packages.push(StoredPackage {
                kind: package.kind,
                id: package.id.clone(),
                active_version: package.version.clone(),
                rollback_version: None,
                installed_versions: vec![package.version],
                state: MascotPluginState::Installed,
                license: package.license,
                sha256: package.sha256,
                requested_permissions: package.permissions,
                granted_permissions: Vec::new(),
                license_accepted: false,
                dependencies: package.dependencies,
                last_error: None,
            });
        }
        self.save()?;
        self.package_view(package.kind, &package.id)
    }

    pub fn enable(
        &mut self,
        plugin_id: &str,
    ) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
        let package = self.plugin_mut(plugin_id)?;
        if !package.license_accepted {
            return Err(error(
                MascotPluginServiceErrorCode::LicenseAcceptanceRequired,
                "plugin license must be accepted before enable",
            ));
        }
        let granted = package
            .granted_permissions
            .iter()
            .copied()
            .collect::<HashSet<_>>();
        if package
            .requested_permissions
            .iter()
            .any(|permission| !granted.contains(permission))
        {
            return Err(error(
                MascotPluginServiceErrorCode::PermissionRequired,
                "plugin permissions must be granted before enable",
            ));
        }
        if !matches!(
            package.state,
            MascotPluginState::Installed | MascotPluginState::Disabled | MascotPluginState::Failed
        ) {
            return Err(error(
                MascotPluginServiceErrorCode::InvalidStateTransition,
                "plugin cannot be enabled from its current state",
            ));
        }
        package.state = MascotPluginState::Enabled;
        package.last_error = None;
        self.save()?;
        self.package_view(MascotPackageKind::Plugin, plugin_id)
    }

    pub fn disable(
        &mut self,
        plugin_id: &str,
    ) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
        let package = self.plugin_mut(plugin_id)?;
        if matches!(package.state, MascotPluginState::Uninstalled) {
            return Err(error(
                MascotPluginServiceErrorCode::InvalidStateTransition,
                "uninstalled plugin cannot be disabled",
            ));
        }
        package.state = MascotPluginState::Disabled;
        self.save()?;
        self.package_view(MascotPackageKind::Plugin, plugin_id)
    }

    pub fn mark_failed(
        &mut self,
        plugin_id: &str,
        message: &str,
    ) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
        let package = self.plugin_mut(plugin_id)?;
        package.state = MascotPluginState::Failed;
        package.last_error = Some(message.to_string());
        self.save()?;
        self.package_view(MascotPackageKind::Plugin, plugin_id)
    }

    pub fn accept_license(
        &mut self,
        plugin_id: &str,
    ) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
        let package = self.plugin_mut(plugin_id)?;
        package.license_accepted = true;
        self.save()?;
        self.package_view(MascotPackageKind::Plugin, plugin_id)
    }

    pub fn grant_permissions(
        &mut self,
        plugin_id: &str,
        permissions: &[MascotPluginPermission],
    ) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
        let package = self.plugin_mut(plugin_id)?;
        if permissions
            .iter()
            .any(|permission| !package.requested_permissions.contains(permission))
        {
            return Err(error(
                MascotPluginServiceErrorCode::PermissionNotRequested,
                "permission was not requested by plugin manifest",
            ));
        }
        package.granted_permissions = permissions.to_vec();
        package
            .granted_permissions
            .sort_by_key(|permission| permission_order(*permission));
        package.granted_permissions.dedup();
        self.save()?;
        self.package_view(MascotPackageKind::Plugin, plugin_id)
    }

    pub fn rollback(
        &mut self,
        plugin_id: &str,
    ) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
        let package = self.plugin_mut(plugin_id)?;
        let rollback = package.rollback_version.take().ok_or_else(|| {
            error(
                MascotPluginServiceErrorCode::RollbackUnavailable,
                "plugin rollback version is not available",
            )
        })?;
        let current = std::mem::replace(&mut package.active_version, rollback);
        package.rollback_version = Some(current);
        package.state = MascotPluginState::Installed;
        package.last_error = None;
        self.save()?;
        self.package_view(MascotPackageKind::Plugin, plugin_id)
    }

    pub fn uninstall(&mut self, plugin_id: &str) -> Result<(), MascotPluginServiceError> {
        let index = self
            .registry
            .packages
            .iter()
            .position(|package| {
                package.kind == MascotPackageKind::Plugin && package.id == plugin_id
            })
            .ok_or_else(not_found_error)?;
        let package = self.registry.packages.remove(index);
        let package_dir = self
            .root
            .join(PACKAGES_DIR_NAME)
            .join(kind_name(package.kind))
            .join(&package.id);
        if package_dir.exists() {
            fs::remove_dir_all(package_dir).map_err(storage_error)?;
        }
        self.save()
    }

    pub fn select_asset(&mut self, asset_id: &str) -> Result<String, MascotPluginServiceError> {
        if !self
            .registry
            .packages
            .iter()
            .any(|package| package.kind == MascotPackageKind::Asset && package.id == asset_id)
        {
            return Err(not_found_error());
        }
        self.registry.selected_asset_id = Some(asset_id.to_string());
        self.save()?;
        Ok(asset_id.to_string())
    }

    pub fn set_plugin_setting(
        &mut self,
        plugin_id: &str,
        key: &str,
        value: serde_json::Value,
    ) -> Result<(), MascotPluginServiceError> {
        if key.trim().is_empty() {
            return Err(error(
                MascotPluginServiceErrorCode::StorageFailed,
                "plugin setting key cannot be empty",
            ));
        }
        self.registry
            .settings
            .entry(plugin_id.to_string())
            .or_default()
            .insert(key.to_string(), value);
        self.save()
    }

    pub fn plugin_setting(&self, plugin_id: &str, key: &str) -> Option<serde_json::Value> {
        self.registry
            .settings
            .get(plugin_id)
            .and_then(|settings| settings.get(key))
            .cloned()
    }

    fn plugin_mut(
        &mut self,
        plugin_id: &str,
    ) -> Result<&mut StoredPackage, MascotPluginServiceError> {
        self.registry
            .packages
            .iter_mut()
            .find(|package| package.kind == MascotPackageKind::Plugin && package.id == plugin_id)
            .ok_or_else(not_found_error)
    }

    fn package_view(
        &self,
        kind: MascotPackageKind,
        id: &str,
    ) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
        self.registry
            .packages
            .iter()
            .find(|package| package.kind == kind && package.id == id)
            .map(|package| self.view(package))
            .ok_or_else(not_found_error)
    }

    fn view(&self, package: &StoredPackage) -> InstalledMascotPackage {
        InstalledMascotPackage {
            kind: package.kind,
            id: package.id.clone(),
            active_version: package.active_version.clone(),
            rollback_version: package.rollback_version.clone(),
            installed_versions: package.installed_versions.clone(),
            state: package.state,
            license: package.license.clone(),
            sha256: package.sha256.clone(),
            install_path: self
                .package_version_dir(package.kind, &package.id, &package.active_version)
                .to_string_lossy()
                .to_string(),
            requested_permissions: package.requested_permissions.clone(),
            granted_permissions: package.granted_permissions.clone(),
            license_accepted: package.license_accepted,
            last_error: package.last_error.clone(),
        }
    }

    fn validate_dependencies(
        &self,
        dependencies: &[MascotPackageDependency],
    ) -> Result<(), MascotPluginServiceError> {
        if dependencies.iter().any(|dependency| {
            !self.registry.packages.iter().any(|package| {
                package.kind == dependency.kind
                    && package.id == dependency.id
                    && package.installed_versions.contains(&dependency.version)
            })
        }) {
            return Err(error(
                MascotPluginServiceErrorCode::PackageDependencyMissing,
                "package dependency is not installed",
            ));
        }
        Ok(())
    }

    fn package_version_dir(&self, kind: MascotPackageKind, id: &str, version: &str) -> PathBuf {
        self.root
            .join(PACKAGES_DIR_NAME)
            .join(kind_name(kind))
            .join(id)
            .join(version)
    }

    fn save(&self) -> Result<(), MascotPluginServiceError> {
        let path = self.root.join(REGISTRY_FILE_NAME);
        let content = serde_json::to_vec_pretty(&self.registry).map_err(|serialize_error| {
            error(
                MascotPluginServiceErrorCode::StorageFailed,
                serialize_error.to_string(),
            )
        })?;
        file_config::write_bytes_atomic(&path, &content).map_err(storage_error)
    }
}

fn copy_directory(source: &Path, destination: &Path) -> Result<(), String> {
    fs::create_dir_all(destination).map_err(|error| error.to_string())?;
    for entry in fs::read_dir(source).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        let source_path = entry.path();
        let destination_path = destination.join(entry.file_name());
        let metadata = fs::symlink_metadata(&source_path).map_err(|error| error.to_string())?;
        if metadata.is_dir() {
            copy_directory(&source_path, &destination_path)?;
        } else if metadata.file_type().is_symlink() {
            return Err("package cannot contain symlinks".to_string());
        } else {
            fs::copy(source_path, destination_path).map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

fn kind_name(kind: MascotPackageKind) -> &'static str {
    match kind {
        MascotPackageKind::Plugin => "plugin",
        MascotPackageKind::Runtime => "runtime",
        MascotPackageKind::Asset => "asset",
    }
}

fn permission_order(permission: MascotPluginPermission) -> u8 {
    match permission {
        MascotPluginPermission::Network => 0,
        MascotPluginPermission::Filesystem => 1,
        MascotPluginPermission::Process => 2,
        MascotPluginPermission::SystemNotifications => 3,
    }
}

fn package_error(diagnostic: MascotPackageDiagnostic) -> MascotPluginServiceError {
    error(
        MascotPluginServiceErrorCode::PackageInvalid,
        format!("{:?}: {}", diagnostic.code, diagnostic.message),
    )
}

fn storage_error(error_value: impl ToString) -> MascotPluginServiceError {
    error(
        MascotPluginServiceErrorCode::StorageFailed,
        error_value.to_string(),
    )
}

fn not_found_error() -> MascotPluginServiceError {
    error(
        MascotPluginServiceErrorCode::PackageNotFound,
        "plugin is not installed",
    )
}

fn error(
    code: MascotPluginServiceErrorCode,
    message: impl Into<String>,
) -> MascotPluginServiceError {
    MascotPluginServiceError {
        code,
        message: message.into(),
    }
}
