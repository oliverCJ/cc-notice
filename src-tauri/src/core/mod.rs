pub mod app_config;
pub mod boards;
#[cfg(test)]
mod boards_tests;
pub mod capability;
pub mod custom_faces;
pub mod desktop_notice;
pub mod desktop_pet_input;
pub mod device;
pub mod device_transport_monitor;
pub mod diagnostics;
pub mod events;
pub mod firmware;
pub mod hook_events;
pub mod hook_relay;
pub mod internal_events;
pub mod keyboard_shortcut;
pub mod mascot_event;
#[cfg(test)]
mod mascot_event_tests;
pub mod mascot_external_renderer;
pub mod mascot_plugin;
#[cfg(test)]
mod mascot_plugin_tests;
pub mod profile_templates;
pub mod profiles;
pub mod protocol;
