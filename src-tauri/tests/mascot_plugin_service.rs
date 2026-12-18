use std::fs;
use std::path::{Path, PathBuf};

use cc_notice::app_services::mascot_plugin_service::{
    MascotPluginService, MascotPluginServiceErrorCode,
};
use cc_notice::core::mascot_plugin::{MascotPluginPermission, MascotPluginState};
use sha2::{Digest, Sha256};

#[test]
fn installs_enables_disables_and_restores_registry_state() {
    let root = unique_test_root("lifecycle");
    let source = root.join("source/plugin-v1");
    write_plugin_package(&source, "1.0.0", &[]);
    let registry_root = root.join("registry");
    let mut service =
        MascotPluginService::from_root(registry_root.clone()).expect("service should initialize");

    let installed = service
        .install_local(&source)
        .expect("plugin should install");
    assert_eq!(MascotPluginState::Installed, installed.state);
    let license_error = service
        .enable("cc-notice.renderer")
        .expect_err("license confirmation should be required");
    assert_eq!(
        MascotPluginServiceErrorCode::LicenseAcceptanceRequired,
        license_error.code
    );
    service
        .accept_license("cc-notice.renderer")
        .expect("license should be accepted");
    let enabled = service
        .enable("cc-notice.renderer")
        .expect("plugin should enable");
    assert_eq!(MascotPluginState::Enabled, enabled.state);
    let disabled = service
        .disable("cc-notice.renderer")
        .expect("plugin should disable");
    assert_eq!(MascotPluginState::Disabled, disabled.state);

    let restored =
        MascotPluginService::from_root(registry_root).expect("persisted registry should restore");
    assert_eq!(MascotPluginState::Disabled, restored.list()[0].state);
}

#[test]
fn preserves_selected_asset_id_across_registry_restart() {
    let root = unique_test_root("selected-asset");
    let source = root.join("source/asset");
    write_asset_package(&source);
    let registry_root = root.join("registry");
    let mut service =
        MascotPluginService::from_root(registry_root.clone()).expect("service should initialize");
    service
        .install_local(&source)
        .expect("asset should install");
    service
        .select_asset("cc-notice.character")
        .expect("asset should be selected");

    let restored =
        MascotPluginService::from_root(registry_root).expect("persisted registry should restore");

    assert_eq!(Some("cc-notice.character"), restored.selected_asset_id());
}

#[test]
fn requires_declared_permission_before_enable() {
    let root = unique_test_root("permission");
    let source = root.join("source/plugin");
    write_plugin_package(&source, "1.0.0", &["network"]);
    let mut service =
        MascotPluginService::from_root(root.join("registry")).expect("service should initialize");
    service
        .install_local(&source)
        .expect("plugin should install");
    service
        .accept_license("cc-notice.renderer")
        .expect("license should be accepted");

    let error = service
        .enable("cc-notice.renderer")
        .expect_err("permission should be required");
    assert_eq!(MascotPluginServiceErrorCode::PermissionRequired, error.code);

    service
        .grant_permissions("cc-notice.renderer", &[MascotPluginPermission::Network])
        .expect("permission should be granted");
    assert_eq!(
        MascotPluginState::Enabled,
        service
            .enable("cc-notice.renderer")
            .expect("plugin should enable")
            .state
    );
}

#[test]
fn upgrades_and_rolls_back_between_installed_versions() {
    let root = unique_test_root("upgrade");
    let v1 = root.join("source/plugin-v1");
    let v2 = root.join("source/plugin-v2");
    write_plugin_package(&v1, "1.0.0", &[]);
    write_plugin_package(&v2, "2.0.0", &[]);
    let mut service =
        MascotPluginService::from_root(root.join("registry")).expect("service should initialize");

    service.install_local(&v1).expect("v1 should install");
    let upgraded = service.install_local(&v2).expect("v2 should install");
    assert_eq!("2.0.0", upgraded.active_version);
    assert_eq!(Some("1.0.0"), upgraded.rollback_version.as_deref());

    let rolled_back = service
        .rollback("cc-notice.renderer")
        .expect("rollback should succeed");
    assert_eq!("1.0.0", rolled_back.active_version);
    assert_eq!(Some("2.0.0"), rolled_back.rollback_version.as_deref());
}

#[test]
fn unavailable_dependency_degrades_activation_and_failed_activation_is_recorded() {
    let root = unique_test_root("degraded");
    let source = root.join("source/plugin");
    write_plugin_package_with_dependency(&source, "1.0.0", "missing.runtime");
    let mut service =
        MascotPluginService::from_root(root.join("registry")).expect("service should initialize");

    let error = service
        .install_local(&source)
        .expect_err("missing dependency should reject install");
    assert_eq!(
        MascotPluginServiceErrorCode::PackageDependencyMissing,
        error.code
    );

    let valid = root.join("source/valid");
    write_plugin_package(&valid, "1.0.0", &[]);
    service
        .install_local(&valid)
        .expect("plugin should install");
    let failed = service
        .mark_failed("cc-notice.renderer", "renderer host failed")
        .expect("failure should be recorded");
    assert_eq!(MascotPluginState::Failed, failed.state);
    assert_eq!(Some("renderer host failed"), failed.last_error.as_deref());
}

