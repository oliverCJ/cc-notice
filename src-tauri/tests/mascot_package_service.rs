use std::fs;
use std::path::{Path, PathBuf};

use sha2::{Digest, Sha256};

use cc_notice::app_services::custom_mascot_service::{
    scan_custom_mascot_packs_from_root, CustomMascotRenderer,
};
use cc_notice::app_services::mascot_package_service::{
    scan_mascot_packages_from_root, MascotPackageDiagnosticCode, MascotPackageKind,
};

#[test]
fn scans_plugin_runtime_and_asset_as_separate_records() {
    let root = unique_test_root("separate-records");
    write_package(
        &root.join("runtime"),
        "runtime",
        "cc-notice.runtime",
        "runtime/core.js",
        &[],
    );
    write_package(
        &root.join("asset"),
        "asset",
        "cc-notice.character",
        "assets/model.json",
        &[],
    );
    write_package(
        &root.join("plugin"),
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[
            ("runtime", "cc-notice.runtime"),
            ("asset", "cc-notice.character"),
        ],
    );

    let result = scan_mascot_packages_from_root(root).expect("scan should complete");

    assert!(result.diagnostics.is_empty());
    assert_eq!(3, result.packages.len());
    assert!(result
        .packages
        .iter()
        .any(|package| package.kind == MascotPackageKind::Plugin));
    assert!(result
        .packages
        .iter()
        .any(|package| package.kind == MascotPackageKind::Runtime));
    assert!(result
        .packages
        .iter()
        .any(|package| package.kind == MascotPackageKind::Asset));
    assert!(result.packages.iter().all(|package| {
        !package.license.is_empty()
            && package.sha256.len() == 64
            && !package.install_path.is_empty()
    }));
}

#[test]
fn rejects_parent_and_absolute_entry_paths() {
    for (name, entry) in [("parent", "../entry.js"), ("absolute", "/tmp/entry.js")] {
        let root = unique_test_root(name);
        write_package(
            &root.join("plugin"),
            "plugin",
            "cc-notice.renderer",
            entry,
            &[],
        );

        let result = scan_mascot_packages_from_root(root).expect("scan should complete");

        assert_eq!(0, result.packages.len());
        assert_eq!(
            MascotPackageDiagnosticCode::InvalidPackagePath,
            result.diagnostics[0].code
        );
    }
}

#[cfg(unix)]
#[test]
fn rejects_symlink_that_escapes_package_directory() {
    use std::os::unix::fs::symlink;

    let root = unique_test_root("symlink-escape");
    let package_dir = root.join("plugin");
    write_package(
        &package_dir,
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[],
    );
    let outside = root.join("outside.js");
    fs::write(&outside, "outside").expect("outside file should be written");
    let entry = package_dir.join("plugin/entry.js");
    fs::remove_file(&entry).expect("entry should be removed");
    symlink(&outside, &entry).expect("symlink should be created");

    let result = scan_mascot_packages_from_root(root).expect("scan should complete");

    assert_eq!(0, result.packages.len());
    assert_eq!(
        MascotPackageDiagnosticCode::PackagePathEscape,
        result.diagnostics[0].code
    );
}

#[test]
fn rejects_undeclared_files_and_hash_mismatch() {
    let undeclared_root = unique_test_root("undeclared-file");
    let undeclared_dir = undeclared_root.join("plugin");
    write_package(
        &undeclared_dir,
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[],
    );
    fs::write(undeclared_dir.join("plugin/hidden.js"), "hidden")
        .expect("undeclared file should be written");

    let undeclared = scan_mascot_packages_from_root(undeclared_root).expect("scan should complete");
    assert_eq!(
        MascotPackageDiagnosticCode::UndeclaredPackageFile,
        undeclared.diagnostics[0].code
    );

    let mismatch_root = unique_test_root("hash-mismatch");
    let mismatch_dir = mismatch_root.join("plugin");
    write_package(
        &mismatch_dir,
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[],
    );
    fs::write(mismatch_dir.join("plugin/entry.js"), "changed entry")
        .expect("entry should be changed");

    let mismatch = scan_mascot_packages_from_root(mismatch_root).expect("scan should complete");
    assert_eq!(
        MascotPackageDiagnosticCode::PackageFileHashMismatch,
        mismatch.diagnostics[0].code
    );
}

