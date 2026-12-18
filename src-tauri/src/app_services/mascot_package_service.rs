use std::collections::HashSet;
use std::fs;
use std::io::Read;
use std::path::{Component, Path, PathBuf};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::core::mascot_plugin::MascotPluginPermission;

const PACKAGE_MANIFEST_FILE: &str = "package.manifest.json";
const PACKAGE_SCHEMA_VERSION: &str = "mascot-package/v1";
const MAX_PACKAGE_DIRS: usize = 64;
const MAX_MANIFEST_BYTES: u64 = 256 * 1024;
const MAX_PACKAGE_FILES: usize = 256;
const MAX_PACKAGE_FILE_BYTES: u64 = 20 * 1024 * 1024;
const MAX_PACKAGE_BYTES: u64 = 80 * 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MascotPackageKind {
    Plugin,
    Runtime,
    Asset,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum MascotPackageSource {
    Bundled,
    Local,
    Remote,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPackageDependency {
    pub kind: MascotPackageKind,
    pub id: String,
    pub version: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPackageRecord {
    pub kind: MascotPackageKind,
    pub id: String,
    pub version: String,
    pub license: String,
    pub source: MascotPackageSource,
    pub sha256: String,
    pub install_path: String,
    pub entry: String,
    pub renderer: Option<String>,
    pub permissions: Vec<MascotPluginPermission>,
    pub authorization_reference: Option<String>,
    pub user_consent_confirmed: bool,
    pub architectures: Vec<String>,
    pub dependencies: Vec<MascotPackageDependency>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPackageScanResult {
    pub root_dir: String,
    pub packages: Vec<MascotPackageRecord>,
    pub diagnostics: Vec<MascotPackageDiagnostic>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPackageDiagnostic {
    pub package_id: Option<String>,
    pub path: String,
    pub code: MascotPackageDiagnosticCode,
    pub message: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum MascotPackageDiagnosticCode {
    ManifestReadFailed,
    ManifestInvalidJson,
    ManifestTooLarge,
    UnsupportedSchemaVersion,
    InvalidPackageId,
    InvalidPackagePath,
    PackagePathEscape,
    PackageLicenseRequired,
    PackageRendererIncompatible,
    TooManyPackages,
    TooManyPackageFiles,
    PackageFileTooLarge,
    PackageTooLarge,
    MissingPackageFile,
    UndeclaredPackageFile,
    PackageFileHashMismatch,
    PackageFileSizeMismatch,
    PackageContentHashMismatch,
    DuplicatePackageId,
    MissingPackageDependency,
    RuntimeAuthorizationRequired,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct MascotPackageManifest {
    schema_version: String,
    kind: MascotPackageKind,
    id: String,
    version: String,
    license: String,
    source: MascotPackageSource,
    content_sha256: String,
    entry: String,
    #[serde(default)]
    renderer: Option<String>,
    #[serde(default)]
    permissions: Vec<MascotPluginPermission>,
    #[serde(default)]
    authorization_reference: Option<String>,
    #[serde(default)]
    user_consent_confirmed: bool,
    #[serde(default)]
    architectures: Vec<String>,
    files: Vec<MascotPackageFile>,
    #[serde(default)]
    dependencies: Vec<MascotPackageDependency>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct MascotPackageFile {
    path: String,
    sha256: String,
    size_bytes: u64,
}

pub fn scan_mascot_packages_from_root(
    root_dir: PathBuf,
) -> Result<MascotPackageScanResult, String> {
    if !root_dir.exists() {
        fs::create_dir_all(&root_dir).map_err(|error| error.to_string())?;
    }

    let mut directories = fs::read_dir(&root_dir)
        .map_err(|error| error.to_string())?
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.is_dir())
        .collect::<Vec<_>>();
    directories.sort();

    let mut packages = Vec::new();
    let mut diagnostics = Vec::new();
    if directories.len() > MAX_PACKAGE_DIRS {
        diagnostics.push(diagnostic(
            &root_dir,
            None,
            MascotPackageDiagnosticCode::TooManyPackages,
            "too many mascot packages",
        ));
        directories.truncate(MAX_PACKAGE_DIRS);
    }

    let mut package_ids = HashSet::new();
    let mut duplicate_ids = HashSet::new();
    for package_dir in directories {
        match load_package(&package_dir) {
            Ok(package) => {
                let key = (package.kind, package.id.clone());
                if !package_ids.insert(key.clone()) {
                    duplicate_ids.insert(key);
                    diagnostics.push(diagnostic(
                        &package_dir,
                        Some(&package.id),
                        MascotPackageDiagnosticCode::DuplicatePackageId,
                        "duplicate mascot package id for package kind",
                    ));
                } else {
                    packages.push(package);
                }
            }
            Err(error) => diagnostics.push(error),
        }
    }

    packages.retain(|package| !duplicate_ids.contains(&(package.kind, package.id.clone())));
    remove_packages_with_missing_dependencies(&mut packages, &mut diagnostics);
    packages.sort_by(|left, right| {
        package_kind_order(left.kind)
            .cmp(&package_kind_order(right.kind))
            .then(left.id.cmp(&right.id))
    });
    diagnostics.sort_by(|left, right| {
        left.path
            .cmp(&right.path)
            .then(left.code_name().cmp(&right.code_name()))
    });

    Ok(MascotPackageScanResult {
        root_dir: root_dir.to_string_lossy().to_string(),
        packages,
        diagnostics,
    })
}

pub fn scan_mascot_package_from_dir(
    package_dir: &Path,
) -> Result<MascotPackageRecord, MascotPackageDiagnostic> {
    load_package(package_dir)
}

fn load_package(package_dir: &Path) -> Result<MascotPackageRecord, MascotPackageDiagnostic> {
    let manifest_path = package_dir.join(PACKAGE_MANIFEST_FILE);
    let manifest_metadata = fs::symlink_metadata(&manifest_path).map_err(|error| {
        diagnostic(
            package_dir,
            None,
            MascotPackageDiagnosticCode::ManifestReadFailed,
            format!("failed to read package manifest metadata: {error}"),
        )
    })?;
    if manifest_metadata.file_type().is_symlink() {
        return Err(diagnostic(
            package_dir,
            None,
            MascotPackageDiagnosticCode::PackagePathEscape,
            "package manifest cannot be a symlink",
        ));
    }
    if manifest_metadata.len() > MAX_MANIFEST_BYTES {
        return Err(diagnostic(
            package_dir,
            None,
            MascotPackageDiagnosticCode::ManifestTooLarge,
            "package manifest is larger than 256KB",
        ));
    }

    let content = fs::read(&manifest_path).map_err(|error| {
        diagnostic(
            package_dir,
            None,
            MascotPackageDiagnosticCode::ManifestReadFailed,
            format!("failed to read package manifest: {error}"),
        )
    })?;
    let manifest: MascotPackageManifest = serde_json::from_slice(&content).map_err(|error| {
        diagnostic(
            package_dir,
            None,
            MascotPackageDiagnosticCode::ManifestInvalidJson,
            format!("invalid package manifest json: {error}"),
        )
    })?;

    validate_manifest_metadata(package_dir, &manifest)?;
    validate_declared_files(package_dir, &manifest)?;

    Ok(MascotPackageRecord {
        kind: manifest.kind,
        id: manifest.id,
        version: manifest.version,
        license: manifest.license,
        source: manifest.source,
        sha256: manifest.content_sha256,
        install_path: package_dir.to_string_lossy().to_string(),
        entry: manifest.entry,
        renderer: manifest.renderer,
        permissions: manifest.permissions,
        authorization_reference: manifest.authorization_reference,
        user_consent_confirmed: manifest.user_consent_confirmed,
        architectures: manifest.architectures,
        dependencies: manifest.dependencies,
    })
}

fn validate_manifest_metadata(
    package_dir: &Path,
    manifest: &MascotPackageManifest,
) -> Result<(), MascotPackageDiagnostic> {
    if manifest.schema_version != PACKAGE_SCHEMA_VERSION {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::UnsupportedSchemaVersion,
            "unsupported mascot package schema version",
        ));
    }
    if !valid_id(&manifest.id) {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::InvalidPackageId,
            "invalid mascot package id",
        ));
    }
    if manifest.license.trim().is_empty() {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::PackageLicenseRequired,
            "mascot package license is required",
        ));
    }
    if !safe_relative_path(&manifest.entry) {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::InvalidPackagePath,
            "package entry must be a relative path inside the package",
        ));
    }
    if manifest.kind == MascotPackageKind::Runtime
        && (manifest
            .authorization_reference
            .as_deref()
            .is_none_or(|reference| reference.trim().is_empty())
            || !manifest.user_consent_confirmed
            || manifest.architectures.is_empty())
    {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::RuntimeAuthorizationRequired,
            "runtime package requires authorization reference, supported architectures, and user consent",
        ));
    }
    if !renderer_matches_kind(manifest.kind, manifest.renderer.as_deref()) {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::PackageRendererIncompatible,
            "renderer metadata is incompatible with package kind",
        ));
    }
    if manifest.files.len() > MAX_PACKAGE_FILES {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::TooManyPackageFiles,
            "mascot package has too many declared files",
        ));
    }
    let declared_bytes = manifest
        .files
        .iter()
        .map(|file| file.size_bytes)
        .sum::<u64>();
    if declared_bytes > MAX_PACKAGE_BYTES {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::PackageTooLarge,
            "mascot package is larger than 80MB",
        ));
    }
    if manifest
        .files
        .iter()
        .any(|file| file.size_bytes > MAX_PACKAGE_FILE_BYTES)
    {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::PackageFileTooLarge,
            "mascot package file is larger than 20MB",
        ));
    }
    if !manifest
        .files
        .iter()
        .any(|file| file.path == manifest.entry)
    {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::MissingPackageFile,
            "package entry is not declared in files",
        ));
    }
    Ok(())
}

