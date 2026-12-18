use serde::Deserialize;

use crate::app_services::mascot_event_service::{MascotTarget, MascotTargetSnapshot};
use crate::AppState;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotTargetRequest {
    pub target: MascotTarget,
}

#[tauri::command]
pub fn connect_mascot_target(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, AppState>,
    request: MascotTargetRequest,
) -> Result<MascotTargetSnapshot, String> {
    let mut service = state
        .mascot_event_service
        .lock()
        .map_err(|error| error.to_string())?;
    let now = crate::infrastructure::time_utils::current_local_rfc3339_timestamp();
    service.advance(&now);
    service.connect_window(request.target, window.label());
    let snapshot = service.snapshot_at(request.target, &now);
    tracing::info!(
        target = ?request.target,
        phase = ?snapshot.phase,
        event_id = snapshot.intent.as_ref().map(|intent| intent.event_id.as_str()),
        "mascot target connected"
    );
    Ok(snapshot)
}

#[tauri::command]
pub fn disconnect_mascot_target(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, AppState>,
    request: MascotTargetRequest,
) -> Result<MascotTargetSnapshot, String> {
    let mut service = state
        .mascot_event_service
        .lock()
        .map_err(|error| error.to_string())?;
    service.disconnect_window(request.target, window.label());
    Ok(service.snapshot_at(
        request.target,
        &crate::infrastructure::time_utils::current_local_rfc3339_timestamp(),
    ))
}

#[tauri::command]
pub fn mascot_target_snapshot(
    state: tauri::State<'_, AppState>,
    request: MascotTargetRequest,
) -> Result<MascotTargetSnapshot, String> {
    let mut service = state
        .mascot_event_service
        .lock()
        .map_err(|error| error.to_string())?;
    let now = crate::infrastructure::time_utils::current_local_rfc3339_timestamp();
    service.advance(&now);
    Ok(service.snapshot_at(request.target, &now))
}