#[test]
fn rejects_duplicate_ids_missing_license_and_missing_runtime_dependency() {
    let duplicate_root = unique_test_root("duplicate-id");
    write_package(
        &duplicate_root.join("plugin-a"),
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[],
    );
    write_package(
        &duplicate_root.join("plugin-b"),
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[],
    );
    let duplicate = scan_mascot_packages_from_root(duplicate_root).expect("scan should complete");
    assert_eq!(0, duplicate.packages.len());
    assert_eq!(
        MascotPackageDiagnosticCode::DuplicatePackageId,
        duplicate.diagnostics[0].code
    );

    let license_root = unique_test_root("missing-license");
    let license_dir = license_root.join("plugin");
    write_package(
        &license_dir,
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[],
    );
    update_manifest(&license_dir, |manifest| manifest["license"] = "".into());
    let license = scan_mascot_packages_from_root(license_root).expect("scan should complete");
    assert_eq!(
        MascotPackageDiagnosticCode::PackageLicenseRequired,
        license.diagnostics[0].code
    );

    let dependency_root = unique_test_root("missing-runtime");
    write_package(
        &dependency_root.join("plugin"),
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[("runtime", "cc-notice.missing-runtime")],
    );
    let dependency = scan_mascot_packages_from_root(dependency_root).expect("scan should complete");
    assert_eq!(0, dependency.packages.len());
    assert_eq!(
        MascotPackageDiagnosticCode::MissingPackageDependency,
        dependency.diagnostics[0].code
    );
}

#[test]
fn rejects_manifest_file_count_and_total_size_limits() {
    let count_root = unique_test_root("file-count");
    let count_dir = count_root.join("plugin");
    write_package(
        &count_dir,
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[],
    );
    update_manifest(&count_dir, |manifest| {
        let files = manifest["files"]
            .as_array_mut()
            .expect("files should exist");
        for index in 0..256 {
            files.push(serde_json::json!({
                "path": format!("plugin/extra-{index}.js"),
                "sha256": "a".repeat(64),
                "sizeBytes": 1
            }));
        }
    });
    let count = scan_mascot_packages_from_root(count_root).expect("scan should complete");
    assert_eq!(
        MascotPackageDiagnosticCode::TooManyPackageFiles,
        count.diagnostics[0].code
    );

    let size_root = unique_test_root("total-size");
    let size_dir = size_root.join("plugin");
    write_package(
        &size_dir,
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[],
    );
    update_manifest(&size_dir, |manifest| {
        manifest["files"][0]["sizeBytes"] = (81_u64 * 1024 * 1024).into();
    });
    let size = scan_mascot_packages_from_root(size_root).expect("scan should complete");
    assert_eq!(
        MascotPackageDiagnosticCode::PackageTooLarge,
        size.diagnostics[0].code
    );
}

#[test]
fn keeps_legacy_gif_manifest_loadable_as_gif() {
    let root = unique_test_root("legacy-gif");
    let package_dir = root.join("legacy-gif");
    write_legacy_gif_pack(&package_dir);

    let result = scan_custom_mascot_packs_from_root(root).expect("legacy scan should complete");

    assert!(result.diagnostics.is_empty());
    assert_eq!(1, result.packs.len());
    assert_eq!("legacy-gif", result.packs[0].id);
    assert_eq!(CustomMascotRenderer::Gif, result.packs[0].renderer);
}

#[test]
fn rejects_runtime_without_authorization_metadata() {
    let root = unique_test_root("runtime-authorization");
    let package_dir = root.join("runtime");
    write_package(
        &package_dir,
        "runtime",
        "cc-notice.runtime",
        "runtime/core.js",
        &[],
    );
    update_manifest(&package_dir, |manifest| {
        manifest["authorizationReference"] = serde_json::Value::String(String::new());
        manifest["userConsentConfirmed"] = serde_json::Value::Bool(false);
        manifest["architectures"] = serde_json::json!([]);
    });

    let result = scan_mascot_packages_from_root(root).expect("scan should complete");
    assert_eq!(
        MascotPackageDiagnosticCode::RuntimeAuthorizationRequired,
        result.diagnostics[0].code
    );
}

#[test]
fn rejects_oversized_manifest_and_renderer_incompatible_with_package_kind() {
    let manifest_root = unique_test_root("manifest-size");
    let manifest_dir = manifest_root.join("plugin");
    fs::create_dir_all(&manifest_dir).expect("package directory should be created");
    fs::write(
        manifest_dir.join("package.manifest.json"),
        "x".repeat(257 * 1024),
    )
    .expect("oversized manifest should be written");
    let manifest = scan_mascot_packages_from_root(manifest_root).expect("scan should complete");
    assert_eq!(
        MascotPackageDiagnosticCode::ManifestTooLarge,
        manifest.diagnostics[0].code
    );

    let renderer_root = unique_test_root("renderer-incompatible");
    let renderer_dir = renderer_root.join("plugin");
    write_package(
        &renderer_dir,
        "plugin",
        "cc-notice.renderer",
        "plugin/entry.js",
        &[],
    );
    update_manifest(&renderer_dir, |manifest| {
        manifest["renderer"] = "gif".into();
    });
    let renderer = scan_mascot_packages_from_root(renderer_root).expect("scan should complete");
    assert_eq!(
        MascotPackageDiagnosticCode::PackageRendererIncompatible,
        renderer.diagnostics[0].code
    );
}