fn validate_declared_files(
    package_dir: &Path,
    manifest: &MascotPackageManifest,
) -> Result<(), MascotPackageDiagnostic> {
    let canonical_package_dir = fs::canonicalize(package_dir).map_err(|error| {
        diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::PackagePathEscape,
            format!("failed to resolve package directory: {error}"),
        )
    })?;
    let mut declared_paths = HashSet::new();
    let mut content_digest = Sha256::new();

    for file in &manifest.files {
        if !safe_relative_path(&file.path) || !declared_paths.insert(file.path.clone()) {
            return Err(diagnostic(
                package_dir,
                Some(&manifest.id),
                MascotPackageDiagnosticCode::InvalidPackagePath,
                format!("invalid or duplicate package file path: {}", file.path),
            ));
        }
        let path = package_dir.join(&file.path);
        if !path.is_file() {
            return Err(diagnostic(
                package_dir,
                Some(&manifest.id),
                MascotPackageDiagnosticCode::MissingPackageFile,
                format!("declared package file is missing: {}", file.path),
            ));
        }
        let canonical_path = fs::canonicalize(&path).map_err(|error| {
            diagnostic(
                package_dir,
                Some(&manifest.id),
                MascotPackageDiagnosticCode::PackagePathEscape,
                format!("failed to resolve package file {}: {error}", file.path),
            )
        })?;
        if !canonical_path.starts_with(&canonical_package_dir) {
            return Err(diagnostic(
                package_dir,
                Some(&manifest.id),
                MascotPackageDiagnosticCode::PackagePathEscape,
                format!("package file escapes package directory: {}", file.path),
            ));
        }
        let metadata = fs::metadata(&canonical_path).map_err(|error| {
            diagnostic(
                package_dir,
                Some(&manifest.id),
                MascotPackageDiagnosticCode::MissingPackageFile,
                format!(
                    "failed to read package file metadata {}: {error}",
                    file.path
                ),
            )
        })?;
        if metadata.len() != file.size_bytes {
            return Err(diagnostic(
                package_dir,
                Some(&manifest.id),
                MascotPackageDiagnosticCode::PackageFileSizeMismatch,
                format!("package file size does not match manifest: {}", file.path),
            ));
        }
        let actual_hash = sha256_file(&canonical_path).map_err(|error| {
            diagnostic(
                package_dir,
                Some(&manifest.id),
                MascotPackageDiagnosticCode::PackageFileHashMismatch,
                format!("failed to hash package file {}: {error}", file.path),
            )
        })?;
        if actual_hash != file.sha256.to_ascii_lowercase() {
            return Err(diagnostic(
                package_dir,
                Some(&manifest.id),
                MascotPackageDiagnosticCode::PackageFileHashMismatch,
                format!("package file hash does not match manifest: {}", file.path),
            ));
        }
        content_digest.update(actual_hash.as_bytes());
    }

    for actual_path in collect_package_files(package_dir).map_err(|error| {
        diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::InvalidPackagePath,
            error,
        )
    })? {
        if actual_path != PACKAGE_MANIFEST_FILE && !declared_paths.contains(&actual_path) {
            return Err(diagnostic(
                package_dir,
                Some(&manifest.id),
                MascotPackageDiagnosticCode::UndeclaredPackageFile,
                format!("package contains undeclared file: {actual_path}"),
            ));
        }
    }

    let content_hash = hex::encode(content_digest.finalize());
    if content_hash != manifest.content_sha256.to_ascii_lowercase() {
        return Err(diagnostic(
            package_dir,
            Some(&manifest.id),
            MascotPackageDiagnosticCode::PackageContentHashMismatch,
            "package content hash does not match manifest",
        ));
    }
    Ok(())
}

