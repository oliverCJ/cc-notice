pub mod app_config_service;
pub mod app_update_service;
pub mod arduino_cli_service;
pub mod custom_face_installer;
pub mod custom_face_library;
pub mod custom_face_pixelizer;
pub mod custom_face_pixelizer_gif;
pub mod custom_face_vectorizer;
pub mod custom_internal_event_service;
pub mod custom_mascot_service;
pub mod desktop_notice_service;
pub mod desktop_pet_input;
pub mod desktop_pet_position;
pub mod desktop_pet_startup;
pub mod desktop_pet_input_service;
pub mod desktop_surface_service;
pub mod device_auto_connect_service;
pub mod device_connection_manager;
pub mod device_connection_operation;
pub mod device_connection_service;
pub mod device_discovery_service;
pub mod device_handshake_service;
pub mod device_info_probe;
pub mod device_input_service;
pub mod device_io_worker;
pub mod device_operation;
pub mod device_output_dispatcher;
pub mod device_runtime_display_coordinator;
pub mod device_runtime_event_service;
pub mod device_runtime_registry;
pub mod device_runtime_service;
pub mod device_session_service;
pub mod device_transport_monitor_service;
pub mod diagnostics;
pub mod diagnostics_service;
pub mod firmware_flash;
pub mod firmware_flash_service;
pub mod firmware_service;
pub mod hook_config_target_service;
pub mod hook_config_writer;
pub mod hook_config_writer_service;
pub mod hook_event_service;
pub mod inbound_event;
pub mod inbound_event_service;
pub mod keyboard_shortcut_service;
pub mod local_hook_server_service;
pub mod mascot_event_service;
pub mod mascot_package_service;
pub mod mascot_plugin_host;
pub mod mascot_plugin_service;
pub mod output_executor;
pub mod output_plan_service;
pub mod profile_package_service;
pub mod profile_repair;
pub mod profile_service;
pub mod relay_event_pipeline_service;
pub mod runtime_monitor;
pub mod sound_asset_service;
pub mod tool_bin_service;

#[cfg(test)]
mod custom_face_installer_tests;
#[cfg(test)]
mod custom_face_library_tests;
#[cfg(test)]
mod custom_face_pixelizer_tests;
#[cfg(test)]
mod custom_face_vectorizer_tests;
#[cfg(test)]
mod custom_internal_event_service_tests;

// reqwest 禁用了默认提供程序；版本检查和 Webhook 均可能是首个 HTTPS 请求。
fn install_rustls_provider() {
    static INSTALL: std::sync::Once = std::sync::Once::new();
    INSTALL.call_once(|| {
        let _ = rustls::crypto::ring::default_provider().install_default();
    });
}
