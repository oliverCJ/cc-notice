use std::path::PathBuf;

use serde::Deserialize;

use crate::app_services::mascot_plugin_service::{
    InstalledMascotPackage, MascotPluginDiagnostic, MascotPluginServiceError,
};
use crate::core::mascot_plugin::MascotPluginPermission;
use crate::AppState;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallLocalMascotPluginRequest {
    pub path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPluginRequest {
    pub plugin_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GrantMascotPluginPermissionsRequest {
    pub plugin_id: String,
    pub permissions: Vec<MascotPluginPermission>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SelectMascotAssetRequest {
    pub asset_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPluginSettingRequest {
    pub plugin_id: String,
    pub key: String,
    #[serde(default)]
    pub value: serde_json::Value,
}

#[tauri::command]
pub fn mascot_plugins(
    state: tauri::State<'_, AppState>,
) -> Result<Vec<InstalledMascotPackage>, MascotPluginServiceError> {
    let service = state.mascot_plugin_service.lock().map_err(lock_error)?;
    Ok(service.list())
}

#[tauri::command]
pub fn mascot_plugin_diagnostics(
    state: tauri::State<'_, AppState>,
) -> Result<Vec<MascotPluginDiagnostic>, MascotPluginServiceError> {
    let service = state.mascot_plugin_service.lock().map_err(lock_error)?;
    Ok(service.diagnostics())
}

#[tauri::command]
pub fn install_local_mascot_plugin(
    state: tauri::State<'_, AppState>,
    request: InstallLocalMascotPluginRequest,
) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
    state
        .mascot_plugin_service
        .lock()
        .map_err(lock_error)?
        .install_local(&PathBuf::from(request.path))
}

#[tauri::command]
pub fn accept_mascot_plugin_license(
    state: tauri::State<'_, AppState>,
    request: MascotPluginRequest,
) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
    state
        .mascot_plugin_service
        .lock()
        .map_err(lock_error)?
        .accept_license(&request.plugin_id)
}

#[tauri::command]
pub fn grant_mascot_plugin_permissions(
    state: tauri::State<'_, AppState>,
    request: GrantMascotPluginPermissionsRequest,
) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
    state
        .mascot_plugin_service
        .lock()
        .map_err(lock_error)?
        .grant_permissions(&request.plugin_id, &request.permissions)
}

#[tauri::command]
pub fn enable_mascot_plugin(
    state: tauri::State<'_, AppState>,
    request: MascotPluginRequest,
) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
    state
        .mascot_plugin_service
        .lock()
        .map_err(lock_error)?
        .enable(&request.plugin_id)
}

#[tauri::command]
pub fn disable_mascot_plugin(
    state: tauri::State<'_, AppState>,
    request: MascotPluginRequest,
) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
    state
        .mascot_plugin_service
        .lock()
        .map_err(lock_error)?
        .disable(&request.plugin_id)
}

#[tauri::command]
pub fn rollback_mascot_plugin(
    state: tauri::State<'_, AppState>,
    request: MascotPluginRequest,
) -> Result<InstalledMascotPackage, MascotPluginServiceError> {
    state
        .mascot_plugin_service
        .lock()
        .map_err(lock_error)?
        .rollback(&request.plugin_id)
}

#[tauri::command]
pub fn select_mascot_asset(
    state: tauri::State<'_, AppState>,
    request: SelectMascotAssetRequest,
) -> Result<String, MascotPluginServiceError> {
    state
        .mascot_plugin_service
        .lock()
        .map_err(lock_error)?
        .select_asset(&request.asset_id)
}

#[tauri::command]
pub fn set_mascot_plugin_setting(
    state: tauri::State<'_, AppState>,
    request: MascotPluginSettingRequest,
) -> Result<(), MascotPluginServiceError> {
    state
        .mascot_plugin_service
        .lock()
        .map_err(lock_error)?
        .set_plugin_setting(&request.plugin_id, &request.key, request.value)
}

#[tauri::command]
pub fn mascot_plugin_setting(
    state: tauri::State<'_, AppState>,
    request: MascotPluginSettingRequest,
) -> Result<Option<serde_json::Value>, MascotPluginServiceError> {
    Ok(state
        .mascot_plugin_service
        .lock()
        .map_err(lock_error)?
        .plugin_setting(&request.plugin_id, &request.key))
}

#[tauri::command]
pub fn uninstall_mascot_plugin(
    state: tauri::State<'_, AppState>,
    request: MascotPluginRequest,
) -> Result<(), MascotPluginServiceError> {
    state
        .mascot_plugin_service
        .lock()
        .map_err(lock_error)?
        .uninstall(&request.plugin_id)
}

fn lock_error(error: impl ToString) -> MascotPluginServiceError {
    MascotPluginServiceError {
        code:
            crate::app_services::mascot_plugin_service::MascotPluginServiceErrorCode::StorageFailed,
        message: error.to_string(),
    }
}