fn collect_package_files(package_dir: &Path) -> Result<Vec<String>, String> {
    fn visit(base: &Path, current: &Path, files: &mut Vec<String>) -> Result<(), String> {
        for entry in fs::read_dir(current).map_err(|error| error.to_string())? {
            let entry = entry.map_err(|error| error.to_string())?;
            let path = entry.path();
            let metadata = fs::symlink_metadata(&path).map_err(|error| error.to_string())?;
            if metadata.is_dir() {
                visit(base, &path, files)?;
            } else {
                let relative = path
                    .strip_prefix(base)
                    .map_err(|error| error.to_string())?
                    .to_string_lossy()
                    .replace('\\', "/");
                files.push(relative);
            }
        }
        Ok(())
    }

    let mut files = Vec::new();
    visit(package_dir, package_dir, &mut files)?;
    files.sort();
    Ok(files)
}

fn remove_packages_with_missing_dependencies(
    packages: &mut Vec<MascotPackageRecord>,
    diagnostics: &mut Vec<MascotPackageDiagnostic>,
) {
    loop {
        let available = packages
            .iter()
            .map(|package| (package.kind, package.id.as_str(), package.version.as_str()))
            .collect::<HashSet<_>>();
        let mut missing = packages
            .iter()
            .enumerate()
            .filter_map(|(index, package)| {
                package
                    .dependencies
                    .iter()
                    .find(|dependency| {
                        !available.contains(&(
                            dependency.kind,
                            dependency.id.as_str(),
                            dependency.version.as_str(),
                        ))
                    })
                    .map(|dependency| (index, dependency.clone()))
            })
            .collect::<Vec<_>>();
        if missing.is_empty() {
            return;
        }
        missing.sort_by(|left, right| right.0.cmp(&left.0));
        for (index, dependency) in missing {
            let package = packages.remove(index);
            diagnostics.push(diagnostic(
                Path::new(&package.install_path),
                Some(&package.id),
                MascotPackageDiagnosticCode::MissingPackageDependency,
                format!(
                    "missing {:?} dependency {}@{}",
                    dependency.kind, dependency.id, dependency.version
                ),
            ));
        }
    }
}