fn write_legacy_gif_pack(package_dir: &Path) {
    let animations_dir = package_dir.join("animations");
    fs::create_dir_all(&animations_dir).expect("legacy animation directory should be created");
    for file_name in [
        "idle.gif",
        "task.gif",
        "working.gif",
        "success.gif",
        "error.gif",
    ] {
        fs::write(animations_dir.join(file_name), b"GIF89a").expect("legacy gif should be written");
    }
    let manifest = serde_json::json!({
        "id": "legacy-gif",
        "name": "Legacy GIF",
        "version": "1.0.0",
        "renderer": "gif",
        "animations": {
            "idle": "animations/idle.gif",
            "task": "animations/task.gif",
            "working": "animations/working.gif",
            "success": "animations/success.gif",
            "error": "animations/error.gif"
        },
        "actions": [
            {"id":"idle.loop","state":"idle","animation":"idle","loop":true,"interruptible":true},
            {"id":"task.wave","state":"task-received","animation":"task","interruptible":true},
            {"id":"working.loop","state":"working","animation":"working","loop":true,"interruptible":true},
            {"id":"success.hold","state":"success","animation":"success","interruptible":false},
            {"id":"error.hold","state":"error","animation":"error","interruptible":false}
        ],
        "interactions": {
            "hoverActionId": "idle.loop",
            "clickActionId": "task.wave"
        }
    });
    fs::write(
        package_dir.join("manifest.json"),
        serde_json::to_vec_pretty(&manifest).expect("legacy manifest should serialize"),
    )
    .expect("legacy manifest should be written");
}

fn write_package(
    package_dir: &Path,
    kind: &str,
    id: &str,
    entry: &str,
    dependencies: &[(&str, &str)],
) {
    let entry_path = package_dir.join(entry.trim_start_matches('/'));
    if let Some(parent) = entry_path.parent() {
        fs::create_dir_all(parent).expect("entry directory should be created");
    }
    fs::write(&entry_path, "package entry").expect("entry should be written");
    let entry_bytes = fs::read(&entry_path).expect("entry should be readable");
    let entry_hash = sha256_hex(&entry_bytes);
    let content_hash = sha256_hex(entry_hash.as_bytes());
    let manifest = serde_json::json!({
        "schemaVersion": "mascot-package/v1",
        "kind": kind,
        "id": id,
        "version": "1.0.0",
        "license": "MIT",
        "source": "local",
        "contentSha256": content_hash,
        "entry": entry,
        "renderer": if kind == "asset" { Some("gif") } else { None::<&str> },
        "authorizationReference": if kind == "runtime" { Some("test-contract") } else { None::<&str> },
        "userConsentConfirmed": kind == "runtime",
        "architectures": if kind == "runtime" { vec!["aarch64-apple-darwin"] } else { Vec::<&str>::new() },
        "files": [{
            "path": entry,
            "sha256": entry_hash,
            "sizeBytes": entry_bytes.len()
        }],
        "dependencies": dependencies.iter().map(|(kind, id)| serde_json::json!({
            "kind": kind,
            "id": id,
            "version": "1.0.0"
        })).collect::<Vec<_>>()
    });
    fs::create_dir_all(package_dir).expect("package directory should exist");
    fs::write(
        package_dir.join("package.manifest.json"),
        serde_json::to_vec_pretty(&manifest).expect("manifest should serialize"),
    )
    .expect("manifest should be written");
}

fn update_manifest(package_dir: &Path, update: impl FnOnce(&mut serde_json::Value)) {
    let path = package_dir.join("package.manifest.json");
    let mut manifest: serde_json::Value =
        serde_json::from_slice(&fs::read(&path).expect("manifest should exist"))
            .expect("manifest should parse");
    update(&mut manifest);
    fs::write(
        path,
        serde_json::to_vec_pretty(&manifest).expect("manifest should serialize"),
    )
    .expect("manifest should be updated");
}

fn sha256_hex(bytes: &[u8]) -> String {
    let mut digest = Sha256::new();
    digest.update(bytes);
    hex::encode(digest.finalize())
}

fn unique_test_root(name: &str) -> PathBuf {
    let root = std::env::temp_dir().join(format!(
        "cc-notice-mascot-package-{name}-{}",
        std::process::id()
    ));
    let _ = fs::remove_dir_all(&root);
    fs::create_dir_all(&root).expect("test root should be created");
    root
}