#[test]
fn uninstall_preserves_namespaced_settings_and_removes_installed_files() {
    let root = unique_test_root("uninstall");
    let source = root.join("source/plugin");
    write_plugin_package(&source, "1.0.0", &[]);
    let registry_root = root.join("registry");
    let mut service =
        MascotPluginService::from_root(registry_root.clone()).expect("service should initialize");
    let installed = service
        .install_local(&source)
        .expect("plugin should install");
    service
        .set_plugin_setting("cc-notice.renderer", "quality", serde_json::json!("high"))
        .expect("setting should save");

    service
        .uninstall("cc-notice.renderer")
        .expect("plugin should uninstall");

    assert!(service.list().is_empty());
    assert_eq!(
        Some(serde_json::json!("high")),
        service.plugin_setting("cc-notice.renderer", "quality")
    );
    assert!(!Path::new(&installed.install_path).exists());
}

fn write_asset_package(package_dir: &Path) {
    let entry = "model/asset.gif";
    let entry_path = package_dir.join(entry);
    fs::create_dir_all(entry_path.parent().expect("entry parent should exist"))
        .expect("entry directory should be created");
    fs::write(&entry_path, b"GIF89a asset").expect("entry should be written");
    let bytes = fs::read(&entry_path).expect("entry should be readable");
    let file_hash = sha256_hex(&bytes);
    let content_hash = sha256_hex(file_hash.as_bytes());
    let manifest = serde_json::json!({
        "schemaVersion": "mascot-package/v1",
        "kind": "asset",
        "id": "cc-notice.character",
        "version": "1.0.0",
        "license": "CC Notice Character License",
        "source": "local",
        "contentSha256": content_hash,
        "entry": entry,
        "renderer": "gif",
        "files": [{
            "path": entry,
            "sha256": file_hash,
            "sizeBytes": bytes.len()
        }],
        "dependencies": []
    });
    fs::write(
        package_dir.join("package.manifest.json"),
        serde_json::to_vec_pretty(&manifest).expect("manifest should serialize"),
    )
    .expect("manifest should be written");
}

fn write_plugin_package(package_dir: &Path, version: &str, permissions: &[&str]) {
    write_plugin_package_internal(package_dir, version, permissions, None);
}

fn write_plugin_package_with_dependency(package_dir: &Path, version: &str, runtime_id: &str) {
    write_plugin_package_internal(package_dir, version, &[], Some(runtime_id));
}

fn write_plugin_package_internal(
    package_dir: &Path,
    version: &str,
    permissions: &[&str],
    runtime_id: Option<&str>,
) {
    let entry = "plugin/entry.js";
    let entry_path = package_dir.join(entry);
    fs::create_dir_all(entry_path.parent().expect("entry parent should exist"))
        .expect("entry directory should be created");
    fs::write(&entry_path, format!("plugin {version}")).expect("entry should be written");
    let bytes = fs::read(&entry_path).expect("entry should be readable");
    let file_hash = sha256_hex(&bytes);
    let content_hash = sha256_hex(file_hash.as_bytes());
    let dependencies = runtime_id
        .map(|id| {
            vec![serde_json::json!({
                "kind": "runtime",
                "id": id,
                "version": "1.0.0"
            })]
        })
        .unwrap_or_default();
    let manifest = serde_json::json!({
        "schemaVersion": "mascot-package/v1",
        "kind": "plugin",
        "id": "cc-notice.renderer",
        "version": version,
        "license": "MIT",
        "source": "local",
        "contentSha256": content_hash,
        "entry": entry,
        "permissions": permissions,
        "files": [{
            "path": entry,
            "sha256": file_hash,
            "sizeBytes": bytes.len()
        }],
        "dependencies": dependencies
    });
    fs::write(
        package_dir.join("package.manifest.json"),
        serde_json::to_vec_pretty(&manifest).expect("manifest should serialize"),
    )
    .expect("manifest should be written");
}

fn sha256_hex(bytes: &[u8]) -> String {
    let mut digest = Sha256::new();
    digest.update(bytes);
    hex::encode(digest.finalize())
}

fn unique_test_root(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "cc-notice-mascot-plugin-service-{name}-{}",
        std::process::id()
    ));
    let _ = fs::remove_dir_all(&root);
    fs::create_dir_all(&root).expect("test root should be created");
    root
}