fn renderer_matches_kind(kind: MascotPackageKind, renderer: Option<&str>) -> bool {
    match kind {
        MascotPackageKind::Asset => renderer.is_some_and(|value| {
            matches!(value, "gif" | "lottie" | "rive" | "static-image")
        }),
        MascotPackageKind::Plugin | MascotPackageKind::Runtime => renderer.is_none(),
    }
}

fn valid_id(value: &str) -> bool {
    !value.is_empty()
        && value.bytes().all(|byte| {
            byte.is_ascii_lowercase() || byte.is_ascii_digit() || b".-_".contains(&byte)
        })
        && value
            .bytes()
            .next()
            .is_some_and(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit())
}

fn safe_relative_path(value: &str) -> bool {
    let path = Path::new(value);
    !value.is_empty()
        && !path.is_absolute()
        && path
            .components()
            .all(|component| matches!(component, Component::Normal(_)))
}

fn sha256_file(path: &Path) -> Result<String, String> {
    let mut file = fs::File::open(path).map_err(|error| error.to_string())?;
    let mut digest = Sha256::new();
    let mut buffer = [0_u8; 16 * 1024];
    loop {
        let read = file.read(&mut buffer).map_err(|error| error.to_string())?;
        if read == 0 {
            break;
        }
        digest.update(&buffer[..read]);
    }
    Ok(hex::encode(digest.finalize()))
}

fn package_kind_order(kind: MascotPackageKind) -> u8 {
    match kind {
        MascotPackageKind::Plugin => 0,
        MascotPackageKind::Runtime => 1,
        MascotPackageKind::Asset => 2,
    }
}

fn diagnostic(
    path: &Path,
    package_id: Option<&str>,
    code: MascotPackageDiagnosticCode,
    message: impl Into<String>,
) -> MascotPackageDiagnostic {
    MascotPackageDiagnostic {
        package_id: package_id.map(str::to_string),
        path: path.to_string_lossy().to_string(),
        code,
        message: message.into(),
    }
}

impl MascotPackageDiagnostic {
    fn code_name(&self) -> String {
        format!("{:?}", self.code)
    }
}
