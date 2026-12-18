use crate::core::desktop_pet_input::{DesktopPetInputSettings, DesktopPetInputSnapshot};
use crate::AppState;

#[tauri::command]
pub fn desktop_pet_input_snapshot(
    state: tauri::State<'_, AppState>,
) -> Result<DesktopPetInputSnapshot, String> {
    Ok(state
        .desktop_pet_input_service
        .lock()
        .map_err(|error| error.to_string())?
        .snapshot())
}

#[tauri::command]
pub fn save_desktop_pet_input_settings(
    state: tauri::State<'_, AppState>,
    settings: DesktopPetInputSettings,
) -> Result<DesktopPetInputSnapshot, String> {
    let mut service = state
        .desktop_pet_input_service
        .lock()
        .map_err(|error| error.to_string())?;
    service.set_settings(settings)?;
    Ok(service.snapshot())
}

#[tauri::command]
pub fn request_desktop_pet_input_permission(
    state: tauri::State<'_, AppState>,
) -> Result<DesktopPetInputSnapshot, String> {
    let mut service = state
        .desktop_pet_input_service
        .lock()
        .map_err(|error| error.to_string())?;
    service.request_permission()?;
    Ok(service.snapshot())
}

#[tauri::command]
pub fn open_desktop_pet_input_system_settings() -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent")
            .spawn()
            .map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn start_desktop_pet_input(
    state: tauri::State<'_, AppState>,
) -> Result<DesktopPetInputSnapshot, String> {
    let mut service = state
        .desktop_pet_input_service
        .lock()
        .map_err(|error| error.to_string())?;
    service.start()?;
    Ok(service.snapshot())
}

#[tauri::command]
pub fn stop_desktop_pet_input(
    state: tauri::State<'_, AppState>,
) -> Result<DesktopPetInputSnapshot, String> {
    let mut service = state
        .desktop_pet_input_service
        .lock()
        .map_err(|error| error.to_string())?;
    service.stop()?;
    Ok(service.snapshot())
}
