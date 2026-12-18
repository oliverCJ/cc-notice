use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{
    Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder,
};

use crate::app_services::desktop_surface_service::{
    clamp_surface_bounds, fit_pet, DesktopSurfaceBounds, DesktopSurfaceConfig,
    DesktopSurfaceHitRegion, DesktopSurfaceMonitor, DesktopSurfaceState, DesktopSurfaceVisibility,
};
use crate::app_services::mascot_event_service::{
    DesktopPetTestSessionStatus, MascotTarget, MascotTargetSnapshot,
};
use crate::app_services::mascot_package_service::MascotPackageKind;
use crate::app_services::mascot_plugin_host::{
    MascotHostMessage, MascotHostStartRequest, MascotPluginHostState, MascotPluginHostStatus,
};
use crate::app_services::mascot_plugin_service::InstalledMascotPackage;
use crate::core::mascot_event::MascotPhase;
use crate::core::mascot_plugin::MascotPluginState;
use crate::AppState;

const DESKTOP_PET_WINDOW_LABEL: &str = "desktop-pet";
const DESKTOP_PET_PROTOCOL_TEST_WINDOW_LABEL: &str = "desktop-pet-protocol-test";
const DESKTOP_PET_SURFACE_ID: &str = "desktop-pet";
const DESKTOP_PET_RENDERER_NOT_AVAILABLE: &str = "DESKTOP_PET_RENDERER_NOT_AVAILABLE";
const DESKTOP_PET_WINDOW_SIZE: u32 = 320;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopSurfaceRequest {
    pub surface_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopSurfaceHitTestRequest {
    pub surface_id: String,
    pub region: DesktopSurfaceHitRegion,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BeginMascotPluginHostRequest {
    pub plugin_id: String,
    pub plugin_version: String,
    pub timeout_ms: u64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPluginHostRequest {
    pub plugin_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MascotPluginHostMessageRequest {
    pub plugin_id: String,
    pub message: MascotHostMessage,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetDesktopPetMonitorRequest {
    pub monitor_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopPetStatusRequest {
    pub status_type: String,
    pub payload: serde_json::Value,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartDesktopPetTestSessionRequest {
    pub phase: MascotPhase,
    pub bubble_text: Option<String>,
    pub duration_ms: u64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TriggerDesktopPetTestReactionRequest {
    pub phase: MascotPhase,
    pub duration_ms: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopPetMonitorView {
    pub id: String,
    pub name: String,
    pub primary: bool,
    pub work_area: DesktopSurfaceBounds,
    pub scale_factor_milli: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum DesktopPetRendererMode {
    None,
    CanvasProcedural,
    PluginHost,
    ProtocolTest,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopPetControlSnapshot {
    pub size_percent: u32,
    pub show_on_startup: bool,
    pub surface: Option<DesktopSurfaceState>,
    pub target: MascotTargetSnapshot,
    pub host: Option<MascotPluginHostStatus>,
    pub renderer_mode: DesktopPetRendererMode,
    pub renderer_unavailable_reason: Option<String>,
    pub protocol_test_available: bool,
    pub test_session: DesktopPetTestSessionStatus,
}

#[tauri::command]
pub fn start_desktop_pet_test_session(
    state: tauri::State<'_, AppState>,
    request: StartDesktopPetTestSessionRequest,
) -> Result<DesktopPetTestSessionStatus, String> {
    validate_test_duration(request.duration_ms)?;
    let bubble_text = request
        .bubble_text
        .map(|text| {
            text.trim()
                .chars()
                .take(crate::core::mascot_event::PET_BUBBLE_LIMIT)
                .collect::<String>()
        })
        .filter(|text| !text.is_empty());
    let now = crate::infrastructure::time_utils::current_local_rfc3339_timestamp();
    let mut service = state
        .mascot_event_service
        .lock()
        .map_err(|error| error.to_string())?;
    let intent = service.start_test_session(request.phase, bubble_text, request.duration_ms, &now);
    let status = service.test_session_status(&now);
    tracing::info!(
        event_id = intent.event_id,
        phase = ?status.phase,
        duration_ms = request.duration_ms,
        "desktop pet test session started"
    );
    Ok(status)
}

#[tauri::command]
pub fn trigger_desktop_pet_test_reaction(
    state: tauri::State<'_, AppState>,
    request: TriggerDesktopPetTestReactionRequest,
) -> Result<DesktopPetTestSessionStatus, String> {
    validate_test_duration(request.duration_ms)?;
    let now = crate::infrastructure::time_utils::current_local_rfc3339_timestamp();
    let mut service = state
        .mascot_event_service
        .lock()
        .map_err(|error| error.to_string())?;
    if matches!(
        service.test_session_status(&now).mode,
        crate::app_services::mascot_event_service::DesktopPetTestMode::Live
    ) {
        return Err("desktop pet test reaction requires an active test session".to_string());
    }
    service.trigger_test_reaction(request.phase, request.duration_ms, &now);
    Ok(service.test_session_status(&now))
}

#[tauri::command]
pub fn stop_desktop_pet_test_session(
    state: tauri::State<'_, AppState>,
) -> Result<DesktopPetTestSessionStatus, String> {
    let now = crate::infrastructure::time_utils::current_local_rfc3339_timestamp();
    let mut service = state
        .mascot_event_service
        .lock()
        .map_err(|error| error.to_string())?;
    service.stop_test_session(&now);
    Ok(service.test_session_status(&now))
}

#[tauri::command]
pub fn desktop_pet_control_snapshot(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<DesktopPetControlSnapshot, String> {
    let now = crate::infrastructure::time_utils::current_local_rfc3339_timestamp();
    let (target, test_session) = {
        let mut event_service = state
            .mascot_event_service
            .lock()
            .map_err(|error| error.to_string())?;
        event_service.advance(&now);
        (
            event_service.snapshot_at(MascotTarget::DesktopPet, &now),
            event_service.test_session_status(&now),
        )
    };
    let surface = state
        .desktop_surface_service
        .lock()
        .map_err(|error| error.to_string())?
        .state(DESKTOP_PET_SURFACE_ID);
    let active_plugin = state
        .mascot_plugin_service
        .lock()
        .map_err(|error| error.to_string())?
        .list()
        .into_iter()
        .find(|package| {
            package.kind == MascotPackageKind::Plugin
                && matches!(
                    package.state,
                    MascotPluginState::Enabled
                        | MascotPluginState::Running
                        | MascotPluginState::Degraded
                        | MascotPluginState::Failed
                )
        });
    let host = active_plugin.as_ref().and_then(|plugin| {
        state
            .mascot_plugin_hosts
            .lock()
            .ok()
            .and_then(|hosts| hosts.status(&plugin.id))
    });
    let protocol_test_running = app
        .get_webview_window(DESKTOP_PET_PROTOCOL_TEST_WINDOW_LABEL)
        .is_some();
    let (renderer_mode, renderer_unavailable_reason) =
        renderer_status(active_plugin.as_ref(), host.as_ref(), protocol_test_running);
    Ok(DesktopPetControlSnapshot {
        size_percent: pet_size(),
        show_on_startup: crate::app_services::desktop_pet_startup::enabled(),
        surface,
        target,
        host,
        renderer_mode,
        renderer_unavailable_reason,
        protocol_test_available: cfg!(debug_assertions),
        test_session,
    })
}

fn pet_size() -> u32 {
    crate::infrastructure::app_paths::app_home_dir()
        .ok()
        .and_then(|p| std::fs::read_to_string(p.join("desktop-pet-size.json")).ok())
        .and_then(|s| s.trim().parse::<u32>().ok())
        .unwrap_or(100)
        .clamp(60, 160)
}

#[tauri::command]
pub async fn set_desktop_pet_size(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    percent: u32,
) -> Result<(), String> {
    let percent = percent.clamp(60, 160);
    let path = crate::infrastructure::app_paths::app_home_dir()?.join("desktop-pet-size.json");
    crate::infrastructure::file_config::write_string_atomic(&path, &percent.to_string())?;
    fit_open_pet(&app, &state, Some(percent))
}

#[tauri::command]
pub async fn preview_desktop_pet_size(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    percent: u32,
) -> Result<(), String> {
    fit_open_pet(&app, &state, Some(percent))
}

fn fit_open_pet(
    app: &tauri::AppHandle,
    state: &AppState,
    percent: Option<u32>,
) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(DESKTOP_PET_WINDOW_LABEL) {
        let monitor = window
            .current_monitor()
            .map_err(|e| e.to_string())?
            .or(app.primary_monitor().map_err(|e| e.to_string())?)
            .ok_or("display unavailable")?;
        let pos = window.outer_position().map_err(|e| e.to_string())?;
        let size = window.inner_size().map_err(|e| e.to_string())?;
        let area = monitor_view(&monitor, None).work_area;
        let current = DesktopSurfaceBounds {
            x: pos.x,
            y: pos.y,
            width: size.width,
            height: size.height,
        };
        // 移动停止只校正越界，不能再次套用保存的百分比。
        let bounds = match percent {
            Some(value) => fit_pet(current, area, value),
            None if current.width > area.width || current.height > area.height => {
                fit_pet(current, area, pet_size())
            }
            None => clamp_surface_bounds(current, area),
        };
        if percent.is_none() {
            let id = monitor_key(&monitor);
            let mut service = state
                .desktop_surface_service
                .lock()
                .map_err(|e| e.to_string())?;
            if let Some(saved) = service.state(DESKTOP_PET_SURFACE_ID) {
                if saved.selected_monitor_id.as_ref() != Some(&id) {
                    service.select_monitor(DESKTOP_PET_SURFACE_ID, &id)?;
                }
                if saved.bounds != bounds {
                    service.update_bounds(DESKTOP_PET_SURFACE_ID, bounds)?;
                }
            }
        }
        if bounds == current {
            return Ok(());
        }
        if bounds.width != current.width || bounds.height != current.height {
            window
                .set_size(PhysicalSize::new(bounds.width, bounds.height))
                .map_err(|e| e.to_string())?;
        }
        if bounds.x != current.x || bounds.y != current.y {
            window
                .set_position(PhysicalPosition::new(bounds.x, bounds.y))
                .map_err(|e| e.to_string())?;
        }
        update_eye_origin(&app, &state);
    }
    Ok(())
}

#[tauri::command]
pub fn set_desktop_pet_startup(enabled: bool) -> Result<(), String> {
    crate::app_services::desktop_pet_startup::save(enabled)
}

#[tauri::command]
pub fn desktop_pet_monitors(app: tauri::AppHandle) -> Result<Vec<DesktopPetMonitorView>, String> {
    let primary = app.primary_monitor().map_err(|error| error.to_string())?;
    let primary_key = primary.as_ref().map(monitor_key);
    let mut monitors = app
        .available_monitors()
        .map_err(|error| error.to_string())?
        .iter()
        .map(|monitor| monitor_view(monitor, primary_key.as_deref()))
        .collect::<Vec<_>>();
    monitors.sort_by(|left, right| {
        right
            .primary
            .cmp(&left.primary)
            .then(left.name.cmp(&right.name))
    });
    Ok(monitors)
}

fn update_eye_origin(app: &tauri::AppHandle, state: &AppState) {
    let Some(window) = app.get_webview_window(DESKTOP_PET_WINDOW_LABEL) else {
        return;
    };
    let (Ok(pos), Ok(size), Ok(scale)) = (
        window.outer_position(),
        window.inner_size(),
        window.scale_factor(),
    ) else {
        return;
    };
    // Windows 使用虚拟桌面物理像素，Quartz 则需要转换成逻辑坐标。
    let scale = if cfg!(windows) { 1.0 } else { scale };
    let origin = (
        (pos.x as f64 + size.width as f64 * 0.48) / scale,
        (pos.y as f64 + size.height as f64 * 0.45) / scale,
    );
    if let Ok(mut input) = state.desktop_pet_input_service.lock() {
        input.set_eye_origin(origin);
    }
}

fn set_pet_input_visible(state: &AppState, visible: bool) {
    if let Ok(mut service) = state.desktop_pet_input_service.lock() {
        if service.set_pet_visible(visible).is_err() {
            tracing::warn!(visible, "desktop pet input transition failed");
        }
    }
}

#[tauri::command]
pub async fn open_desktop_pet_window(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    // WebView2 创建窗口时需要事件线程继续处理消息。
    show_desktop_pet_window(app, state)
}

pub(crate) fn show_desktop_pet_window(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    let route = if renderer_host_running(&state)? {
        "/desktop-pet?renderer=plugin-host"
    } else if !renderer_plugin_installed(&state)? {
        "/desktop-pet?renderer=canvas-procedural"
    } else {
        return Err(DESKTOP_PET_RENDERER_NOT_AVAILABLE.to_string());
    };
    open_desktop_pet_webview(&app, &state, DESKTOP_PET_WINDOW_LABEL, route)?;
    if route.ends_with("canvas-procedural")
        && app
            .get_webview_window(DESKTOP_PET_WINDOW_LABEL)
            .is_some_and(|w| w.is_visible().unwrap_or(false))
    {
        update_eye_origin(&app, &state);
        set_pet_input_visible(&state, true);
    }
    Ok(())
}

#[tauri::command]
pub async fn open_desktop_pet_protocol_test_window(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    if !cfg!(debug_assertions) {
        return Err("DESKTOP_PET_PROTOCOL_TEST_NOT_AVAILABLE".to_string());
    }
    open_desktop_pet_webview(
        &app,
        &state,
        DESKTOP_PET_PROTOCOL_TEST_WINDOW_LABEL,
        "/desktop-pet?renderer=protocol-test",
    )
}

#[tauri::command]
pub fn hide_desktop_pet(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    set_pet_input_visible(&state, false);
    for label in [
        DESKTOP_PET_WINDOW_LABEL,
        DESKTOP_PET_PROTOCOL_TEST_WINDOW_LABEL,
    ] {
        if let Some(window) = app.get_webview_window(label) {
            window.hide().map_err(|error| error.to_string())?;
            let _ = window.emit_to(label, "cc-notice://pet-visible", false);
        }
    }
    let mut service = state
        .desktop_surface_service
        .lock()
        .map_err(|error| error.to_string())?;
    if service.state(DESKTOP_PET_SURFACE_ID).is_some() {
        service.hide(DESKTOP_PET_SURFACE_ID, true)?;
    }
    Ok(())
}

#[tauri::command]
pub fn reset_desktop_pet_position(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    ensure_desktop_pet_surface(&app, &state)?;
    let bounds = default_desktop_pet_bounds(&app);
    state
        .desktop_surface_service
        .lock()
        .map_err(|error| error.to_string())?
        .update_bounds(DESKTOP_PET_SURFACE_ID, bounds)?;
    for label in [
        DESKTOP_PET_WINDOW_LABEL,
        DESKTOP_PET_PROTOCOL_TEST_WINDOW_LABEL,
    ] {
        if let Some(window) = app.get_webview_window(label) {
            apply_desktop_pet_window_state(&window, bounds)?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn open_desktop_pet_settings(app: tauri::AppHandle) -> Result<(), String> {
    let main = app
        .get_webview_window("main")
        .ok_or_else(|| "main window not found".to_string())?;
    main.show().map_err(|error| error.to_string())?;
    main.set_focus().map_err(|error| error.to_string())?;
    app.emit("cc-notice://navigate", "settings:desktop-pet")
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn set_desktop_pet_monitor(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    request: SetDesktopPetMonitorRequest,
) -> Result<(), String> {
    let monitor = app
        .available_monitors()
        .map_err(|error| error.to_string())?
        .into_iter()
        .find(|monitor| monitor_key(monitor) == request.monitor_id)
        .ok_or_else(|| "desktop pet monitor not found".to_string())?;
    let bounds = desktop_pet_bounds_for_monitor(&monitor);
    {
        let mut service = state
            .desktop_surface_service
            .lock()
            .map_err(|error| error.to_string())?;
        service.select_monitor(DESKTOP_PET_SURFACE_ID, &request.monitor_id)?;
        service.update_bounds(DESKTOP_PET_SURFACE_ID, bounds)?;
    }
    for label in [
        DESKTOP_PET_WINDOW_LABEL,
        DESKTOP_PET_PROTOCOL_TEST_WINDOW_LABEL,
    ] {
        if let Some(window) = app.get_webview_window(label) {
            apply_desktop_pet_window_state(&window, bounds)?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn report_desktop_pet_status(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    request: DesktopPetStatusRequest,
) -> Result<(), String> {
    match request.status_type.as_str() {
        "hit-test" => {
            let region: DesktopSurfaceHitRegion = serde_json::from_value(request.payload)
                .map_err(|error| format!("invalid desktop pet hit-test payload: {error}"))?;
            // WebView 离开后无法通过自身事件解除整窗穿透，保留原生鼠标命中。
            state
                .desktop_surface_service
                .lock()
                .map_err(|error| error.to_string())?
                .update_hit_region(DESKTOP_PET_SURFACE_ID, region)?;
        }
        "bounds-settled" => {
            fit_open_pet(&app, &state, None)?;
        }
        "bounds-changed" => {
            // 拖动中只更新注视原点，稳定后再保存最终位置。
            update_eye_origin(&app, &state);
        }
        "ready" => {
            let renderer = request
                .payload
                .get("renderer")
                .and_then(serde_json::Value::as_str)
                .unwrap_or_default();
            let label = if renderer == "protocol-test" {
                DESKTOP_PET_PROTOCOL_TEST_WINDOW_LABEL
            } else {
                DESKTOP_PET_WINDOW_LABEL
            };
            let surface = state
                .desktop_surface_service
                .lock()
                .map_err(|error| error.to_string())?
                .state(DESKTOP_PET_SURFACE_ID)
                .ok_or_else(|| "desktop pet surface is not registered".to_string())?;
            if surface.visibility != DesktopSurfaceVisibility::Visible {
                return Ok(());
            }
            let Some(window) = app.get_webview_window(label) else {
                return Ok(());
            };
            apply_desktop_pet_window_state(&window, surface.bounds)?;
            window.show().map_err(|error| error.to_string())?;
            if renderer == "canvas-procedural" {
                update_eye_origin(&app, &state);
                set_pet_input_visible(&state, true);
            }
            tracing::info!(renderer, label, "desktop pet renderer ready; window shown");
        }
        "runtime-diagnostic" | "interaction-state" => {
            tracing::debug!(
                status_type = request.status_type,
                payload = %request.payload,
                "desktop pet status reported"
            );
        }
        _ => return Err("unsupported desktop pet status type".to_string()),
    }
    Ok(())
}

#[tauri::command]
pub fn shutdown_desktop_pet(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    set_pet_input_visible(&state, false);
    for label in [
        DESKTOP_PET_WINDOW_LABEL,
        DESKTOP_PET_PROTOCOL_TEST_WINDOW_LABEL,
    ] {
        if let Some(window) = app.get_webview_window(label) {
            window.destroy().map_err(|error| error.to_string())?;
        }
    }
    let mut service = state
        .desktop_surface_service
        .lock()
        .map_err(|error| error.to_string())?;
    if service.state(DESKTOP_PET_SURFACE_ID).is_some() {
        service.hide(DESKTOP_PET_SURFACE_ID, false)?;
    }
    Ok(())
}

#[tauri::command]
pub fn register_desktop_surface(
    state: tauri::State<'_, AppState>,
    config: DesktopSurfaceConfig,
) -> Result<DesktopSurfaceState, String> {
    Ok(state
        .desktop_surface_service
        .lock()
        .map_err(|error| error.to_string())?
        .register(config))
}

#[tauri::command]
pub fn desktop_surface_state(
    state: tauri::State<'_, AppState>,
    request: DesktopSurfaceRequest,
) -> Result<DesktopSurfaceState, String> {
    state
        .desktop_surface_service
        .lock()
        .map_err(|error| error.to_string())?
        .state(&request.surface_id)
        .ok_or_else(|| "desktop surface not found".to_string())
}

#[tauri::command]
pub fn show_desktop_surface(
    state: tauri::State<'_, AppState>,
    request: DesktopSurfaceRequest,
) -> Result<DesktopSurfaceState, String> {
    state
        .desktop_surface_service
        .lock()
        .map_err(|error| error.to_string())?
        .show(&request.surface_id)
}

#[tauri::command]
pub fn hide_desktop_surface(
    state: tauri::State<'_, AppState>,
    request: DesktopSurfaceRequest,
) -> Result<DesktopSurfaceState, String> {
    state
        .desktop_surface_service
        .lock()
        .map_err(|error| error.to_string())?
        .hide(&request.surface_id, true)
}

#[tauri::command]
pub fn update_desktop_surface_hit_test(
    state: tauri::State<'_, AppState>,
    request: DesktopSurfaceHitTestRequest,
) -> Result<DesktopSurfaceState, String> {
    state
        .desktop_surface_service
        .lock()
        .map_err(|error| error.to_string())?
        .update_hit_region(&request.surface_id, request.region)
}

#[tauri::command]
pub fn begin_mascot_plugin_host(
    state: tauri::State<'_, AppState>,
    request: BeginMascotPluginHostRequest,
) -> Result<MascotHostStartRequest, String> {
    Ok(state
        .mascot_plugin_hosts
        .lock()
        .map_err(|error| error.to_string())?
        .begin_start(
            &request.plugin_id,
            &request.plugin_version,
            current_epoch_ms(),
            request.timeout_ms,
        ))
}

#[tauri::command]
pub fn mascot_plugin_host_status(
    state: tauri::State<'_, AppState>,
    request: MascotPluginHostRequest,
) -> Result<MascotPluginHostStatus, String> {
    state
        .mascot_plugin_hosts
        .lock()
        .map_err(|error| error.to_string())?
        .status(&request.plugin_id)
        .ok_or_else(|| "renderer host has not started for plugin".to_string())
}

#[tauri::command]
pub fn handle_mascot_plugin_host_message(
    state: tauri::State<'_, AppState>,
    request: MascotPluginHostMessageRequest,
) -> Result<MascotPluginHostStatus, String> {
    state
        .mascot_plugin_hosts
        .lock()
        .map_err(|error| error.to_string())?
        .handle_message(&request.plugin_id, request.message, current_epoch_ms())
        .map_err(|error| format!("{}: {}", error.code, error.message))
}

#[tauri::command]
pub fn shutdown_mascot_plugin_host(
    state: tauri::State<'_, AppState>,
    request: MascotPluginHostRequest,
) -> Result<MascotPluginHostStatus, String> {
    state
        .mascot_plugin_hosts
        .lock()
        .map_err(|error| error.to_string())?
        .shutdown(&request.plugin_id)
        .ok_or_else(|| "renderer host has not started for plugin".to_string())
}

fn validate_test_duration(duration_ms: u64) -> Result<(), String> {
    if !(500..=60_000).contains(&duration_ms) {
        return Err("desktop pet test duration must be between 500 and 60000 ms".to_string());
    }
    Ok(())
}

fn renderer_status(
    plugin: Option<&InstalledMascotPackage>,
    host: Option<&MascotPluginHostStatus>,
    protocol_test_running: bool,
) -> (DesktopPetRendererMode, Option<String>) {
    if host.is_some_and(|status| status.state == MascotPluginHostState::Running) {
        return (DesktopPetRendererMode::PluginHost, None);
    }
    if protocol_test_running {
        return (DesktopPetRendererMode::ProtocolTest, None);
    }
    let reason = match (plugin, host) {
        (None, None) => return (DesktopPetRendererMode::CanvasProcedural, None),
        (None, Some(_)) => "renderer-not-installed".to_string(),
        (Some(plugin), Some(status)) => {
            format!("plugin-{:?}-host-{:?}", plugin.state, status.state).to_ascii_lowercase()
        }
        (Some(plugin), None) => {
            format!("plugin-{:?}-host-not-started", plugin.state).to_ascii_lowercase()
        }
    };
    (DesktopPetRendererMode::None, Some(reason))
}

fn monitor_view(monitor: &tauri::Monitor, primary_key: Option<&str>) -> DesktopPetMonitorView {
    let work_area = monitor.work_area();
    let id = monitor_key(monitor);
    DesktopPetMonitorView {
        name: monitor
            .name()
            .filter(|name| !name.trim().is_empty())
            .cloned()
            .unwrap_or_else(|| id.clone()),
        primary: primary_key == Some(id.as_str()),
        id,
        work_area: DesktopSurfaceBounds {
            x: work_area.position.x,
            y: work_area.position.y,
            width: work_area.size.width,
            height: work_area.size.height,
        },
        scale_factor_milli: (monitor.scale_factor() * 1000.0).round().max(1.0) as u32,
    }
}

fn monitor_key(monitor: &tauri::Monitor) -> String {
    if let Some(name) = monitor.name().filter(|name| !name.trim().is_empty()) {
        return name.clone();
    }
    let work_area = monitor.work_area();
    format!(
        "monitor-{}-{}-{}-{}-{}",
        work_area.position.x,
        work_area.position.y,
        work_area.size.width,
        work_area.size.height,
        (monitor.scale_factor() * 1000.0).round() as u32
    )
}

fn renderer_plugin_installed(state: &tauri::State<'_, AppState>) -> Result<bool, String> {
    Ok(state
        .mascot_plugin_service
        .lock()
        .map_err(|error| error.to_string())?
        .list()
        .into_iter()
        .any(|package| package.kind == MascotPackageKind::Plugin))
}

fn renderer_host_running(state: &tauri::State<'_, AppState>) -> Result<bool, String> {
    let plugin_id = state
        .mascot_plugin_service
        .lock()
        .map_err(|error| error.to_string())?
        .list()
        .into_iter()
        .find(|package| {
            package.kind == MascotPackageKind::Plugin
                && matches!(
                    package.state,
                    MascotPluginState::Enabled | MascotPluginState::Running
                )
        })
        .map(|package| package.id);
    let Some(plugin_id) = plugin_id else {
        return Ok(false);
    };
    Ok(state
        .mascot_plugin_hosts
        .lock()
        .map_err(|error| error.to_string())?
        .status(&plugin_id)
        .is_some_and(|status| status.state == MascotPluginHostState::Running))
}

fn open_desktop_pet_webview(
    app: &tauri::AppHandle,
    state: &tauri::State<'_, AppState>,
    label: &str,
    route: &str,
) -> Result<(), String> {
    let surface = ensure_desktop_pet_surface(app, state)?;
    if let Some(window) = app.get_webview_window(label) {
        apply_desktop_pet_window_state(&window, surface.bounds)?;
        window.show().map_err(|error| error.to_string())?;
        let _ = window.emit_to(label, "cc-notice://pet-visible", true);
        return Ok(());
    }
    let window = WebviewWindowBuilder::new(app, label, WebviewUrl::App(route.into()))
        .title("CC Notice Desktop Pet")
        .decorations(false)
        .transparent(true)
        .background_color(tauri::utils::config::Color(0, 0, 0, 0))
        .always_on_top(true)
        .shadow(false)
        .skip_taskbar(true)
        .focused(false)
        .inner_size(surface.bounds.width as f64, surface.bounds.height as f64)
        .visible(false)
        .build()
        .map_err(|error| error.to_string())?;
    apply_desktop_pet_window_state(&window, surface.bounds)?;
    Ok(())
}

fn ensure_desktop_pet_surface(
    app: &tauri::AppHandle,
    state: &tauri::State<'_, AppState>,
) -> Result<DesktopSurfaceState, String> {
    let primary = app.primary_monitor().map_err(|error| error.to_string())?;
    let primary_key = primary.as_ref().map(monitor_key);
    let monitors = app
        .available_monitors()
        .map_err(|error| error.to_string())?
        .iter()
        .map(|monitor| {
            let view = monitor_view(monitor, primary_key.as_deref());
            DesktopSurfaceMonitor {
                id: view.id,
                work_area: view.work_area,
                scale_factor_milli: view.scale_factor_milli,
                primary: view.primary,
            }
        })
        .collect::<Vec<_>>();
    let mut service = state
        .desktop_surface_service
        .lock()
        .map_err(|error| error.to_string())?;
    if service.state(DESKTOP_PET_SURFACE_ID).is_none() {
        service.register(DesktopSurfaceConfig {
            id: DESKTOP_PET_SURFACE_ID.to_string(),
            transparent: true,
            always_on_top: true,
            skip_taskbar: true,
            selected_monitor_id: Some("primary".to_string()),
            bounds: default_desktop_pet_bounds(app),
        });
    }
    if !monitors.is_empty() {
        let current = service.reconcile_monitors(DESKTOP_PET_SURFACE_ID, &monitors)?;
        if let Some(m) = monitors
            .iter()
            .find(|m| Some(&m.id) == current.selected_monitor_id.as_ref())
        {
            let fitted = fit_pet(current.bounds, m.work_area, pet_size());
            if fitted != current.bounds {
                service.update_bounds(DESKTOP_PET_SURFACE_ID, fitted)?;
            }
        }
    }
    service.show(DESKTOP_PET_SURFACE_ID)?;
    service.update_hit_region(DESKTOP_PET_SURFACE_ID, DesktopSurfaceHitRegion::ModelBody)
}

fn apply_desktop_pet_window_state(
    window: &WebviewWindow,
    bounds: DesktopSurfaceBounds,
) -> Result<(), String> {
    window
        .set_size(PhysicalSize::new(bounds.width, bounds.height))
        .map_err(|error| error.to_string())?;
    window
        .set_position(PhysicalPosition::new(bounds.x, bounds.y))
        .map_err(|error| error.to_string())?;
    window
        .set_ignore_cursor_events(false)
        .map_err(|error| error.to_string())
}

fn default_desktop_pet_bounds(app: &tauri::AppHandle) -> DesktopSurfaceBounds {
    let Some(monitor) = app.primary_monitor().ok().flatten() else {
        return DesktopSurfaceBounds {
            x: 0,
            y: 0,
            width: DESKTOP_PET_WINDOW_SIZE,
            height: DESKTOP_PET_WINDOW_SIZE,
        };
    };
    desktop_pet_bounds_for_monitor(&monitor)
}

fn desktop_pet_bounds_for_monitor(monitor: &tauri::Monitor) -> DesktopSurfaceBounds {
    let area = monitor_view(monitor, None).work_area;
    let mut fitted = fit_pet(area, area, pet_size());
    fitted.x = area.x + (area.width - fitted.width) as i32;
    fitted.y = area.y + (area.height - fitted.height) as i32;
    fitted
}

fn current_epoch_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}
